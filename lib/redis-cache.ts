// Upstash Redis REST Client + In-Memory Fallback
// Serverless Vercel muhitida AI javob keshi, rate limit va OTP saqlash uchun ishlaydi.

interface MemoryEntry {
  value: string
  expiresAt: number
}

const memStore = new Map<string, MemoryEntry>()

function getUpstashConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL?.replace(/\/$/, '')
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  return url && token ? { url, token } : null
}

async function upstashCmd(args: (string | number)[]): Promise<any> {
  const cfg = getUpstashConfig()
  if (!cfg) return null
  try {
    const res = await fetch(`${cfg.url}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(2500),
    })
    if (!res.ok) return null
    const data = await res.json()
    return data?.result ?? null
  } catch {
    return null
  }
}

export async function cacheGet<T = any>(key: string): Promise<T | null> {
  const redisVal = await upstashCmd(['GET', key])
  if (typeof redisVal === 'string') {
    try {
      return JSON.parse(redisVal) as T
    } catch {
      return redisVal as unknown as T
    }
  }
  const hit = memStore.get(key)
  if (!hit) return null
  if (Date.now() > hit.expiresAt) {
    memStore.delete(key)
    return null
  }
  try {
    return JSON.parse(hit.value) as T
  } catch {
    return hit.value as unknown as T
  }
}

export async function cacheSet(key: string, value: any, ttlSeconds = 3600): Promise<void> {
  const serialized = typeof value === 'string' ? value : JSON.stringify(value)
  memStore.set(key, { value: serialized, expiresAt: Date.now() + ttlSeconds * 1000 })
  if (memStore.size > 1500) {
    const firstKey = memStore.keys().next().value
    if (firstKey) memStore.delete(firstKey)
  }
  await upstashCmd(['SET', key, serialized, 'EX', ttlSeconds])
}

export async function cacheDel(key: string): Promise<void> {
  memStore.delete(key)
  await upstashCmd(['DEL', key])
}

export async function redisIncrWindow(key: string, windowSeconds: number): Promise<number> {
  const count = await upstashCmd(['INCR', key])
  if (typeof count === 'number') {
    if (count === 1) await upstashCmd(['EXPIRE', key, windowSeconds])
    return count
  }

  const now = Date.now()
  const existing = memStore.get(key)
  if (!existing || now > existing.expiresAt) {
    memStore.set(key, { value: '1', expiresAt: now + windowSeconds * 1000 })
    return 1
  }
  const next = (parseInt(existing.value, 10) || 0) + 1
  memStore.set(key, { value: String(next), expiresAt: existing.expiresAt })
  return next
}

export function isUpstashEnabled(): boolean {
  return Boolean(getUpstashConfig())
}
