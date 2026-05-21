import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const type = searchParams.get('type')
  const next = searchParams.get('next') ?? '/'

  if (code) {
    const supabase = createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      // Password recovery — redirect to profile to set new password
      if (type === 'recovery') {
        return NextResponse.redirect(`${origin}/profile?reset=true`)
      }
      // Regular email verification — redirect to home
      return NextResponse.redirect(`${origin}${next}`)
    }
  }

  // Verification failed
  return NextResponse.redirect(`${origin}/auth/error`)
}
