import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { cacheDel, cacheGet, cacheSet } from '@/lib/redis-cache'
import { checkRateLimit, getClientIP } from '@/lib/rate-limit'
import { signInOrCreateSyntheticUser } from '@/lib/supabase/admin'

export const runtime = 'nodejs'

function normalizeUzPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '')
  if (digits.length === 9) return `998${digits}`
  if (digits.length === 12 && digits.startsWith('998')) return digits
  return null
}

async function getEskizToken(): Promise<string | null> {
  const cached = await cacheGet<string>('eskiz:jwt')
  if (cached) return cached

  const email = process.env.ESKIZ_EMAIL
  const password = process.env.ESKIZ_PASSWORD
  if (!email || !password) return null

  const form = new FormData()
  form.append('email', email)
  form.append('password', password)

  const res = await fetch('https://notify.eskiz.uz/api/auth/login', {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(10000),
  })
  if (!res.ok) return null
  const json = await res.json().catch(() => null)
  const token = json?.data?.token
  if (token) {
    await cacheSet('eskiz:jwt', token, 60 * 60 * 24 * 20)
  }
  return token || null
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null)
    const action = body?.action
    const phone = normalizeUzPhone(String(body?.phone || ''))

    if (!phone) {
      return NextResponse.json(
        { error: "Telefon raqamini +998901234567 formatida kiriting" },
        { status: 400 }
      )
    }

    const ip = getClientIP(req)
    const rl = await checkRateLimit(`sms:${phone}:${ip}`, 'auth')
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Juda ko'p urinish. ${rl.resetIn} soniyadan keyin urinib ko'ring.` },
        { status: 429 }
      )
    }

    if (action === 'send') {
      const token = await getEskizToken()
      if (!token) {
        return NextResponse.json(
          {
            error:
              "Eskiz.uz SMS xizmati hali ulanmagan (ESKIZ_EMAIL va ESKIZ_PASSWORD ni Vercel'ga qo'shing). Hozircha Email orqali kiring.",
          },
          { status: 503 }
        )
      }

      const otp = String(crypto.randomInt(100000, 999999))
      await cacheSet(`sms:otp:${phone}`, otp, 300)

      const smsForm = new FormData()
      smsForm.append('mobile_phone', phone)
      smsForm.append('message', `Smart Agro AI tasdiqlash kodingiz: ${otp}`)
      smsForm.append('from', process.env.ESKIZ_FROM || '4546')

      const sendRes = await fetch('https://notify.eskiz.uz/api/message/sms/send', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: smsForm,
        signal: AbortSignal.timeout(10000),
      })

      if (!sendRes.ok) {
        return NextResponse.json(
          { error: 'Eskiz.uz SMS yuborishda xatolik yuz berdi' },
          { status: 502 }
        )
      }

      return NextResponse.json({ ok: true, phone: `+${phone}` })
    }

    if (action === 'verify') {
      const code = String(body?.code || '').trim()
      const expected = await cacheGet<string>(`sms:otp:${phone}`)
      if (!expected || expected !== code) {
        return NextResponse.json({ error: "SMS kod noto'g'ri yoki muddati o'tgan" }, { status: 400 })
      }
      await cacheDel(`sms:otp:${phone}`)

      await signInOrCreateSyntheticUser({
        email: `sms_${phone}@phone.smartagro.uz`,
        fullName: body?.fullName ? String(body.fullName).slice(0, 60) : `Fermer +${phone.slice(-4)}`,
        phone: `+${phone}`,
      })

      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: 'Noto‘g‘ri amal' }, { status: 400 })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'SMS autentifikatsiya xatosi' }, { status: 500 })
  }
}
