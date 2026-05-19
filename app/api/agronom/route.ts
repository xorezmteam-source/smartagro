import { NextRequest, NextResponse } from 'next/server'
import { anthropic, MODEL, getAgronomSystemPrompt } from '@/lib/anthropic'
import { createClient } from '@/lib/supabase/server'
import { checkRateLimit, getClientIP, sanitizeText } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const maxDuration = 30

export async function POST(req: NextRequest) {
  try {
    // 1. AUTH check
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Auth talab qilinadi' }, { status: 401 })
    }

    // 2. RATE LIMIT — userID asosida (IP'ni aldash qiyinroq)
    const rateLimitResult = await checkRateLimit(user.id, 'agronom')
    if (!rateLimitResult.allowed) {
      return NextResponse.json(
        {
          error: `Juda ko'p so'rov. ${rateLimitResult.resetIn} soniyadan keyin urinib ko'ring.`,
          retry_after: rateLimitResult.resetIn,
        },
        {
          status: 429,
          headers: {
            'Retry-After': String(rateLimitResult.resetIn),
            'X-RateLimit-Remaining': '0',
          },
        }
      )
    }

    // 3. INPUT validation
    const body = await req.json().catch(() => null)
    if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
      return NextResponse.json({ error: 'Xabarlar yo\'q' }, { status: 400 })
    }

    // 4. Profilni olish — lokatsiya kontekst uchun
    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name, location, lat, lng')
      .eq('id', user.id)
      .single()

    // 5. Xabarlarni tozalash + cheklash
    const trimmed = body.messages.slice(-20).map((m: any) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: sanitizeText(m.content, 4000),
    })).filter((m: any) => m.content.length > 0)

    if (trimmed.length === 0) {
      return NextResponse.json({ error: 'Bo\'sh xabar' }, { status: 400 })
    }

    // 6. Kontekst — lokatsiya + foydalanuvchi nomi
    const locationContext = profile?.location 
      ? `\n\nFoydalanuvchi joylashuvi: ${profile.location}. ${profile.lat ? `(GPS: ${profile.lat.toFixed(2)}, ${profile.lng.toFixed(2)})` : ''}`
      : ''
    
    const systemPrompt = getAgronomSystemPrompt() + locationContext

    // 7. Claude'ga so'rov
    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 800,
      system: systemPrompt,
      messages: trimmed,
    })

    const text = response.content
      .filter((b: any) => b.type === 'text')
      .map((b: any) => b.text)
      .join('\n')

    // 8. DB'ga saqlash
    const userMsg = trimmed[trimmed.length - 1]
    if (userMsg?.role === 'user') {
      await supabase.from('chat_messages').insert([
        { user_id: user.id, role: 'user', content: userMsg.content },
        { user_id: user.id, role: 'assistant', content: text }
      ])
    }

    return NextResponse.json(
      { text },
      {
        headers: {
          'X-RateLimit-Remaining': String(rateLimitResult.remaining - 1),
        },
      }
    )
  } catch (e: any) {
    // Productionda detallarni oshkor qilmaymiz
    console.error('Agronom API error:', e)
    return NextResponse.json(
      { error: 'AI bilan bog\'lanishda xatolik. Qaytadan urinib ko\'ring.' },
      { status: 500 }
    )
  }
}
