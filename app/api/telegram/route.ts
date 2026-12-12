import { NextRequest, NextResponse } from 'next/server'
import { GoogleAuth } from 'google-auth-library'
import { createClient } from '@/lib/supabase/server'
import { generateFallbackAgronomReply } from '@/lib/ai-fallback'

// ============================================================
// SMART AGRO AI — TELEGRAM BOT + DIALOGFLOW + SUPABASE MARKET
// ============================================================

const TOKEN = process.env.TELEGRAM_BOT_TOKEN || ''
const PROJECT_ID = process.env.DIALOGFLOW_PROJECT_ID || ''
const CLIENT_EMAIL = process.env.DIALOGFLOW_CLIENT_EMAIL || ''
const PRIVATE_KEY = (process.env.DIALOGFLOW_PRIVATE_KEY || '').replace(/\\n/g, '\n')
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
        [{ text: "🌱 Kasallik so'rash" }, { text: "💧 Sug'orish maslahat" }],
        [{ text: '💰 Mahsulot sotish' }, { text: '🛒 Mahsulot sotib olish' }],
        [{ text: '🌐 Saytga kirish' }, { text: '🆘 Yordam' }],
      ],
      resize_keyboard: true,
    },
  })
  return tg('sendMessage', {
    chat_id: chatId,
    text: "👇 Yoki ilovani to'g'ridan-to'g'ri oching:",
    reply_markup: {
      inline_keyboard: [[
        { text: '🌾 Smart Agro AI', web_app: { url: SITE_URL } },
      ]],
    },
  })
}

async function getDFToken(): Promise<string> {
  const auth = new GoogleAuth({
    credentials: { client_email: CLIENT_EMAIL, private_key: PRIVATE_KEY },
    scopes: ['https://www.googleapis.com/auth/cloud-platform'],
  })
  const client = await auth.getClient()
  const token = await client.getAccessToken()
  return token.token || ''
}

async function detectIntent(sessionId: string, text: string): Promise<{
  intent: string
  response: string
}> {
  if (!PROJECT_ID || !CLIENT_EMAIL || !PRIVATE_KEY) {
    return { intent: 'fallback', response: await generateFallbackAgronomReply(text) }
  }
  try {
    const token = await getDFToken()
    const dfSession = `projects/${PROJECT_ID}/agent/sessions/${sessionId}`
    const r = await fetch(
      `https://dialogflow.googleapis.com/v2/${dfSession}:detectIntent`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ queryInput: { text: { text, languageCode: 'uz' } } }),
      }
    )
    const data = await r.json()
    const result = data.queryResult
    const responseText = result?.fulfillmentText || (await generateFallbackAgronomReply(text))
    return {
      intent: result?.intent?.displayName || 'Default Fallback Intent',
      response: responseText,
    }
  } catch (err) {
    console.error('Dialogflow error:', err)
    return {
      intent: 'fallback',
      response: await generateFallbackAgronomReply(text),
    }
  }
}

async function notifyAdmin(text: string) {
  if (!ADMIN_ID) return
  await send(parseInt(ADMIN_ID, 10), `🔔 <b>Admin</b>\n\n${text}`)
}

