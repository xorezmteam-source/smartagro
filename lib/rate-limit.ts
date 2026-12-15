// ============================================================
// RATE LIMITING & SECURITY PRIMITIVES (Edge + Node.js compatible)
// Upstash Redis + In-Memory sliding bucket + Timing-safe helpers
// ============================================================

import { redisIncrWindow } from '@/lib/redis-cache'

interface RateLimitConfig {
  window: number
  maxRequests: number
}

const LIMITS: Record<string, RateLimitConfig> = {
  agronom: { window: 60, maxRequests: 25 },
  diagnose: { window: 60, maxRequests: 12 },
  auth: { window: 300, maxRequests: 12 },
  payments: { window: 300, maxRequests: 10 },
  webhook: { window: 60, maxRequests: 120 },
  edgeApi: { window: 60, maxRequests: 90 },
  general: { window: 60, maxRequests: 60 },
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

export function getClientIP(req: Request): string {
  const headers = req.headers
  const cf = headers.get('cf-connecting-ip')
  if (cf) return cf.trim()
  const forwarded = headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim()
  const real = headers.get('x-real-ip')
  if (real) return real.trim()
  return 'unknown'
}

export function sanitizeText(input: any, maxLen: number = 4000): string {
  if (typeof input !== 'string') return ''
  return input
    .trim()
    .slice(0, maxLen)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
}

export function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Edge/Node universal constant-time string comparison (timing-attack himoyasi) */
export function constantTimeEqual(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false
  const enc = new TextEncoder()
  const bufA = enc.encode(a)
  const bufB = enc.encode(b)
  const len = Math.max(bufA.length, bufB.length)
  let diff = bufA.length ^ bufB.length
  for (let i = 0; i < len; i++) {
    diff |= (bufA[i] ?? 0) ^ (bufB[i] ?? 0)
  }
  return diff === 0
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length < 320
}
