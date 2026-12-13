import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { checkRateLimit, sanitizeText } from '@/lib/rate-limit'
import { runVisionDiagnosisPipeline } from '@/lib/vision-diagnose'

export const runtime = 'nodejs'
export const maxDuration = 60

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB
const ALLOWED_MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

export async function POST(req: NextRequest) {
  try {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Auth talab qilinadi' }, { status: 401 })
    }

    const rl = await checkRateLimit(user.id, 'diagnose')
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Tashxis limiti. ${rl.resetIn} soniyadan keyin urinib ko'ring.` },
        { status: 429 }
      )
    }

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

    const { data: profile } = await supabase
      .from('profiles')
      .select('location')
      .eq('id', user.id)
      .single()

    const result = await runVisionDiagnosisPipeline({
      base64: cleanBase64,
      mediaType,
      cropHint,
      region: profile?.location || 'Toshkent',
      userId: user.id,
      supabase,
    })

    return NextResponse.json(result)
  } catch (e: any) {
    console.error('Diagnose API error:', e?.message)
    return NextResponse.json(
      { error: "Tashxis qo'yishda xatolik. Qaytadan urinib ko'ring." },
      { status: 500 }
    )
  }
}
