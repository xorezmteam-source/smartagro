import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getSupabaseAdmin } from '@/lib/supabase/admin'

export const runtime = 'nodejs'

async function verifyAgronomOrAdmin(supabase: ReturnType<typeof createClient>, userId: string, email?: string) {
  const allowlist = (process.env.ADMIN_EMAILS || 'xorezmteam@gmail.com')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
  if (email && allowlist.includes(email.toLowerCase())) return true

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle()

  return profile?.role === 'admin' || profile?.role === 'agronom'
}

export async function GET() {
  try {
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Auth talab qilinadi' }, { status: 401 })

    const allowed = await verifyAgronomOrAdmin(supabase, user.id, user.email)
    if (!allowed) {
      return NextResponse.json({ error: "Faqat agronom yoki admin ruxsatiga ega foydalanuvchilar ko'rishi mumkin" }, { status: 403 })
    }

    const admin = getSupabaseAdmin()
    const client = admin || supabase
    const { data, error } = await client
      .from('feedback')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100)

    if (error) {
      return NextResponse.json({ rows: [], warning: error.message })
    }
    return NextResponse.json({ rows: data || [] })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Xatolik' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Auth talab qilinadi' }, { status: 401 })

    const allowed = await verifyAgronomOrAdmin(supabase, user.id, user.email)
    if (!allowed) {
      return NextResponse.json({ error: 'Faqat agronom tasdiqlashi mumkin (403)' }, { status: 403 })
    }

    const body = await req.json().catch(() => null)
    const id = body?.id
    if (!id) return NextResponse.json({ error: 'ID kerak' }, { status: 400 })

    const admin = getSupabaseAdmin()
    const client = admin || supabase

    const { data, error } = await client
      .from('feedback')
      .update({
        correct_disease: body.correct_disease || null,
        verified_by_agronom: Boolean(body.verified_by_agronom ?? true),
        agronom_note: body.agronom_note || null,
      })
      .eq('id', id)
      .select()
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    return NextResponse.json({ row: data })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Saqlashda xatolik' }, { status: 500 })
  }
}
