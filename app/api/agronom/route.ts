import { NextRequest, NextResponse } from 'next/server'
import { anthropic, MODEL, AGRONOM_SYSTEM_PROMPT } from '@/lib/anthropic'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'
export const maxDuration = 30

export async function POST(req: NextRequest) {
  try {
    // Auth check
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Auth talab qilinadi' }, { status: 401 })
    }

    const { messages } = await req.json()
    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ error: 'Xabarlar yo\'q' }, { status: 400 })
    }

    // Last 20 messages only (keep context manageable)
    const trimmed = messages.slice(-20).map((m: any) => ({
      role: m.role,
      content: String(m.content || '').slice(0, 4000)
    }))

    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 800,
      system: AGRONOM_SYSTEM_PROMPT,
      messages: trimmed,
    })

    const text = response.content
      .filter((b: any) => b.type === 'text')
      .map((b: any) => b.text)
      .join('\n')

    // Save to DB (last 2 messages: user question + AI answer)
    const userMsg = trimmed[trimmed.length - 1]
    if (userMsg?.role === 'user') {
      await supabase.from('chat_messages').insert([
        { user_id: user.id, role: 'user', content: userMsg.content },
        { user_id: user.id, role: 'assistant', content: text }
      ])
    }

    return NextResponse.json({ text })
  } catch (e: any) {
    console.error('Agronom API error:', e)
    return NextResponse.json(
      { error: 'AI bilan bog\'lanishda xatolik. Qaytadan urinib ko\'ring.' },
      { status: 500 }
    )
  }
}
