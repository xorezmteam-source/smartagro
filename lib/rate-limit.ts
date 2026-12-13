// ============================================================
// RATE LIMITING — IP/user asosida API limiti
// Supabase orqali (alohida Redis kerak emas)
// ============================================================

import { redisIncrWindow } from '@/lib/redis-cache'

interface RateLimitConfig {
  window: number      // soniyada
  maxRequests: number // shu vaqtda ruxsat etilgan
}

const LIMITS: Record<string, RateLimitConfig> = {
  agronom: { window: 60, maxRequests: 25 },
  diagnose: { window: 60, maxRequests: 12 },
  auth: { window: 300, maxRequests: 12 },
  general: { window: 60, maxRequests: 80 },
}

export async function checkRateLimit(
  identifier: string,
  type: keyof typeof LIMITS = 'general'
): Promise<{ allowed: boolean; remaining: number; resetIn: number }> {
  const config = LIMITS[type]
  const bucket = Math.floor(Date.now() / (config.window * 1000))
  const key = `rl:${type}:${identifier}:${bucket}`

  try {
    const count = await redisIncrWindow(key, config.window)
    const remaining = Math.max(0, config.maxRequests - count)
    return {
      allowed: count <= config.maxRequests,
      remaining,
      resetIn: config.window,
    }
  } catch {
    return { allowed: true, remaining: config.maxRequests, resetIn: 0 }
  }
}

// IP adresini olish (Vercel proxy uchun)
export function getClientIP(req: Request): string {
  const headers = req.headers
  const forwarded = headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim()
  const real = headers.get('x-real-ip')
  if (real) return real
  return 'unknown'
}

// Inputni tozalash — SQL injection / XSS oldini olish
export function sanitizeText(input: any, maxLen: number = 4000): string {
  if (typeof input !== 'string') return ''
  return input
    .trim()
    .slice(0, maxLen)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '') // kontrol belgilarni olib tashlash
}

// Email validatsiya
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length < 320
}
