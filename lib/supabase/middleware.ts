import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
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
  const path = request.nextUrl.pathname

  // If Supabase Site URL falls back to `/?code=...` or `/?token_hash=...`, forward cleanly to /auth/callback
  if (path === '/' && (request.nextUrl.searchParams.get('code') || request.nextUrl.searchParams.get('token_hash'))) {
    const cbUrl = request.nextUrl.clone()
    cbUrl.pathname = '/auth/callback'
    return NextResponse.redirect(cbUrl)
  }

  // Public & recovery routes (/ showcases Visit-Bali-style cinematic experience, /pitch shows 2026 Startup Deck)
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
