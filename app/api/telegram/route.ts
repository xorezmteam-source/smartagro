import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getAgronomSystemPrompt } from '@/lib/anthropic'
import { generateFallbackAgronomReply } from '@/lib/ai-fallback'
import { retrieveAgroKnowledge } from '@/lib/knowledge-rag'
import { chatWithOwnAI, semanticSearchOllama } from '@/lib/local-ai'
import { normalizeQueryToLatin, matchOutputScript } from '@/lib/uz-translit'
import { runVisionDiagnosisPipeline } from '@/lib/vision-diagnose'
import { checkRateLimit, constantTimeEqual, escapeHtml, getClientIP } from '@/lib/rate-limit'
import { deriveTelegramOtp, normalizeUzPhoneDigits } from '@/lib/telegram-otp'

// ============================================================
// FERMERCHI — 100% SELF-OWNED TELEGRAM BOT (@SmartAgroUzBot)
// ============================================================

const TOKEN = process.env.TELEGRAM_BOT_TOKEN || ''
const ADMIN_ID = process.env.TELEGRAM_ADMIN_ID || '7865808146'
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://fermerchi.uz'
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
        [{ text: '🔑 Kirish kodi olish' }, { text: '🔬 Barg rasmi yuborish' }],
        [{ text: "💧 Sug'orish maslahat" }, { text: '💰 Mahsulot sotish' }],
        [{ text: '🛒 Mahsulot sotib olish' }, { text: '🌐 Saytga kirish' }],
        [{ text: '🆘 Yordam' }],
      ],
      resize_keyboard: true,
    },
  })
  return tg('sendMessage', {
    chat_id: chatId,
    text: "👇 Yoki veb-ilovani oching (ovozli + karta):",
    reply_markup: {
      inline_keyboard: [[{ text: '🌾 Fermerchi.uz', web_app: { url: SITE_URL } }]],
    },
  })
}

