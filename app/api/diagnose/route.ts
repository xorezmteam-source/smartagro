import { NextRequest, NextResponse } from 'next/server'
import { anthropic, MODEL, VISION_DIAGNOSIS_PROMPT } from '@/lib/anthropic'
import { createClient } from '@/lib/supabase/server'
import { checkRateLimit } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const maxDuration = 60

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB
const ALLOWED_MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

export async function POST(req: NextRequest) {
  try {
    // 1. AUTH
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Auth talab qilinadi' }, { status: 401 })
    }

    // 2. RATE LIMIT (vision juda qimmat — qattiqroq)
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
      return NextResponse.json({ error: 'Rasm yo\'q' }, { status: 400 })
    }

    let cleanBase64 = body.imageBase64
    let mediaType = body.imageMediaType || 'image/jpeg'
    
    if (body.imageBase64.startsWith('data:')) {
      const match = body.imageBase64.match(/^data:(image\/[a-z]+);base64,(.+)$/)
      if (match) {
        mediaType = match[1]
        cleanBase64 = match[2]
      }
    }

    // Media type validation
    if (!ALLOWED_MEDIA_TYPES.includes(mediaType)) {
      return NextResponse.json({ error: 'Faqat JPG, PNG, WebP, GIF qabul qilinadi' }, { status: 400 })
    }

    // Size validation (base64 ~33% larger than binary)
    const approxBytes = (cleanBase64.length * 3) / 4
    if (approxBytes > MAX_IMAGE_SIZE_BYTES) {
      return NextResponse.json({ error: 'Rasm juda katta (maks 5MB)' }, { status: 400 })
    }

    // 4. Claude Vision
    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1500,
      system: VISION_DIAGNOSIS_PROMPT,
      messages: [{
        role: 'user',
        content: [
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: mediaType as any,
              data: cleanBase64
            }
          },
          {
            type: 'text',
            text: 'Ushbu o\'simlik suratini tahlil qiling va JSON formatida javob bering.'
          }
        ]
      }]
    })

    const text = response.content
      .filter((b: any) => b.type === 'text')
      .map((b: any) => b.text)
      .join('\n')

    // 5. JSON parse
    let parsed: any
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/)
      if (!jsonMatch) throw new Error('JSON topilmadi')
      parsed = JSON.parse(jsonMatch[0])
    } catch (e) {
      console.error('JSON parse error:', text.substring(0, 200))
      return NextResponse.json({
        error: 'AI javobini tahlil qilishda xatolik',
      }, { status: 500 })
    }

    if (parsed.is_plant === false) {
      return NextResponse.json({
        is_plant: false,
        description: parsed.description || 'Suratda o\'simlik topilmadi. Iltimos, barg yoki o\'simlik suratini yuklang.'
      })
    }

    // 6. DB'ga saqlash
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
        prevention: parsed.prevention || []
      })
    } catch (dbErr) {
      console.error('DB save error:', dbErr)
    }

    return NextResponse.json(parsed)
  } catch (e: any) {
    console.error('Diagnose API error:', e?.message)
    return NextResponse.json(
      { error: 'Tashxis qo\'yishda xatolik. Qaytadan urinib ko\'ring.' },
      { status: 500 }
    )
  }
}
