import { NextRequest, NextResponse } from 'next/server'
import { generateFallbackAgronomReply } from '@/lib/ai-fallback'
import { chatWithOwnAI } from '@/lib/local-ai'
import { getAgronomSystemPrompt } from '@/lib/anthropic'
import { checkRateLimit, constantTimeEqual, getClientIP, sanitizeText } from '@/lib/rate-limit'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const secret = process.env.DIALOGFLOW_WEBHOOK_SECRET || ''
    if (!secret) {
      return NextResponse.json({ error: 'Dialogflow webhook o‘chirilgan (DIALOGFLOW_WEBHOOK_SECRET yo‘q)' }, { status: 403 })
    }
    const provided = req.headers.get('x-dialogflow-secret') || ''
    if (!constantTimeEqual(provided, secret)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const ip = getClientIP(req)
    const rl = await checkRateLimit(`df:${ip}`, 'webhook')
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 })
    }

    const body = await req.json().catch(() => null)
    const queryText = sanitizeText(body?.queryResult?.queryText || '', 800)
    if (!queryText) {
      return NextResponse.json({ fulfillmentText: 'Savolingizni yozing.' })
    }

    const own = await chatWithOwnAI([
      { role: 'system', content: getAgronomSystemPrompt() },
      { role: 'user', content: queryText },
    ])
    const aiReply = own?.text || (await generateFallbackAgronomReply(queryText))

    return NextResponse.json({
      fulfillmentText: aiReply,
      fulfillmentMessages: [{ text: { text: [aiReply] } }],
      source: 'fermerchi-self-hosted-webhook',
    })
  } catch {
    return NextResponse.json({
      fulfillmentText: "Xatolik yuz berdi. Qaytadan urinib ko'ring.",
    })
  }
}

export async function GET() {
  return NextResponse.json({ status: 'Fermerchi Webhook Ready' })
}
