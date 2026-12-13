import { NextRequest, NextResponse } from 'next/server'
import { anthropic, MODEL, getAgronomSystemPrompt } from '@/lib/anthropic'
import { generateFallbackAgronomReply } from '@/lib/ai-fallback'
import { retrieveAgroKnowledge } from '@/lib/knowledge-rag'
import { normalizeQueryToLatin, matchOutputScript } from '@/lib/uz-translit'
import { createClient } from '@/lib/supabase/server'
import { checkRateLimit, sanitizeText } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const maxDuration = 30

export async function POST(req: NextRequest) {
  try {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Auth talab qilinadi' }, { status: 401 })
    }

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

    const body = await req.json().catch(() => null)
    if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
      return NextResponse.json({ error: "Xabarlar yo'q" }, { status: 400 })
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name, location, lat, lng')
      .eq('id', user.id)
      .single()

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
    const rawUserText = trimmed[trimmed.length - 1]?.content || ''

    // Lotin/Kirill avtomatik aniqlash (Stage 6.4)
    const { latin: normalizedQuery, wasCyrillic } = normalizeQueryToLatin(rawUserText)

    const rag = await retrieveAgroKnowledge(normalizedQuery, cropHint, userLocation, supabase)
    const soilInfo = rag.soil
      ? `Tuproq (ISRIC SoilGrids - ${rag.soil.region}): pH=${rag.soil.ph_water}, loy=${rag.soil.clay_pct}%, qum=${rag.soil.sand_pct}%, sho'rlanish=${rag.soil.salinity_risk}.`
      : ''
    const ragFacts = [
      soilInfo,
      ...rag.entries.map((e) => `[${e.source_name}] ${e.title_uz}: ${e.summary_uz}`),
    ]
      .filter(Boolean)
      .join('\n')

    const locationContext = userLocation
      ? `\n\nFoydalanuvchi joylashuvi: ${userLocation}.${profile?.lat ? ` (GPS: ${profile.lat.toFixed(2)}, ${profile.lng?.toFixed(2)})` : ''}${isXorazm ? " Hudud sho'rlangan tuproqli (Xorazm/Orolbo'yi) — sholi, paxta, qovun va sho'r yuvish xususiyatlarini hisobga oling." : ''}`
      : ''

    const scriptInstruction = wasCyrillic
      ? "\nMUHIM: Foydalanuvchi kirill yozuvida yozdi — javobni O'ZBEK KIRILL yozuvida bering."
      : ''
    const ragSection = ragFacts ? `\n\n══════ SQL VA OCHIQ MANBALAR (RAG) ══════\n${ragFacts}\nFaqat shu hujjatlar va tasdiqlangan preparatlar doirasida aniq doza ayting.` : ''
    const systemPrompt = getAgronomSystemPrompt(cropHint || undefined) + locationContext + ragSection + scriptInstruction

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
      text = await generateFallbackAgronomReply(normalizedQuery, userLocation, ragFacts)
    }

    text = matchOutputScript(text, wasCyrillic)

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
      {
        text,
        fallback_mode: fallbackUsed,
        rag_source: rag.source,
        rag_hits: rag.entries.length,
        script: wasCyrillic ? 'cyrillic' : 'latin',
      },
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
