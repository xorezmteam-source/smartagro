import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { checkRateLimit, getClientIP } from '@/lib/rate-limit'

const BLOCKED_PROBE_PATTERNS = [
  /\.env/i,
  /\.git/i,
  /wp-login/i,
  /wp-admin/i,
  /xmlrpc\.php/i,
  /phpmyadmin/i,
  /\.php$/i,
  /\.sql$/i,
  /\.bak$/i,
]

const WEBHOOK_OR_MACHINE_PATHS = [
  '/api/telegram',
  '/api/payments/webhook',
  '/api/dialogflow',
  '/api/sensors',
]

export async function updateSession(request: NextRequest) {
  const path = request.nextUrl.pathname

  // 1. Bot / Vulnerability Scanner bloklash
  if (BLOCKED_PROBE_PATTERNS.some((re) => re.test(path))) {
    return new NextResponse('Not Found', { status: 404 })
  }

  // 2. Edge Rate-Limit (API & Auth DDoS / Brute-force qalqoni)
  const ip = getClientIP(request)
  if (path.startsWith('/api/')) {
    const bucketType = path.startsWith('/api/auth/') ? 'auth' : 'edgeApi'
    const rl = await checkRateLimit(`edge:${ip}`, bucketType)
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "So'rovlar limiti oshib ketdi. Birozdan so'ng urinib ko'ring." },
        { status: 429, headers: { 'Retry-After': String(rl.resetIn || 60) } }
      )
    }

    // 3. CSRF Origin tekshiruvi (brauzerdan keladigan mutatsion API so'rovlar uchun)
    const method = request.method.toUpperCase()
    const isMutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)
    const isMachineWebhook = WEBHOOK_OR_MACHINE_PATHS.some((p) => path.startsWith(p))
    if (isMutating && !isMachineWebhook) {
      const origin = request.headers.get('origin')
      const host = request.headers.get('host')
      if (origin && host) {
        try {
          const originHost = new URL(origin).host
          if (originHost !== host) {
            return NextResponse.json({ error: 'CSRF Origin rad etildi' }, { status: 403 })
          }
        } catch {
          return NextResponse.json({ error: 'Noto‘g‘ri Origin' }, { status: 403 })
        }
      }
    }
    // API route'lar uchun Edge himoyasidan keyin har bir endpoint o'z auth/HMAC tekshiruvini bajaradi
    return NextResponse.next({ request })
  }

  let supabaseResponse = NextResponse.next({ request })

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) {
    return supabaseResponse
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        supabaseResponse = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        )
      },
    },
  })

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // If Supabase Site URL falls back to `/?code=...` or `/?token_hash=...`, forward cleanly to /auth/callback
  if (path === '/' && (request.nextUrl.searchParams.get('code') || request.nextUrl.searchParams.get('token_hash'))) {
    const cbUrl = request.nextUrl.clone()
    cbUrl.pathname = '/auth/callback'
    return NextResponse.redirect(cbUrl)
  }

  // Public & recovery routes
  const isPublic =
    path === '/' ||
    path === '/pitch' ||
    path === '/privacy' ||
    path === '/terms' ||
    path === '/login' ||
    path === '/signup' ||
    path === '/reset-password' ||
    path === '/api/health' ||
    path.startsWith('/auth/')

  if (!isPublic && !user) {
    if (path.startsWith('/api/')) {
      return NextResponse.json({ error: 'Avtorizatsiya talab qilinadi' }, { status: 401 })
    }
    const loginUrl = request.nextUrl.clone()
    loginUrl.pathname = '/login'
    return NextResponse.redirect(loginUrl)
  }

  if (user && (path === '/login' || path === '/signup')) {
    const homeUrl = request.nextUrl.clone()
    homeUrl.pathname = '/'
    return NextResponse.redirect(homeUrl)
  }

  return supabaseResponse
}
