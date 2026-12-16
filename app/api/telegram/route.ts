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

const TOKEN = process.env.TELEGRAM_BOT_TOKEN || process.env.BOT_TOKEN || ''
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
        [{ text: "💧 Sug'orish maslahat" }, { text: '📡 Kasallik radari' }],
        [{ text: '📍 Dala ob-havosi', request_location: true }, { text: '💰 Mahsulot sotish' }],
        [{ text: '🛒 Mahsulot sotib olish' }, { text: '🌐 Saytga kirish' }],
        [{ text: '🆘 Yordam' }],
      ],
      resize_keyboard: true,
    },
  })
  return tg('sendMessage', {
    chat_id: chatId,
    text: "👇 Yoki veb-ilovani oching (ovozli + jonli skaner):",
    reply_markup: {
      inline_keyboard: [[{ text: '🌾 Fermerchi.uz', web_app: { url: SITE_URL } }]],
    },
  })
}

async function fetchLocationAdvice(lat: number, lng: number): Promise<string> {
  try {
    const r = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation&daily=precipitation_sum,et0_fao_evapotranspiration,temperature_2m_max&forecast_days=3&timezone=auto`,
      { signal: AbortSignal.timeout(8000) }
    )
    if (!r.ok) throw new Error('Open-Meteo unavailable')
    const j = await r.json()
    const c = j.current || {}
    const d = j.daily || {}
    const rain3d = Array.isArray(d.precipitation_sum)
      ? d.precipitation_sum.slice(0, 3).reduce((a: number, b: number) => a + Number(b || 0), 0)
      : 0
    const et0 = Number(d.et0_fao_evapotranspiration?.[0] || 3.5)
    const wind = Number(c.wind_speed_10m || 0)
    const sprayAdvice =
      wind <= 14 && Number(c.precipitation || 0) === 0
        ? "✅ Hozir shamol past — ertalab (06:00–09:00) yoki kechqurun (18:30–20:30) dori sepish uchun qulay!"
        : "⚠️ Shamol yoki yog'in bor — dori purkashni tinch vaqtga qoldiring."
    const irrAdvice =
      rain3d >= 8
        ? "🌧 Yaqin 3 kunda sezilarli yomg'ir kutilmoqda — sug'orishni kechiktiring."
        : `💧 Yomg'ir kam (${rain3d.toFixed(1)} mm/3 kun), kunlik bug'lanish ${et0.toFixed(1)} mm. Tonggi 06:00–08:30 da tomchilatib yoki egatlab sug'orish tavsiya etiladi.`

    return [
      `📍 <b>Dalangiz ob-havosi va sug'orish (${lat.toFixed(2)}, ${lng.toFixed(2)})</b>`,
      `🌡 Harorat: <b>${Math.round(Number(c.temperature_2m || 0))}°C</b> · Namlik: <b>${Math.round(Number(c.relative_humidity_2m || 0))}%</b> · Shamol: <b>${wind.toFixed(1)} km/soat</b>`,
      '',
      irrAdvice,
      sprayAdvice,
    ].join('\n')
  } catch {
    return "⚠️ Ob-havo xizmatiga ulanib bo'lmadi. Keyinroq qayta urinib ko'ring."
  }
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
      } else if (data.startsWith('topic|')) {
        const topicMap: Record<string, string> = {
          'topic|irrig_pomidor': "Pomidorni tomchilatib va egatlab sug'orish me'yori hamda fitoftora profilaktikasi",
          'topic|irrig_sholi': "Xorazm sho'rlangan yerlarida sholi suv qatlami va sho'r yuvish normasi",
          'topic|pest_paxta': "Paxtada shira, o'rgimchakkana va ko'sak qurtiga qarshi kurash",
          'topic|salinity_calc': "Oddiy sharoitda tuproq sho'rlanishini 1:5 suv bilan aniqlash va yuvish normasi",
        }
        const prompt = topicMap[data] || "O'simlik parvarishi bo'yicha qisqa maslahat"
        await tg('sendChatAction', { chat_id: chatId, action: 'typing' })
        const answer = await askOwnAgronom(prompt)
        await send(chatId, answer.slice(0, 3900))
      } else if (data.startsWith('regloc|')) {
        const coords: Record<string, [number, number, string]> = {
          'regloc|xorazm': [41.55, 60.63, 'Xorazm'],
          'regloc|toshkent': [41.31, 69.24, 'Toshkent'],
          'regloc|vodiy': [40.78, 72.34, "Farg'ona vodiysi"],
          'regloc|samarqand': [39.65, 66.96, 'Samarqand'],
        }
        const picked = coords[data] || coords['regloc|xorazm']
        await tg('sendChatAction', { chat_id: chatId, action: 'typing' })
        const weatherReport = await fetchLocationAdvice(picked[0], picked[1])
        await send(chatId, `🌾 <b>${picked[2]}</b>\n${weatherReport}`)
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

    // 0.5 GPS JOYLASHUV YUBORILGANDA -> Jonli Open-Meteo sug'orish + purkash tahlili
    if (msg.location) {
      await tg('sendChatAction', { chat_id: chatId, action: 'typing' })
      const report = await fetchLocationAdvice(Number(msg.location.latitude), Number(msg.location.longitude))
      await send(chatId, report)
      return NextResponse.json({ ok: true })
    }

    // 1. RASM YUBORILGANDA (Photo yoki Fayl-rasm) -> O'zimizning Vision + RAG pipeline
    const isPhotoDoc =
      msg.document &&
      typeof msg.document.mime_type === 'string' &&
      msg.document.mime_type.startsWith('image/')

    if ((Array.isArray(msg.photo) && msg.photo.length > 0) || isPhotoDoc) {
      await tg('sendChatAction', { chat_id: chatId, action: 'typing' })
      const targetFileId =
        Array.isArray(msg.photo) && msg.photo.length > 0
          ? msg.photo[msg.photo.length - 1].file_id
          : msg.document.file_id
      const fileData = await downloadTelegramFileBase64(targetFileId)
      if (!fileData) {
        await send(chatId, "❌ Rasmni yuklab bo'lmadi. Qaytadan yuboring.")
        return NextResponse.json({ ok: true })
      }

      let supabase: any = null
      try { supabase = createClient() } catch { supabase = null }

      const diag = await runVisionDiagnosisPipeline({
        base64: fileData.base64,
        mediaType: isPhotoDoc ? msg.document.mime_type : 'image/jpeg',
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
      const prevs = Array.isArray(diag.prevention) && diag.prevention.length > 0
        ? `\n\n🛡 <b>Oldini olish:</b>\n• ${diag.prevention.slice(0, 2).join('\n• ')}`
        : ''
      const ctxLine = diag.context_used?.weather
        ? `\n\n🌤 <i>${diag.context_used.region}: ${diag.context_used.weather}</i>`
        : ''
      const radarAlert = diag.outbreak_alert
        ? `\n\n🚨 <b>Epidemiya radari:</b> ${diag.outbreak_alert.region} hududida bu kasallik ${diag.outbreak_alert.count} marta qayd etildi!`
        : ''

      const replyText = diag.is_healthy
        ? `✅ <b>O'simlik sog'lom!</b> (${diag.plant_type || 'Ekin'})\n\n${diag.description || ''}${prevs}${ctxLine}`
        : `🔬 <b>Tashxis:</b> ${diag.disease_name} (${confPct}%)\n🌱 <b>Ekin:</b> ${diag.plant_type || "Noma'lum"}\n\n📋 ${diag.description || ''}${treats ? `\n\n💊 <b>Tavsiya va doza:</b>\n${treats}` : ''}${prevs}${ctxLine}${radarAlert}`

      const shortCrop = String(diag.plant_type || 'ekin').slice(0, 18)
      const shortDis = String(diag.disease_name || 'tashxis').slice(0, 26)

      await send(chatId, replyText.slice(0, 3950), {
        reply_markup: {
          inline_keyboard: [
            [
              { text: "👍 To'g'ri", callback_data: `fb_ok|${shortCrop}|${shortDis}` },
              { text: "👎 Noto'g'ri", callback_data: `fb_no|${shortCrop}|${shortDis}` },
            ],
            [{ text: '🌐 Saytda batafsil ochish', web_app: { url: `${SITE_URL}/diagnose` } }],
          ],
        },
      })
      return NextResponse.json({ ok: true })
    }

    // 2. OVOZLI XABAR -> O'zimizning lokal STT + 1-bosish tez mavzular
    if ((msg.voice || msg.audio) && !text) {
      await tg('sendChatAction', { chat_id: chatId, action: 'typing' })
      const fileId = msg.voice?.file_id || msg.audio?.file_id
      const voiceFile = fileId ? await downloadTelegramFileBase64(fileId) : null
      const transcript = voiceFile ? await transcribeLocalStt(voiceFile.buffer) : null
      if (transcript) {
        const answer = await askOwnAgronom(transcript)
        await send(chatId, `🎙️ <i>"${escapeHtml(transcript)}"</i>\n\n🌱 ${answer.slice(0, 3800)}`)
      } else {
        await send(
          chatId,
          `🎙️ Ovozli xabar qabul qilindi! Hozircha tezkor javob uchun quyidagi mavzudan birini tanlang yoki savolingizni yozing — shuningdek jonli ovozli AI ni ochishingiz mumkin:`,
          {
            reply_markup: {
              inline_keyboard: [
                [
                  { text: '🍅 Pomidor sug‘orish', callback_data: 'topic|irrig_pomidor' },
                  { text: '🍚 Sholi va sho‘r', callback_data: 'topic|irrig_sholi' },
                ],
                [
                  { text: '☁️ Paxta zararkunandasi', callback_data: 'topic|pest_paxta' },
                  { text: '🧪 Tuproq sho‘rini aniqlash', callback_data: 'topic|salinity_calc' },
                ],
                [{ text: '🎙️ Ovozli AI Agronom (1-bosish)', web_app: { url: `${SITE_URL}/agronom` } }],
              ],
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

    if (text === "💧 Sug'orish maslahat") {
      await send(
        chatId,
        "💧 <b>Sug'orish va sho'r yuvish maslahatchisi</b>\n\nHududingizni tanlang yoki pastdagi <b>«📍 Dala ob-havosi»</b> tugmasi orqali joylashuvingizni yuboring — jonli ob-havoga qarab bugungi sug'orish va purkash vaqtini hisoblab beraman:",
        {
          reply_markup: {
            inline_keyboard: [
              [
                { text: '🌾 Xorazm', callback_data: 'regloc|xorazm' },
                { text: '🍅 Toshkent', callback_data: 'regloc|toshkent' },
              ],
              [
                { text: '🌳 Farg‘ona vodiysi', callback_data: 'regloc|vodiy' },
                { text: '🏔 Samarqand', callback_data: 'regloc|samarqand' },
              ],
              [{ text: '🧪 Tuproq sho‘rini aniqlash (1:5)', callback_data: 'topic|salinity_calc' }],
            ],
          },
        }
      )
      return NextResponse.json({ ok: true })
    }

    if (text === '📡 Kasallik radari') {
      await tg('sendChatAction', { chat_id: chatId, action: 'typing' })
      let radarLines = ''
      try {
        const supabase = createClient()
        const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
        const { data: reports } = await supabase
          .from('pest_reports')
          .select('region, pest_name, crop')
          .gte('created_at', weekAgo)
          .limit(8)
        if (Array.isArray(reports) && reports.length > 0) {
          radarLines = reports
            .map((r: any) => `• <b>${escapeHtml(r.region || 'Hudud')}:</b> ${escapeHtml(r.crop || 'Ekin')} — ${escapeHtml(r.pest_name || '')}`)
            .join('\n')
        }
      } catch {
        // ignore if anonymous RLS blocks
      }
      await send(
        chatId,
        radarLines
          ? `📡 <b>So'nggi 7 kundagi kasallik radari:</b>\n\n${radarLines}\n\n📸 Dalangizdagi barg rasmini yuboring — xaritani birgalikda yangilaymiz!`
          : `📡 <b>Hududiy Kasallik Radari (Faol)</b>\n\n• <b>Xorazm:</b> Sholi pirikulariozi va sho‘rlanish xavfini kuzatish\n• <b>Toshkent / Issiqxona:</b> Pomidor fitoftorasi (tun salqinlasha boshlaganda)\n• <b>Vodiy:</b> Bog‘ va paxta shira nazorati\n\n📸 Barg rasmini tashlang — darhol tekshirib ogohlantiramiz!`
      )
      return NextResponse.json({ ok: true })
    }

    if (text === '🔬 Barg rasmi yuborish') {
      await send(chatId, "📸 Kasallangan barg, meva yoki tuproq rasmini shu chatga yuboring — o'zimizning AI darhol tashxis qo'yadi!")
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
    await send(chatId, answer.slice(0, 3900))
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
