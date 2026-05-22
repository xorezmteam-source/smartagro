import { NextRequest, NextResponse } from 'next/server'

// ============================================================
// DIALOGFLOW FULFILLMENT WEBHOOK
// Qiyin savollarni Claude AI ga uzatadi
// ============================================================

const CLAUDE_KEY = process.env.ANTHROPIC_API_KEY!

async function askClaude(question: string): Promise<string> {
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': CLAUDE_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 500,
        system: `Siz Smart Agro AI — O'zbekiston fermerlari uchun AI agronomsiz.

QOIDALAR:
- Faqat oddiy matn. ## | --- * belgisiz
- 3-5 ta qisqa jumla
- O'zbek tilida (lotin)
- Mahalliy dorilar: Aktara, Confidor, Ridomil Gold, Karate Zeon
- Aniq doza va ko'rsatma bering
- Telegram uchun yozayapsiz`,
        messages: [{ role: 'user', content: question }],
      }),
    })
    const data = await r.json()
    return data.content?.[0]?.text || "Xatolik yuz berdi."
  } catch {
    return "AI bilan bog'lanishda xatolik. Qaytadan urinib ko'ring."
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()

    // Dialogflow'dan kelgan savol
    const queryText = body?.queryResult?.queryText || ''
    const intentName = body?.queryResult?.intent?.displayName || ''
    const sessionId = body?.session || ''

    console.log(`Dialogflow fulfillment: intent=${intentName}, query=${queryText}`)

    // Claude'dan javob olish
    const aiReply = await askClaude(queryText)

    // Dialogflow formatida qaytarish
    return NextResponse.json({
      fulfillmentText: aiReply,
      fulfillmentMessages: [
        {
          text: {
            text: [aiReply]
          }
        }
      ],
      source: 'smart-agro-ai-webhook',
    })

  } catch (err) {
    console.error('Dialogflow fulfillment error:', err)
    return NextResponse.json({
      fulfillmentText: "Xatolik yuz berdi. Qaytadan urinib ko'ring.",
    })
  }
}

// Dialogflow webhook verification uchun GET
export async function GET() {
  return NextResponse.json({ status: 'Smart Agro AI Fulfillment Webhook Active' })
}