async function handleBuyListing(chatId: number, firstName: string, rawParam: string) {
  const listingKey = rawParam.replace('buy_', '').trim()

  // 1. UUID bo'lsa Supabase'dan real e'lonni olamiz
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

        if (listing.seller_chat_id) {
          sessions.set(chatId, {
            mode: 'deal',
            listingId: listing.id,
            buyerId: chatId,
            buyerName: firstName,
            sellerId: listing.seller_chat_id,
            sellerName: listing.farmer_name || 'Sotuvchi',
            listingInfo: `${listing.product_name} (${listing.price} ${listing.unit})`,
            chatLog: [],
          })
          sessions.set(listing.seller_chat_id, {
            mode: 'deal',
            listingId: listing.id,
            buyerId: chatId,
            buyerName: firstName,
            sellerId: listing.seller_chat_id,
            sellerName: listing.farmer_name || 'Sotuvchi',
            listingInfo: `${listing.product_name} (${listing.price} ${listing.unit})`,
            chatLog: [],
          })
          await send(
            listing.seller_chat_id,
            `🛒 <b>Yangi xaridor ulandi!</b>\nXaridor: ${firstName}\nMahsulot: ${listing.product_name}\n/stop — chiqish`
          )
        }

        const contactLines = [
          listing.phone ? `📞 Tel: ${listing.phone}` : '',
          listing.telegram_username ? `✈️ Telegram: ${listing.telegram_username}` : '',
        ]
          .filter(Boolean)
          .join('\n')

        await send(
          chatId,
          `🤝 <b>Buyurtma yaratildi!</b>\n\n${summary}${contactLines ? `\n\n${contactLines}` : ''}\n\n${
            listing.seller_chat_id
              ? '💬 Sotuvchiga yozishingiz mumkin (/stop — chiqish).'
              : '✅ Sotuvchiga xabar yuborildi. Tez orada bog\'lanadi!'
          }`
        )
        await notifyAdmin(`🛒 Yangi buyurtma: ${firstName}(${chatId}) → ${listing.product_name} (${listing.id})`)
        return
      }
    } catch (err) {
      console.error('Supabase listing lookup failed:', err)
    }
  }

  // 2. Numeric Telegram sellerId bo'lsa in-memory session bilan ulaymiz
  const sellerId = parseInt(listingKey, 10)
  const sellerSess = !Number.isNaN(sellerId) ? sessions.get(sellerId) : undefined

  if (sellerSess) {
    sessions.set(chatId, {
      mode: 'deal',
      buyerId: chatId,
      buyerName: firstName,
      sellerId,
      sellerName: sellerSess.sellerName,
      listingInfo: sellerSess.listingInfo || 'Mahsulot',
      chatLog: [],
    })
    sessions.set(sellerId, { ...sellerSess, mode: 'deal', buyerId: chatId, buyerName: firstName })
    await send(sellerId, `🛒 <b>Yangi xaridor ulandi!</b>\nXaridor: ${firstName}\n/stop — chiqish`)
    await send(chatId, `🤝 <b>Anonim chat ochildi!</b>\n\n📦 ${sellerSess.listingInfo}\n\n💬 Xabaringizni yozing.\n/stop — chatdan chiqish`)
    await notifyAdmin(`🛒 Deal: ${firstName}(${chatId}) → Sotuvchi(${sellerId})`)
  } else {
    await send(chatId, "❌ E'lon topilmadi yoki muddati tugagan. Bozordan qayta tanlang.", {
      reply_markup: {
        inline_keyboard: [[{ text: '🌐 Bozorga kirish', web_app: { url: `${SITE_URL}/market` } }]],
      },
    })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const msg = body.message
    const cb = body.callback_query

    if (cb) {
      await tg('answerCallbackQuery', { callback_query_id: cb.id })
      const chatId = cb.from.id
      const data = cb.data || ''
      if (data.startsWith('buy_')) {
        await handleBuyListing(chatId, cb.from.first_name || 'Xaridor', data)
      }
      return NextResponse.json({ ok: true })
    }

    if (!msg) return NextResponse.json({ ok: true })

    const chatId: number = msg.chat.id
    const text: string = msg.text || ''
    const firstName: string = msg.from?.first_name || 'Foydalanuvchi'
    const session = sessions.get(chatId)

    // Ovozli xabar kelganda
    if (msg.voice && !text) {
      await send(
        chatId,
        `🎙️ Ovozli xabaringiz qabul qilindi! To'liq o'zbekcha ovozli suhbat uchun veb-ilovadagi <b>AI Agronom</b> bo'limidagi mikrofon tugmasidan foydalaning yoki savolingizni matn ko'rinishida yozing.`,
        {
          reply_markup: {
            inline_keyboard: [[{ text: '🎙️ Ovozli AI Agronom', web_app: { url: `${SITE_URL}/agronom` } }]],
          },
        }
      )
      return NextResponse.json({ ok: true })
    }

    if (text.startsWith('/start')) {
      const param = text.split(' ')[1]
      if (param?.startsWith('buy_')) {
        await handleBuyListing(chatId, firstName, param)
        return NextResponse.json({ ok: true })
      }

      sessions.set(chatId, { mode: 'ai', chatLog: [] })
      const df = await detectIntent(String(chatId), 'start')
      const welcomeText =
        df.response ||
        `🌾 <b>Smart Agro AI</b> ga xush kelibsiz, <b>${firstName}</b>!\n\nMen sizning AI agronomingizman. Savol bering!`

      await sendMainMenu(chatId, welcomeText)
      return NextResponse.json({ ok: true })
    }

    if (text === '/stop' || text.toLowerCase() === 'stop') {
      const sess = sessions.get(chatId)
      if (sess?.mode === 'deal') {
        const otherId = sess.buyerId === chatId ? sess.sellerId : sess.buyerId
        if (otherId) {
          await send(otherId, '❌ Suhbatdosh chatdan chiqdi.')
          sessions.delete(otherId)
        }
        await notifyAdmin(`⛔ Deal tugatildi. ${firstName}(${chatId})`)
      }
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
        reply_markup: {
          inline_keyboard: [[{ text: '🌾 Saytga kirish', web_app: { url: SITE_URL } }]],
        },
      })
      return NextResponse.json({ ok: true })
    }

    if (session?.mode === 'deal') {
      const otherId = session.buyerId === chatId ? session.sellerId : session.buyerId
      const role = session.buyerId === chatId ? '🛒 Xaridor' : '🌾 Sotuvchi'

      if (!otherId) {
        await send(chatId, '❌ Suhbatdosh topilmadi. /stop')
        return NextResponse.json({ ok: true })
      }

      const logEntry = `${role}: ${text}`
      const updatedLog = [...(session.chatLog || []), logEntry]
      sessions.set(chatId, { ...session, chatLog: updatedLog })
      await send(otherId, `${role}:\n<i>${text}</i>`)

      if (updatedLog.length % 5 === 0) {
        await notifyAdmin(`📋 Chat log (${session.sellerName} ↔ ${session.buyerName}):\n\n${updatedLog.slice(-5).join('\n')}`)
      }
      return NextResponse.json({ ok: true })
    }

    if (session?.mode === 'sell_wait') {
      sessions.set(chatId, { ...session, listingInfo: text })
      await tg('sendMessage', {
        chat_id: chatId,
        text: `✅ <b>E'lon qabul qilindi!</b>\n\n📦 ${text}\n\nXaridor topilganda xabar beraman!\n/stop — bekor qilish`,
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [[{ text: '🌐 Bozorga kirish', web_app: { url: `${SITE_URL}/market` } }]],
        },
      })
      await notifyAdmin(`📦 Yangi e'lon\n${firstName}(${chatId}): ${text}`)
      return NextResponse.json({ ok: true })
    }

    await tg('sendChatAction', { chat_id: chatId, action: 'typing' })
    const df = await detectIntent(String(chatId), text)

    switch (df.intent) {
      case 'mahsulot.sotish':
      case 'Mahsulot sotish':
        sessions.set(chatId, { mode: 'sell_wait', sellerId: chatId, sellerName: firstName, chatLog: [] })
        await send(
          chatId,
          `💰 <b>Mahsulot sotish</b>\n\nMahsulot haqida yozing:\n— Nomi\n— Narxi (so'm)\n— Miqdori\n— Viloyat\n\n<i>Misol: Pomidor BIO, 18000 so'm/kg, 500 kg, Toshkent</i>\n\n/stop — bekor qilish`
        )
        break

      case 'mahsulot.sotib_olish':
      case 'Mahsulot sotib olish':
        await tg('sendMessage', {
          chat_id: chatId,
          text: '🛒 <b>Bozorda mavjud mahsulotlar:</b>',
          parse_mode: 'HTML',
          reply_markup: {
            inline_keyboard: [[{ text: '🌐 Bozorga kirish', web_app: { url: `${SITE_URL}/market` } }]],
          },
        })
        break

      default:
        await send(chatId, df.response || "Savolingizni tushunmadim. Boshqacha yozing yoki /start bosing.")
    }

    if (!session || session.mode === 'ai') {
      sessions.set(chatId, { mode: 'ai', chatLog: [] })
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('Bot error:', err)
    return NextResponse.json({ ok: true })
  }
}

export async function GET() {
  return NextResponse.json({ bot: 'SmartAgroUzBot', engine: 'Dialogflow + Supabase + Fallback AI', status: 'active' })
}
