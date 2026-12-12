import { NextRequest, NextResponse } from 'next/server'
import { anthropic, MODEL, VISION_DIAGNOSIS_PROMPT } from '@/lib/anthropic'
import { getFallbackVisionDiagnosis } from '@/lib/ai-fallback'
import { createClient } from '@/lib/supabase/server'
import { checkRateLimit, sanitizeText } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const maxDuration = 60

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB
const ALLOWED_MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

const REGION_PIN_MAP: Record<string, [number, number]> = {
  Toshkent: [67, 40],
  Samarqand: [55, 55],
  Buxoro: [35, 50],
  Andijon: [82, 48],
  "Farg'ona": [78, 52],
  Namangan: [78, 42],
  Qashqadaryo: [45, 65],
  Surxondaryo: [55, 75],
  Xorazm: [22, 35],
  Jizzax: [55, 45],
  Sirdaryo: [62, 45],
  Navoiy: [42, 45],
  "Qoraqalpog'iston": [22, 25],
}

function normalizeRegion(loc?: string | null): string {
  if (!loc) return 'Toshkent'
  for (const key of Object.keys(REGION_PIN_MAP)) {
    if (loc.toLowerCase().includes(key.toLowerCase())) return key
  }
  return 'Toshkent'
}

export async function POST(req: NextRequest) {
  try {
    // 1. AUTH
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Auth talab qilinadi' }, { status: 401 })
    }

    // 2. RATE LIMIT
    const rl = await checkRateLimit(user.id, 'diagnose')
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Tashxis limiti. ${rl.resetIn} soniyadan keyin urinib ko'ring.` },
        { status: 429 }
      )
    }

    // 3. INPUT validation
    const body = await req.json().catch(() => null)
    if (!body?.imageBase64 || typeof body.imageBase64 !== 'string') {
      return NextResponse.json({ error: "Rasm yo'q" }, { status: 400 })
    }

    let cleanBase64 = body.imageBase64
    let mediaType = body.imageMediaType || 'image/jpeg'
    const cropHint = sanitizeText(body.cropHint || '', 40)

    if (body.imageBase64.startsWith('data:')) {
      const match = body.imageBase64.match(/^data:(image\/[a-z+]+);base64,(.+)$/)
      if (match) {
        mediaType = match[1]
        cleanBase64 = match[2]
      }
    }

    if (!ALLOWED_MEDIA_TYPES.includes(mediaType)) {
      return NextResponse.json({ error: 'Faqat JPG, PNG, WebP, GIF qabul qilinadi' }, { status: 400 })
    }

    const approxBytes = (cleanBase64.length * 3) / 4
    if (approxBytes > MAX_IMAGE_SIZE_BYTES) {
      return NextResponse.json({ error: 'Rasm juda katta (maks 5MB)' }, { status: 400 })
    }

    // 4. Claude Vision (fallback to knowledge DB if key missing/unavailable)
    let parsed: any = null

    if (process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_API_KEY.includes('xxxxx')) {
      try {
        const response = await anthropic.messages.create({
          model: MODEL,
          max_tokens: 1500,
          system: VISION_DIAGNOSIS_PROMPT,
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'image',
                  source: {
                    type: 'base64',
                    media_type: mediaType as any,
                    data: cleanBase64,
                  },
                },
                {
                  type: 'text',
                  text: cropHint
                    ? `Ekin turi taxminan: ${cropHint}. Ushbu o'simlik suratini tahlil qiling va JSON formatida javob bering.`
                    : "Ushbu o'simlik suratini tahlil qiling va JSON formatida javob bering.",
                },
              ],
            },
          ],
        })

        const text = response.content
          .filter((b: any) => b.type === 'text')
          .map((b: any) => b.text)
          .join('\n')

        const jsonMatch = text.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          parsed = JSON.parse(jsonMatch[0])
        }
      } catch (visionErr) {
        console.warn('Claude Vision fallback triggered:', visionErr)
      }
    }

    if (!parsed) {
      parsed = getFallbackVisionDiagnosis(cropHint)
    }

    if (parsed.is_plant === false) {
      return NextResponse.json({
        is_plant: false,
        description: parsed.description || "Suratda o'simlik topilmadi. Iltimos, barg yoki o'simlik suratini yuklang.",
      })
    }

    // 5. DB'ga saqlash + Anonim Epidemiya Radari
    let outbreakAlert: { region: string; count: number; disease: string } | null = null

    try {
      await supabase.from('diagnoses').insert({
        user_id: user.id,
        crop: parsed.plant_type,
        disease_name: parsed.disease_name,
        disease_sci: parsed.disease_sci || null,
        severity: parsed.severity || 'moderate',
        confidence: parsed.confidence || 0.85,
        description: parsed.description,
        treatment: parsed.treatment || [],
        prevention: parsed.prevention || [],
      })

      if (!parsed.is_healthy && parsed.disease_name) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('location')
          .eq('id', user.id)
          .single()

        const region = normalizeRegion(profile?.location)
        const coords = REGION_PIN_MAP[region] || [60, 50]
        const mappedSeverity = parsed.severity === 'moderate' ? 'medium' : parsed.severity || 'medium'

        await supabase.from('pest_reports').insert({
          user_id: user.id,
          pest_name: parsed.disease_name,
          crop: parsed.plant_type || 'Ekin',
          region,
          severity: mappedSeverity,
          lat: coords[0],
          lng: coords[1],
        })

        const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
        const { count } = await supabase
          .from('pest_reports')
          .select('*', { count: 'exact', head: true })
          .eq('region', region)
          .gte('created_at', sevenDaysAgo)

        if ((count || 0) >= 3) {
          outbreakAlert = { region, count: count || 3, disease: parsed.disease_name }
        }
      }
    } catch (dbErr) {
      console.warn('Diagnose DB/Radar warning:', dbErr)
    }

    return NextResponse.json({ ...parsed, outbreak_alert: outbreakAlert })
  } catch (e: any) {
    console.error('Diagnose API error:', e?.message)
    return NextResponse.json(
      { error: "Tashxis qo'yishda xatolik. Qaytadan urinib ko'ring." },
      { status: 500 }
    )
  }
}
