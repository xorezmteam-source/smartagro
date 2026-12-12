import { NextRequest, NextResponse } from 'next/server'
import { anthropic, MODEL, getAgronomSystemPrompt } from '@/lib/anthropic'
import { generateFallbackAgronomReply } from '@/lib/ai-fallback'
import { createClient } from '@/lib/supabase/server'
import { checkRateLimit, sanitizeText } from '@/lib/rate-limit'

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

    // 2. RATE LIMIT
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
      return NextResponse.json({ error: "Xabarlar yo'q" }, { status: 400 })
    }

    // 4. Profilni olish — lokatsiya + Xorazm konteksti uchun
    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name, location, lat, lng')
      .eq('id', user.id)
      .single()

    // 5. Xabarlarni tozalash + cheklash
    const trimmed = body.messages
      .slice(-20)
      .map((m: any) => ({
        role: m.role === 'assistant' ? ('assistant' as const) : ('user' as const),
        content: sanitizeText(m.content, 4000),
      }))
      .filter((m) => m.content.length > 0)

    if (trimmed.length === 0) {
      return NextResponse.json({ error: "Bo'sh xabar" }, { status: 400 })
    }

    const userLocation = sanitizeText(body.region || profile?.location || '', 120)
    const cropHint = sanitizeText(body.crop || '', 50)
    const isXorazm = userLocation.toLowerCase().includes('xorazm') || userLocation.toLowerCase().includes('qoraqalpog')

    const locationContext = userLocation
      ? `\n\nFoydalanuvchi joylashuvi: ${userLocation}.${profile?.lat ? ` (GPS: ${profile.lat.toFixed(2)}, ${profile.lng?.toFixed(2)})` : ''}${isXorazm ? " Hudud sho'rlangan tuproqli (Xorazm/Orolbo'yi) — sholi, paxta, qovun va sho'r yuvish xususiyatlarini hisobga oling." : ''}`
      : ''

    const systemPrompt = getAgronomSystemPrompt(cropHint || undefined) + locationContext
    const lastUserText = trimmed[trimmed.length - 1]?.content || ''

    // 6. Claude API -> agar API key yo'q yoki xato bo'lsa, aqlli fallback
    let text = ''
    let fallbackUsed = false

    if (process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_API_KEY.includes('xxxxx')) {
      try {
        const response = await anthropic.messages.create({
          model: MODEL,
          max_tokens: 800,
          system: systemPrompt,
          messages: trimmed,
        })
        text = response.content
          .filter((b: any) => b.type === 'text')
          .map((b: any) => b.text)
          .join('\n')
          .trim()
      } catch (aiErr) {
        console.warn('Claude fallback triggered in /api/agronom:', aiErr)
      }
    }

    if (!text) {
      fallbackUsed = true
      text = await generateFallbackAgronomReply(lastUserText, userLocation)
    }

    // 7. DB'ga saqlash
    const userMsg = trimmed[trimmed.length - 1]
    if (userMsg?.role === 'user') {
      try {
        await supabase.from('chat_messages').insert([
          { user_id: user.id, role: 'user', content: userMsg.content },
          { user_id: user.id, role: 'assistant', content: text },
        ])
      } catch (dbErr) {
        console.warn('Chat history save warning:', dbErr)
      }
    }

    return NextResponse.json(
      { text, fallback_mode: fallbackUsed },
      {
        headers: {
          'X-RateLimit-Remaining': String(Math.max(0, rateLimitResult.remaining - 1)),
        },
      }
    )
  } catch (e: any) {
    console.error('Agronom API error:', e)
    return NextResponse.json(
      { error: "AI bilan bog'lanishda xatolik. Qaytadan urinib ko'ring." },
      { status: 500 }
    )
  }
}
