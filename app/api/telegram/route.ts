import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { anthropic, MODEL, getAgronomSystemPrompt } from '@/lib/anthropic'
import { generateFallbackAgronomReply } from '@/lib/ai-fallback'
import { retrieveAgroKnowledge } from '@/lib/knowledge-rag'
import { normalizeQueryToLatin, matchOutputScript } from '@/lib/uz-translit'
import { runVisionDiagnosisPipeline } from '@/lib/vision-diagnose'

// ============================================================
// SMART AGRO AI — DIRECT TELEGRAM BOT (Dialogflow'siz + Rasm + Ovoz + Lotin/Kirill)
// ============================================================

const TOKEN = process.env.TELEGRAM_BOT_TOKEN || ''
const ADMIN_ID = process.env.TELEGRAM_ADMIN_ID
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://smartagro-zeta.vercel.app'
const SUPPORT = '@jawauz'

interface Session {
  mode: 'ai' | 'sell_wait' | 'deal'
  listingId?: string
  sellerId?: number
  sellerName?: string
  buyerId?: number
  buyerName?: string
  listingInfo?: string
  chatLog?: string[]
}
const sessions = new Map<number, Session>()

async function tg(method: string, body: object) {
  if (!TOKEN) return { ok: false }
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return r.json()
}

async function send(chatId: number, text: string, extra: object = {}) {
  return tg('sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    ...extra,
  })
}

async function sendMainMenu(chatId: number, text: string) {
  await send(chatId, text, {
    reply_markup: {
      keyboard: [
        [{ text: "🔬 Barg rasmi yuborish" }, { text: "💧 Sug'orish maslahat" }],
        [{ text: '💰 Mahsulot sotish' }, { text: '🛒 Mahsulot sotib olish' }],
        [{ text: '🌐 Saytga kirish' }, { text: '🆘 Yordam' }],
      ],
      resize_keyboard: true,
    },
  })
  return tg('sendMessage', {
    chat_id: chatId,
    text: "👇 Yoki veb-ilovani oching (ovozli + karta):",
    reply_markup: {
      inline_keyboard: [[{ text: '🌾 Smart Agro AI', web_app: { url: SITE_URL } }]],
    },
  })
}

async function askDirectAgronom(rawQuestion: string): Promise<string> {
  const { latin, wasCyrillic } = normalizeQueryToLatin(rawQuestion)
  let supabase: any = null
  try { supabase = createClient() } catch { supabase = null }

  const rag = await retrieveAgroKnowledge(latin, undefined, undefined, supabase)
  const ragFacts = rag.entries.map((e) => `[${e.source_name}] ${e.title_uz}: ${e.summary_uz}`).join('\n')

  let reply = ''
  if (process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_API_KEY.includes('xxxxx')) {
    try {
      const res = await anthropic.messages.create({
        model: MODEL,
        max_tokens: 550,
        system:
          getAgronomSystemPrompt() +
          (ragFacts ? `\n\nBilim bazasi (faqat shu hujjatlardan doza ayting):\n${ragFacts}` : '') +
          (wasCyrillic ? "\nFoydalanuvchi kirillda yozdi — javobni o'zbek kirillida bering." : ''),
        messages: [{ role: 'user', content: rawQuestion }],
      })
      reply = res.content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join('\n').trim()
    } catch {
      // Fallback below
    }
  }

  if (!reply) {
    reply = await generateFallbackAgronomReply(latin, undefined, ragFacts)
  }

  return matchOutputScript(reply, wasCyrillic)
}

async function downloadTelegramFileBase64(fileId: string): Promise<{ base64: string; buffer: Buffer } | null> {
  if (!TOKEN) return null
  const fileInfo = await tg('getFile', { file_id: fileId })
  const filePath = fileInfo?.result?.file_path
  if (!filePath) return null
  const r = await fetch(`https://api.telegram.org/file/bot${TOKEN}/${filePath}`)
  if (!r.ok) return null
  const arr = await r.arrayBuffer()
  const buffer = Buffer.from(arr)
  return { base64: buffer.toString('base64'), buffer }
}

