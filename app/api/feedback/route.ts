import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { sanitizeText } from '@/lib/rate-limit'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Auth talab qilinadi' }, { status: 401 })
    }

    const body = await req.json().catch(() => null)
    if (!body || typeof body.is_correct !== 'boolean') {
      return NextResponse.json({ error: 'is_correct (boolean) talab qilinadi' }, { status: 400 })
    }

    const payload = {
      diagnosis_id: body.diagnosis_id || null,
      user_id: user.id,
      source: sanitizeText(body.source || 'web', 20),
      crop: sanitizeText(body.crop || '', 50) || null,
      predicted_disease: sanitizeText(body.predicted_disease || '', 120) || null,
      is_correct: Boolean(body.is_correct),
      correct_disease: sanitizeText(body.correct_disease || '', 120) || null,
      region: sanitizeText(body.region || '', 80) || null,
      notes: sanitizeText(body.notes || '', 500) || null,
    }

    const { error } = await supabase.from('feedback').insert(payload)
    if (error) {
      console.warn('Feedback insert warning:', error.message)
    }

    return NextResponse.json({ ok: true, saved: !error })
  } catch (err: any) {
    console.error('Feedback error:', err)
    return NextResponse.json({ error: 'Fikrni saqlashda xatolik' }, { status: 500 })
  }
}

export async function GET() {
  try {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('feedback')
      .select('is_correct, crop, predicted_disease, created_at')
      .order('created_at', { ascending: false })
      .limit(200)

    if (error || !data) {
      return NextResponse.json({ total: 0, correct: 0, accuracy_pct: null })
    }

    const total = data.length
    const correct = data.filter((r) => r.is_correct).length
    const accuracy_pct = total > 0 ? Math.round((correct / total) * 100) : null
    return NextResponse.json({ total, correct, accuracy_pct, recent: data.slice(0, 10) })
  } catch {
    return NextResponse.json({ total: 0, correct: 0, accuracy_pct: null })
  }
}
