import { NextRequest, NextResponse } from 'next/server'
import { checkRateLimit, getClientIP, sanitizeText } from '@/lib/rate-limit'
import { signInOrCreateSyntheticUser } from '@/lib/supabase/admin'
import { verifyTelegramOtpCode } from '@/lib/telegram-otp'

export const runtime = 'nodejs'

export async function GET() {
  const botUsername = (
    process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ||
    process.env.TELEGRAM_BOT_USERNAME ||
    process.env.BOT_USERNAME ||
    'SmartAgroUzBot'
  ).replace(/^@/, '')
  const hasSupaKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY)
  const hasSecret = Boolean(
    process.env.TELEGRAM_OTP_SECRET || process.env.TELEGRAM_BOT_TOKEN || process.env.BOT_TOKEN
  )
  return NextResponse.json({ configured: hasSupaKey && hasSecret, botUsername })
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIP(req)
    const body = await req.json().catch(() => null)
    const phoneRaw = String(body?.phone || '')
    const code = String(body?.code || '').trim()
    const fullName = sanitizeText(body?.fullName || '', 60)

    const rl = await checkRateLimit(`tgotp:${ip}`, 'auth')
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Juda ko'p urinish. ${rl.resetIn} soniyadan keyin urinib ko'ring.` },
        { status: 429 }
      )
    }

    const check = await verifyTelegramOtpCode(phoneRaw, code)
    if (!check.valid || !check.phoneDigits) {
      return NextResponse.json({ error: check.reason || "Kod noto'g'ri" }, { status: 400 })
    }

    const formattedPhone = `+${check.phoneDigits}`
    await signInOrCreateSyntheticUser({
      email: `tgphone_${check.phoneDigits}@telegram.smartagro.uz`,
      fullName: fullName || `Fermer +${check.phoneDigits.slice(-4)}`,
      phone: formattedPhone,
    })

    return NextResponse.json({ ok: true, phone: formattedPhone })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Telegram kod bilan kirishda xatolik yuz berdi' },
      { status: 500 }
    )
  }
}
