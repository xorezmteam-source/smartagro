import { NextRequest, NextResponse } from 'next/server'
import { checkRateLimit, getClientIP, sanitizeText } from '@/lib/rate-limit'
import { runVisionDiagnosisPipeline } from '@/lib/vision-diagnose'

export const runtime = 'nodejs'
export const maxDuration = 60

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB
const ALLOWED_MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

/**
 * Bosh sahifadagi ro'yxatdan o'tmasdan 1-bosishda ishlaydigan jonli AI tashxis demosi.
 * Foydalanuvchi hisobisiz ishlaydi, IP bo'yicha rate-limit bilan himoyalangan.
 */
export async function POST(req: NextRequest) {
  try {
    const ip = getClientIP(req)
    const rl = await checkRateLimit(`demo:${ip}`, 'diagnose')
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Demo limiti tugadi. ${rl.resetIn} soniyadan keyin qayta urining yoki bepul hisob oching.` },
        { status: 429 }
      )
    }

    const body = await req.json().catch(() => null)
    if (!body?.imageBase64 || typeof body.imageBase64 !== 'string') {
      return NextResponse.json({ error: "Rasm yuborilmadi." }, { status: 400 })
    }

    let cleanBase64 = body.imageBase64
    let mediaType = typeof body.imageMediaType === 'string' ? body.imageMediaType : 'image/jpeg'
    const cropHint = sanitizeText(body.cropHint || '', 40)
    const region = sanitizeText(body.region || 'Xorazm', 40)

    if (body.imageBase64.startsWith('data:')) {
      const match = body.imageBase64.match(/^data:(image\/[a-z+]+);base64,(.+)$/)
      if (match) {
        mediaType = match[1]
        cleanBase64 = match[2]
      }
    }

    if (!ALLOWED_MEDIA_TYPES.includes(mediaType)) {
      return NextResponse.json({ error: 'Faqat JPG, PNG, WebP, GIF rasmlar qabul qilinadi.' }, { status: 400 })
    }

    const approxBytes = (cleanBase64.length * 3) / 4
    if (approxBytes > MAX_IMAGE_SIZE_BYTES) {
      return NextResponse.json({ error: 'Rasm juda katta (maksimum 5 MB).' }, { status: 400 })
    }

    const result = await runVisionDiagnosisPipeline({
      base64: cleanBase64,
      mediaType,
      cropHint,
      region,
      userId: null,
      supabase: null,
    })

    return NextResponse.json({ ...result, is_demo: true })
  } catch (err: any) {
    console.error('Demo diagnose error:', err?.message)
    return NextResponse.json(
      { error: "Tashxis qo'yishda xatolik yuz berdi. Qaytadan urinib ko'ring." },
      { status: 500 }
    )
  }
}
