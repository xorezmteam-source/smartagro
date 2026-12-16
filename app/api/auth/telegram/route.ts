import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { signInOrCreateSyntheticUser } from '@/lib/supabase/admin'

export const runtime = 'nodejs'

export async function GET() {
  const botUsername =
    process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ||
    process.env.TELEGRAM_BOT_USERNAME ||
    process.env.BOT_USERNAME ||
    ''
  const hasToken = Boolean(process.env.TELEGRAM_BOT_TOKEN || process.env.BOT_TOKEN)
  const hasSupaKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY)
  return NextResponse.json({ configured: hasToken && hasSupaKey, botUsername })
}

function verifyTelegramWidgetHash(payload: Record<string, any>, botToken: string): boolean {
  const { hash, ...rest } = payload
  if (!hash || typeof hash !== 'string') return false

  // Check auth_date freshness (<= 1 day)
  const authDate = Number(rest.auth_date || 0)
  if (!authDate || Math.floor(Date.now() / 1000) - authDate > 86400) return false

  const dataCheckString = Object.keys(rest)
    .sort()
    .filter((k) => rest[k] !== undefined && rest[k] !== null && rest[k] !== '')
    .map((k) => `${k}=${rest[k]}`)
    .join('\n')

  const secretKey = crypto.createHash('sha256').update(botToken).digest()
  const hmac = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex')
  return hmac === hash
}

export async function POST(req: NextRequest) {
  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN || process.env.BOT_TOKEN
    if (!botToken) {
      return NextResponse.json(
        { error: "Telegram login uchun serverda TELEGRAM_BOT_TOKEN sozlanmagan." },
        { status: 503 }
      )
    }

    const body = await req.json().catch(() => null)
    if (!body?.id || !verifyTelegramWidgetHash(body, botToken)) {
      return NextResponse.json({ error: "Telegram imzosi noto'g'ri yoki muddati o'tgan" }, { status: 401 })
    }

    const tgId = String(body.id)
    const fullName = [body.first_name, body.last_name].filter(Boolean).join(' ').trim() || `Fermer ${tgId}`
    const username = body.username ? String(body.username) : undefined

    await signInOrCreateSyntheticUser({
      email: `tg_${tgId}@telegram.smartagro.uz`,
      fullName,
      telegramUsername: username,
    })

    return NextResponse.json({ ok: true })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Telegram kirishda xatolik' }, { status: 500 })
  }
}
