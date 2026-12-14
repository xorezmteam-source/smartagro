import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { getAgronomSystemPrompt } from '@/lib/anthropic'
import { generateFallbackAgronomReply } from '@/lib/ai-fallback'
import { retrieveAgroKnowledge } from '@/lib/knowledge-rag'
import { chatWithOwnAI, semanticSearchOllama } from '@/lib/local-ai'
import { normalizeQueryToLatin, matchOutputScript } from '@/lib/uz-translit'
import { cacheGet, cacheSet } from '@/lib/redis-cache'
import { createClient } from '@/lib/supabase/server'
import { checkRateLimit, sanitizeText } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const maxDuration = 45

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
      .slice(-12)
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
    const uiLang: 'uz' | 'ru' | 'en' = body.lang === 'ru' ? 'ru' : body.lang === 'en' ? 'en' : 'uz'
    const isXorazm = userLocation.toLowerCase().includes('xorazm') || userLocation.toLowerCase().includes('qoraqalpog')
    const rawUserText = trimmed[trimmed.length - 1]?.content || ''

    const { latin: normalizedQuery, wasCyrillic } = normalizeQueryToLatin(rawUserText)

    // 1. O'zimizning SQL + Ollama vector RAG qidiruvi
    const [rag, vecHits] = await Promise.all([
      retrieveAgroKnowledge(normalizedQuery, cropHint, userLocation, supabase),
      semanticSearchOllama(normalizedQuery, 3),
    ])

    const soilInfo = rag.soil
      ? `Tuproq (ISRIC SoilGrids - ${rag.soil.region}): pH=${rag.soil.ph_water}, loy=${rag.soil.clay_pct}%, qum=${rag.soil.sand_pct}%, sho'rlanish=${rag.soil.salinity_risk}.`
      : ''

    const mergedDocs = new Map<string, string>()
    rag.entries.forEach((e) => mergedDocs.set(e.slug, `[${e.source_name}] ${e.title_uz}: ${e.summary_uz}`))
    vecHits.forEach((v) => mergedDocs.set(v.slug, `[VectorRAG:${v.source_name}] ${v.title_uz}: ${v.summary_uz}`))

    const ragFacts = [soilInfo, ...Array.from(mergedDocs.values())].filter(Boolean).join('\n')

    const locationContext = userLocation
      ? `\n\nFoydalanuvchi joylashuvi: ${userLocation}.${profile?.lat ? ` (GPS: ${profile.lat.toFixed(2)}, ${profile.lng?.toFixed(2)})` : ''}${isXorazm ? " Hudud sho'rlangan tuproqli (Xorazm/Orolbo'yi) — sholi, paxta, qovun va sho'r yuvish xususiyatlarini hisobga oling." : ''}`
      : ''

    const scriptInstruction =
      uiLang === 'ru'
        ? '\nMUHIM: Foydalanuvchi rus tilini tanladi — javobni TOZA RUS TILIDA (Русский) bering.'
        : uiLang === 'en'
        ? '\nIMPORTANT: User selected English — reply clearly in ENGLISH.'
        : wasCyrillic
        ? "\nMUHIM: Foydalanuvchi kirill yozuvida yozdi — javobni O'ZBEK KIRILL yozuvida bering."
        : "\nMUHIM: Javobni TOZA O'ZBEK TILIDA (lotin), chuqur agronomik va amaliy yechimlar bilan bering."
    const ragSection = ragFacts
      ? `\n\n══════ O'ZIMIZNING RAG BILIM BAZASI ══════\n${ragFacts}\nFaqat shu hujjatlar va tasdiqlangan preparatlar doirasida aniq doza ayting.`
      : ''

    const systemPrompt = getAgronomSystemPrompt(cropHint || undefined) + locationContext + ragSection + scriptInstruction

    // 2. Redis / AI Response Cache (bir xil savollarda yuklamani 50%+ kamaytiradi)
    const cacheKey =
      'agro:chat:v2:' +
      crypto
        .createHash('sha256')
        .update(`${normalizedQuery.toLowerCase()}|${cropHint.toLowerCase()}|${userLocation.toLowerCase()}|${uiLang}|${wasCyrillic ? 'cyr' : 'lat'}`)
        .digest('hex')
        .slice(0, 24)

    let text = ''
    let modelUsed = 'local-knowledge-engine'
    let fromCache = false

    const cached = await cacheGet<{ text: string; model: string }>(cacheKey)
    if (cached?.text && trimmed.length <= 2) {
      text = cached.text
      modelUsed = `${cached.model}+cache`
      fromCache = true
    }

    if (!text) {
      const ownRes = await chatWithOwnAI([{ role: 'system', content: systemPrompt }, ...trimmed])
      if (ownRes?.text) {
        text = ownRes.text
        modelUsed = `ollama:${ownRes.model}`
      }
    }

    if (!text) {
      text = await generateFallbackAgronomReply({
        question: rawUserText,
        cropHint,
        location: userLocation,
        ragEntries: rag.entries,
        lang: uiLang,
      })
    }

    if (uiLang === 'uz') {
      text = matchOutputScript(text, wasCyrillic)
    }
    if (!fromCache && text.length > 20) {
      await cacheSet(cacheKey, { text, model: modelUsed }, 21600)
    }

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
        model: modelUsed,
        cached: fromCache,
        rag_source: vecHits.length > 0 ? `${rag.source}+ollama-vec` : rag.source,
        rag_hits: mergedDocs.size,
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