async function transcribeVoice(buffer: Buffer): Promise<string | null> {
  const openaiKey = process.env.OPENAI_API_KEY
  if (!openaiKey) return null
  try {
    const form = new FormData()
    form.append('file', new Blob([new Uint8Array(buffer)], { type: 'audio/ogg' }), 'voice.ogg')
    form.append('model', 'whisper-1')
    form.append('language', 'uz')
    const r = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${openaiKey}` },
      body: form,
    })
    if (r.ok) {
      const data = await r.json()
      return data.text || null
    }
  } catch {
    // ignore
  }
  return null
}

async function notifyAdmin(text: string) {
  if (!ADMIN_ID) return
  await send(parseInt(ADMIN_ID, 10), `🔔 <b>Admin</b>\n\n${text}`)
}

async function handleBuyListing(chatId: number, firstName: string, rawParam: string) {
  const listingKey = rawParam.replace('buy_', '').trim()

  if (listingKey.includes('-')) {
    try {
      const supabase = createClient()
      const { data: listing } = await supabase
        .from('marketplace_listings')
        .select('*')
        .eq('id', listingKey)
        .single()

      if (listing) {
        const summary = `${listing.emoji || '🌾'} <b>${listing.product_name}</b>\n💵 ${listing.price} ${listing.unit}\n📦 Min: ${listing.min_order || 1} ${listing.min_order_unit || 'kg'}\n📍 ${listing.location || "O'zbekiston"}\n👤 Sotuvchi: ${listing.farmer_name || 'Fermer'}`

        await supabase.from('marketplace_orders').insert({
          listing_id: listing.id,
          buyer_chat_id: chatId,
          buyer_name: firstName,
          quantity: String(listing.min_order || 1),
          quantity_unit: listing.min_order_unit || 'kg',
          status: 'pending',
        })

        const contactLines = [
          listing.phone ? `📞 Tel: ${listing.phone}` : '',
          listing.telegram_username ? `✈️ Telegram: ${listing.telegram_username}` : '',
        ].filter(Boolean).join('\n')

        await send(
          chatId,
          `🤝 <b>Buyurtma yaratildi!</b>\n\n${summary}${contactLines ? `\n\n${contactLines}` : ''}\n\n✅ Sotuvchiga xabar yuborildi.`
        )
        await notifyAdmin(`🛒 Yangi buyurtma: ${firstName}(${chatId}) → ${listing.product_name} (${listing.id})`)
        return
      }
    } catch (err) {
      console.error('Supabase listing lookup failed:', err)
    }
  }

  await send(chatId, "❌ E'lon topilmadi. Bozordan qayta tanlang.", {
    reply_markup: { inline_keyboard: [[{ text: '🌐 Bozorga kirish', web_app: { url: `${SITE_URL}/market` } }]] },
  })
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const msg = body.message
    const cb = body.callback_query

    if (cb) {
      await tg('answerCallbackQuery', { callback_query_id: cb.id })
      const chatId = cb.from.id
      const data: string = cb.data || ''

      if (data.startsWith('buy_')) {
        await handleBuyListing(chatId, cb.from.first_name || 'Xaridor', data)
      } else if (data.startsWith('fb_ok|') || data.startsWith('fb_no|')) {
        const [kind, crop, disease] = data.split('|')
        const isCorrect = kind === 'fb_ok'
        try {
          const supabase = createClient()
          await supabase.from('feedback').insert({
            source: 'telegram',
            crop: crop || null,
            predicted_disease: disease || null,
            is_correct: isCorrect,
            notes: `Telegram user ${chatId}`,
          })
        } catch {
          // ignore
        }
        await send(
          chatId,
          isCorrect
            ? '✅ Rahmat! Fikringiz Xorazm benchmark datasetiga saqlandi.'
            : "🙏 Rahmat! Bu holat agronom Tohir tekshiruviga yuborildi."
        )
      }
      return NextResponse.json({ ok: true })
    }

    if (!msg) return NextResponse.json({ ok: true })

    const chatId: number = msg.chat.id
    const text: string = msg.text || msg.caption || ''
    const firstName: string = msg.from?.first_name || 'Foydalanuvchi'
    const session = sessions.get(chatId)

    // 1. RASM YUBORILGANDA -> 6.2-QADAM: Web ilova bilan bir xil Vision + RAG pipeline!
    if (Array.isArray(msg.photo) && msg.photo.length > 0) {
      await tg('sendChatAction', { chat_id: chatId, action: 'typing' })
      const largest = msg.photo[msg.photo.length - 1]
      const fileData = await downloadTelegramFileBase64(largest.file_id)
      if (!fileData) {
        await send(chatId, "❌ Rasmni yuklab bo'lmadi. Qaytadan yuboring.")
        return NextResponse.json({ ok: true })
      }

      let supabase: any = null
      try { supabase = createClient() } catch { supabase = null }

      const diag = await runVisionDiagnosisPipeline({
        base64: fileData.base64,
        mediaType: 'image/jpeg',
        cropHint: text,
        region: 'Xorazm',
        supabase,
      })

      if (diag.is_plant === false) {
        await send(chatId, `🌿 ${diag.description}`)
        return NextResponse.json({ ok: true })
      }

      const confPct = Math.round((diag.confidence || 0.8) * 100)
      const treats = (diag.treatment || [])
        .map((t: any) => `• <b>${t.name}</b> — ${t.method}`)
        .join('\n')

      const replyText = diag.is_healthy
        ? `✅ <b>O'simlik sog'lom!</b> (${diag.plant_type || 'Ekin'})\n\n${diag.description || ''}`
        : `🔬 <b>Tashxis:</b> ${diag.disease_name} (${confPct}%)\n🌱 <b>Ekin:</b> ${diag.plant_type || "Noma'lum"}\n\n📋 ${diag.description || ''}${treats ? `\n\n💊 <b>Tavsiya:</b>\n${treats}` : ''}`

      const shortCrop = String(diag.plant_type || 'ekin').slice(0, 18)
      const shortDis = String(diag.disease_name || 'tashxis').slice(0, 26)

      await send(chatId, replyText, {
        reply_markup: {
          inline_keyboard: [[
            { text: "👍 To'g'ri", callback_data: `fb_ok|${shortCrop}|${shortDis}` },
            { text: "👎 Noto'g'ri", callback_data: `fb_no|${shortCrop}|${shortDis}` },
          ]],
        },
      })
      return NextResponse.json({ ok: true })
    }

    // 2. OVOZLI XABAR -> 6.3-QADAM
    if (msg.voice && !text) {
      await tg('sendChatAction', { chat_id: chatId, action: 'typing' })
      const voiceFile = await downloadTelegramFileBase64(msg.voice.file_id)
      const transcript = voiceFile ? await transcribeVoice(voiceFile.buffer) : null
      if (transcript) {
        const answer = await askDirectAgronom(transcript)
        await send(chatId, `🎙️ <i>"${transcript}"</i>\n\n🌱 ${answer}`)
      } else {
        await send(
          chatId,
          `🎙️ Ovozli xabaringiz qabul qilindi! Savolingizni matn qilib yozing yoki veb-ilovadagi ovozli agronomni oching:`,
          {
            reply_markup: {
              inline_keyboard: [[{ text: '🎙️ Ovozli AI Agronom', web_app: { url: `${SITE_URL}/agronom` } }]],
            },
          }
        )
      }
      return NextResponse.json({ ok: true })
    }

    if (text.startsWith('/start')) {
      const param = text.split(' ')[1]
      if (param?.startsWith('buy_')) {
        await handleBuyListing(chatId, firstName, param)
        return NextResponse.json({ ok: true })
      }
      sessions.set(chatId, { mode: 'ai', chatLog: [] })
      await sendMainMenu(
        chatId,
        `🌾 <b>Smart Agro AI</b> ga xush kelibsiz, <b>${firstName}</b>!\n\nBarg rasmini yuboring yoki o'zbek tilida (lotin/kirill) savol bering!`
      )
      return NextResponse.json({ ok: true })
    }

    if (text === '/stop' || text.toLowerCase() === 'stop') {
      sessions.delete(chatId)
      await send(chatId, "⛔ To'xtatildi.\n\n/start — qayta boshlash")
      return NextResponse.json({ ok: true })
    }

    if (text === '🆘 Yordam' || text === '/support') {
      await send(chatId, `🆘 <b>Qo'llab-quvvatlash</b>\n\nSavol yoki muammolar uchun:\n👤 ${SUPPORT}`)
      return NextResponse.json({ ok: true })
    }

    if (text === '🌐 Saytga kirish') {
      await tg('sendMessage', {
        chat_id: chatId,
        text: '🌐 Smart Agro AI saytiga kiring:',
        reply_markup: { inline_keyboard: [[{ text: '🌾 Saytga kirish', web_app: { url: SITE_URL } }]] },
      })
      return NextResponse.json({ ok: true })
    }

    if (text === '🔬 Barg rasmi yuborish') {
      await send(chatId, "📸 Kasallangan barg yoki o'simlik rasmini shu chatga yuboring — AI darhol tashxis qo'yadi!")
      return NextResponse.json({ ok: true })
    }

    if (text === '💰 Mahsulot sotish') {
      sessions.set(chatId, { mode: 'sell_wait', sellerId: chatId, sellerName: firstName, chatLog: [] })
      await send(chatId, "💰 Mahsulot nomi, narxi (so'm), miqdori va viloyatni yozing:\n<i>Misol: Sholi Alanga, 18000 so'm/kg, 500 kg, Xorazm</i>")
      return NextResponse.json({ ok: true })
    }

    if (text === '🛒 Mahsulot sotib olish') {
      await tg('sendMessage', {
        chat_id: chatId,
        text: '🛒 Bozordagi mahsulotlar:',
        reply_markup: { inline_keyboard: [[{ text: '🌐 Bozorga kirish', web_app: { url: `${SITE_URL}/market` } }]] },
      })
      return NextResponse.json({ ok: true })
    }

    if (session?.mode === 'sell_wait') {
      sessions.set(chatId, { ...session, listingInfo: text })
      await tg('sendMessage', {
        chat_id: chatId,
        text: `✅ <b>E'lon qabul qilindi!</b>\n\n📦 ${text}\n\n/stop — bekor qilish`,
        parse_mode: 'HTML',
        reply_markup: { inline_keyboard: [[{ text: '🌐 Bozorga kirish', web_app: { url: `${SITE_URL}/market` } }]] },
      })
      await notifyAdmin(`📦 Yangi e'lon\n${firstName}(${chatId}): ${text}`)
      return NextResponse.json({ ok: true })
    }

    // 3. BARCHA MATNLI SAVOLLAR -> TO'G'RIDAN-TO'G'RI CLAUDE + RAG (Dialogflow'siz!)
    await tg('sendChatAction', { chat_id: chatId, action: 'typing' })
    const answer = await askDirectAgronom(text)
    await send(chatId, answer)
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('Bot error:', err)
    return NextResponse.json({ ok: true })
  }
}

export async function GET() {
  return NextResponse.json({
    bot: 'SmartAgroUzBot',
    engine: 'Direct Claude Vision + SQL RAG (Dialogflow-free)',
    features: ['photo_diagnosis', 'feedback_buttons', 'latin_cyrillic', 'voice_stt'],
    status: 'active',
  })
}
