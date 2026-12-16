import crypto from 'crypto'
import { constantTimeEqual } from '@/lib/rate-limit'
import { cacheGet, cacheSet } from '@/lib/redis-cache'

// ============================================================
// FERMERCHI — ZERO-COST TELEGRAM BOT 6-DIGIT OTP ENGINE
// Serverless-safe HMAC-SHA256 (10 daqiqalik oyna + oldingi oyna = 20 daqiqa amal qiladi)
// ============================================================

export function normalizeUzPhoneDigits(raw: string): string | null {
  const digits = String(raw || '').replace(/\D/g, '')
  if (!digits) return null
  if (digits.length === 9) return `998${digits}`
  if (digits.length === 12 && digits.startsWith('998')) return digits
  if (digits.length >= 10 && digits.length <= 15) return digits
  return null
}

function getOtpSecret(): string {
  return (
    process.env.TELEGRAM_OTP_SECRET ||
    process.env.TELEGRAM_BOT_TOKEN ||
    process.env.BOT_TOKEN ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_KEY ||
    ''
  )
}

function getCurrentBucket(offsetBuckets = 0): number {
  const windowSec = 600 // 10 daqiqa
  return Math.floor(Date.now() / (windowSec * 1000)) + offsetBuckets
}

export function deriveTelegramOtp(phoneDigits: string, offsetBuckets = 0): string {
  const secret = getOtpSecret()
  if (!secret) {
    throw new Error("Serverda TELEGRAM_BOT_TOKEN yoki TELEGRAM_OTP_SECRET sozlanmagan.")
  }
  const bucket = getCurrentBucket(offsetBuckets)
  const hmac = crypto
    .createHmac('sha256', secret)
    .update(`fermerchi:tg-otp:${phoneDigits}:${bucket}`)
    .digest()
  // 4 baytdan 6 xonali son olish
  const num = ((hmac[0] << 24) | (hmac[1] << 16) | (hmac[2] << 8) | hmac[3]) >>> 0
  return String(num % 1_000_000).padStart(6, '0')
}

export async function verifyTelegramOtpCode(rawPhone: string, code: string): Promise<{ valid: boolean; phoneDigits: string | null; reason?: string }> {
  const phoneDigits = normalizeUzPhoneDigits(rawPhone)
  const cleanCode = String(code || '').replace(/\D/g, '').trim()
  if (!phoneDigits || cleanCode.length !== 6) {
    return { valid: false, phoneDigits, reason: 'Telefon raqam yoki 6 xonali kod noto‘g‘ri.' }
  }

  const secret = getOtpSecret()
  if (!secret) {
    return { valid: false, phoneDigits, reason: "Telegram OTP siri (TELEGRAM_BOT_TOKEN) Vercel'ga kiritilmagan." }
  }

  // Bir marta ishlatilgan kodni qayta ishlatishga yo'l qo'ymaslik
  const usedKey = `tg:otp:used:${phoneDigits}:${cleanCode}`
  if (await cacheGet<boolean>(usedKey)) {
    return { valid: false, phoneDigits, reason: "Bu kod allaqachon ishlatilgan. Botdan yangi kod oling." }
  }

  const c0 = deriveTelegramOtp(phoneDigits, 0)
  const cPrev = deriveTelegramOtp(phoneDigits, -1)
  if (!constantTimeEqual(cleanCode, c0) && !constantTimeEqual(cleanCode, cPrev)) {
    return { valid: false, phoneDigits, reason: "Kod noto‘g‘ri yoki muddati o‘tgan. @SmartAgroUzBot dan qayta oling." }
  }

  await cacheSet(usedKey, true, 1200)
  return { valid: true, phoneDigits }
}