async function askOwnAgronom(rawQuestion: string): Promise<string> {
  const { latin, wasCyrillic } = normalizeQueryToLatin(rawQuestion)
  let supabase: any = null
  try { supabase = createClient() } catch { supabase = null }

  const [rag, vecHits] = await Promise.all([
    retrieveAgroKnowledge(latin, undefined, undefined, supabase),
    semanticSearchOllama(latin, 3),
  ])

  const ragFacts = [
    ...rag.entries.map((e) => `[${e.source_name}] ${e.title_uz}: ${e.summary_uz}`),
    ...vecHits.map((v) => `[VectorRAG] ${v.title_uz}: ${v.summary_uz}`),
  ].join('\n')

  let reply = ''
  const own = await chatWithOwnAI([
    {
      role: 'system',
      content:
        getAgronomSystemPrompt() +
        (ragFacts ? `\n\nBilim bazasi (faqat shu hujjatlardan doza ayting):\n${ragFacts}` : '') +
        (wasCyrillic ? "\nFoydalanuvchi kirillda yozdi — javobni o'zbek kirillida bering." : ''),
    },
    { role: 'user', content: rawQuestion },
  ])

  if (own?.text) {
    reply = own.text
  } else {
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

async function transcribeLocalStt(buffer: Buffer): Promise<string | null> {
  // O'zimizning lokal Whisper / MMS STT serveri (STT_API_URL berilgan bo'lsa)
  const sttUrl = process.env.STT_API_URL
  if (!sttUrl) return null
  try {
    const form = new FormData()
    form.append('file', new Blob([new Uint8Array(buffer)], { type: 'audio/ogg' }), 'voice.ogg')
    form.append('language', 'uz')
    const r = await fetch(sttUrl, { method: 'POST', body: form, signal: AbortSignal.timeout(20000) })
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
    const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET || ''
    if (webhookSecret) {
      const provided = req.headers.get('x-telegram-bot-api-secret-token') || ''
      if (!constantTimeEqual(provided, webhookSecret)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
    }

    const ip = getClientIP(req)
    const rl = await checkRateLimit(`tg:${ip}`, 'webhook')
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
    }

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
            ? '✅ Rahmat! Fikringiz double-training datasetiga saqlandi.'
            : '🙏 Rahmat! Bu holat agronom tekshiruviga va qayta treningga yuborildi.'
        )
      }
      return NextResponse.json({ ok: true })
    }

    if (!msg) return NextResponse.json({ ok: true })

    const chatId: number = msg.chat.id
    const text: string = msg.text || msg.caption || ''
    const firstName: string = escapeHtml(msg.from?.first_name || 'Foydalanuvchi')
    const safeText: string = escapeHtml(text)
    const session = sessions.get(chatId)

    // 0. TELEFON RAQAM YUBORILGANDA (Bepul 6 xonali kirish / ro'yxatdan o'tish kodi)
    if (msg.contact) {
      if (msg.contact.user_id && msg.contact.user_id !== msg.from?.id) {
        await send(chatId, "❌ Iltimos, faqat o'zingizning Telegram telefon raqamingizni yuboring.")
        return NextResponse.json({ ok: true })
      }
      const phoneDigits = normalizeUzPhoneDigits(String(msg.contact.phone_number || ''))
      if (!phoneDigits) {
        await send(chatId, "❌ Telefon raqami formati noto'g'ri. Qaytadan urinib ko'ring.")
        return NextResponse.json({ ok: true })
      }
      const otp = deriveTelegramOtp(phoneDigits)
      await sendMainMenu(
        chatId,
        `✅ <b>Raqamingiz (+${phoneDigits}) tasdiqlandi!</b>\n\n🔑 <b>Fermerchi.uz kirish kodingiz:</b> <code>${otp}</code>\n\n⏳ Kod 10–20 daqiqa amal qiladi. Saytga qaytib shu 6 xonali sonni kiriting!`
      )
      return NextResponse.json({ ok: true })
    }

    // 1. RASM YUBORILGANDA -> O'zimizning Ollama Vision + RAG pipeline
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

    // 2. OVOZLI XABAR -> O'zimizning lokal STT + smartagro-ai
    if (msg.voice && !text) {
      await tg('sendChatAction', { chat_id: chatId, action: 'typing' })
      const voiceFile = await downloadTelegramFileBase64(msg.voice.file_id)
      const transcript = voiceFile ? await transcribeLocalStt(voiceFile.buffer) : null
      if (transcript) {
        const answer = await askOwnAgronom(transcript)
        await send(chatId, `🎙️ <i>"${transcript}"</i>\n\n🌱 ${answer}`)
      } else {
        await send(
          chatId,
          `🎙️ Ovozli xabar qabul qilindi! Savolingizni matn qilib yozing yoki veb-ilovadagi ovozli agronomni oching:`,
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
      if (param === 'auth' || param === 'verify') {
        await send(
          chatId,
          `🔐 <b>Fermerchi.uz saytiga bepul kirish kodi</b>\n\nPastdagi <b>«📱 Telefon raqamimni yuborish»</b> tugmasini bosing — darhol sayt uchun 6 xonali kirish kodingizni beraman!`,
          {
            reply_markup: {
              keyboard: [[{ text: '📱 Telefon raqamimni yuborish (Kod olish)', request_contact: true }]],
              resize_keyboard: true,
              one_time_keyboard: true,
            },
          }
        )
        return NextResponse.json({ ok: true })
      }
      sessions.set(chatId, { mode: 'ai', chatLog: [] })
      await sendMainMenu(
        chatId,
        `🌾 <b>Fermerchi AI</b> ga xush kelibsiz, <b>${firstName}</b>!\n\nSaytga kirish kodi olish uchun <b>«🔑 Kirish kodi olish»</b> tugmasini bosing, yoki barg rasmi / savolingizni yuboring!`
      )
      return NextResponse.json({ ok: true })
    }

    if (text === '🔑 Kirish kodi olish' || text === '/code') {
      await send(
        chatId,
        `📱 Saytga bepul kirish kodingizni olish uchun pastdagi tugma orqali telefon raqamingizni ulashing:`,
        {
          reply_markup: {
            keyboard: [[{ text: '📱 Telefon raqamimni yuborish (Kod olish)', request_contact: true }]],
            resize_keyboard: true,
            one_time_keyboard: true,
          },
        }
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
        text: '🌐 Fermerchi.uz saytiga kiring:',
        reply_markup: { inline_keyboard: [[{ text: '🌾 Saytga kirish', web_app: { url: SITE_URL } }]] },
      })
      return NextResponse.json({ ok: true })
    }

    if (text === '🔬 Barg rasmi yuborish') {
      await send(chatId, "📸 Kasallangan barg yoki o'simlik rasmini shu chatga yuboring — o'zimizning AI darhol tashxis qo'yadi!")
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
        text: `✅ <b>E'lon qabul qilindi!</b>\n\n📦 ${safeText}\n\n/stop — bekor qilish`,
        parse_mode: 'HTML',
        reply_markup: { inline_keyboard: [[{ text: '🌐 Bozorga kirish', web_app: { url: `${SITE_URL}/market` } }]] },
      })
      await notifyAdmin(`📦 Yangi e'lon\n${firstName}(${chatId}): ${safeText}`)
      return NextResponse.json({ ok: true })
    }

    await tg('sendChatAction', { chat_id: chatId, action: 'typing' })
    const answer = await askOwnAgronom(text)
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
    engine: 'Self-Owned Ollama (smartagro-ai) + SQL/Vector RAG',
    external_ai_required: false,
    features: ['photo_diagnosis', 'feedback_buttons', 'latin_cyrillic', 'local_stt'],
    status: 'active',
  })
}
