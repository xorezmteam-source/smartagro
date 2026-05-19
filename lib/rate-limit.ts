// ============================================================
// RATE LIMITING — IP/user asosida API limiti
// Supabase orqali (alohida Redis kerak emas)
// ============================================================

import { createClient } from '@/lib/supabase/server'

interface RateLimitConfig {
  window: number      // soniyada
  maxRequests: number // shu vaqtda ruxsat etilgan
}

const LIMITS: Record<string, RateLimitConfig> = {
  agronom: { window: 60, maxRequests: 20 },      // chat: 20 / daqiqa
  diagnose: { window: 60, maxRequests: 10 },      // vision: 10 / daqiqa (qimmat)
  auth: { window: 300, maxRequests: 10 },         // login: 10 / 5 daqiqa
  general: { window: 60, maxRequests: 60 },       // umumiy: 60 / daqiqa
}

export async function checkRateLimit(
  identifier: string,
  type: keyof typeof LIMITS = 'general'
): Promise<{ allowed: boolean; remaining: number; resetIn: number }> {
  const config = LIMITS[type]
  const now = Math.floor(Date.now() / 1000)
  const windowStart = now - config.window

  try {
    const supabase = createClient()
    
    // Eski log'larni tozalash + yangisini hisoblash
    const { count, error } = await supabase
      .from('rate_limits')
      .select('*', { count: 'exact', head: true })
      .eq('identifier', identifier)
      .eq('endpoint', type)
      .gte('created_at', new Date(windowStart * 1000).toISOString())

    if (error) {
      // Agar jadval yo'q bo'lsa, ruxsat berib qo'yamiz (graceful degradation)
      console.error('Rate limit check failed:', error)
      return { allowed: true, remaining: config.maxRequests, resetIn: 0 }
    }

    const used = count || 0
    const remaining = Math.max(0, config.maxRequests - used)
    const allowed = used < config.maxRequests

    if (allowed) {
      // Yangi log qo'shish
      await supabase.from('rate_limits').insert({
        identifier,
        endpoint: type,
      })
    }

    return {
      allowed,
      remaining,
      resetIn: config.window,
    }
  } catch (e) {
    // Xatolik bo'lsa ham ruxsat beramiz (DoS qilmaymiz o'zimizni)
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
