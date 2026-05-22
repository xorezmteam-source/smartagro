import { NextRequest, NextResponse } from 'next/server'
import { GoogleAuth } from 'google-auth-library'

// ============================================================
// SMART AGRO AI — TELEGRAM BOT + DIALOGFLOW
// ============================================================

const TOKEN = process.env.TELEGRAM_BOT_TOKEN!
const PROJECT_ID = process.env.DIALOGFLOW_PROJECT_ID!
const CLIENT_EMAIL = process.env.DIALOGFLOW_CLIENT_EMAIL!
const PRIVATE_KEY = (process.env.DIALOGFLOW_PRIVATE_KEY || '').replace(/\\n/g, '\n')
const ADMIN_ID = process.env.TELEGRAM_ADMIN_ID
const SITE_URL = 'https://smartagro-zeta.vercel.app'
const SUPPORT = '@jawauz'

// In-memory sessions
interface Session {
  mode: 'ai' | 'sell_wait' | 'deal'
  sellerId?: number
  sellerName?: string
  buyerId?: number
  buyerName?: string
  listingInfo?: string
  chatLog?: string[]
}
const sessions = new Map<number, Session>()

// ── Telegram helpers ─────────────────────────────────────────
async function tg(method: string, body: object) {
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

async function sendMenu(chatId: number, text: string) {
  return send(chatId, text, {
    reply_markup: {
      keyboard: [
        [{ text: '🌱 Kasallik so\'rash' }, { text: '💧 Sug\'orish maslahat' }],
        [{ text: '💰 Mahsulot sotish' }, { text: '🛒 Mahsulot sotib olish' }],
        [{ text: '🌐 Saytga kirish' }, { text: '🆘 Yordam' }],
      ],
      resize_keyboard: true,
    },
    reply_markup2: {
      inline_keyboard: [[
        { text: '🌾 Smart Agro AI saytiga kirish', web_app: { url: SITE_URL } }
      ]]
    }
  })
}

// ── Dialogflow: token olish ───────────────────────────────────
async function getDFToken(): Promise<string> {
  const auth = new GoogleAuth({
    credentials: {
      client_email: CLIENT_EMAIL,
      private_key: PRIVATE_KEY,
    },
    scopes: ['https://www.googleapis.com/auth/cloud-platform'],
  })
  const client = await auth.getClient()
  const token = await client.getAccessToken()
  return token.token || ''
}

// ── Dialogflow: detect intent ─────────────────────────────────
async function detectIntent(sessionId: string, text: string): Promise<{
  intent: string
  response: string
  parameters: Record<string, any>
}> {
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
        body: JSON.stringify({
          queryInput: {
            text: { text, languageCode: 'uz' },
          },
        }),
      }
    )

    const data = await r.json()
    const result = data.queryResult

    return {
      intent: result?.intent?.displayName || 'Default Fallback Intent',
      response: result?.fulfillmentText || '',
      parameters: result?.parameters?.fields || {},
    }
  } catch (err) {
    console.error('Dialogflow error:', err)
    return {
      intent: 'error',
      response: "Xatolik yuz berdi. Qaytadan urinib ko'ring.",
      parameters: {},
    }
  }
}

// ── Admin notification ────────────────────────────────────────
async function notifyAdmin(text: string) {
  if (!ADMIN_ID) return
  await send(parseInt(ADMIN_ID), `🔔 <b>Admin</b>\n\n${text}`)
}

// ── MAIN WEBHOOK ─────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const msg = body.message
    const cb = body.callback_query

    // Callback query
    if (cb) {
      await tg('answerCallbackQuery', { callback_query_id: cb.id })
      const chatId = cb.from.id
      const data = cb.data

      // Xaridor sotuvchiga ulanmoqchi
      if (data?.startsWith('buy_')) {
        const sellerId = parseInt(data.replace('buy_', ''))
        const sellerSess = sessions.get(sellerId)

        if (!sellerSess?.listingInfo) {
          await send(chatId, '❌ Sotuvchi mavjud emas.')
          return NextResponse.json({ ok: true })
        }

        sessions.set(chatId, {
          mode: 'deal',
          buyerId: chatId,
          buyerName: cb.from.first_name,
          sellerId,
          sellerName: sellerSess.sellerName,
          listingInfo: sellerSess.listingInfo,
          chatLog: [],
        })
        sessions.set(sellerId, {
          ...sellerSess,
          mode: 'deal',
          buyerId: chatId,
          buyerName: cb.from.first_name,
        })

        await send(chatId,
          `🤝 <b>Sotuvchi bilan anonim chat ochildi!</b>\n\n📦 ${sellerSess.listingInfo}\n\n💬 Xabaringizni yozing.\n/stop — chatdan chiqish`
        )
        await send(sellerId,
          `🛒 <b>Yangi xaridor ulandi!</b>\n\nXaridor bilan anonim chat boshlandi.\n/stop — chiqish`
        )
        await notifyAdmin(
          `🤝 Yangi deal\nSotuvchi: ${sellerSess.sellerName}(${sellerId})\nXaridor: ${cb.from.first_name}(${chatId})\nMahsulot: ${sellerSess.listingInfo}`
        )
      }
      return NextResponse.json({ ok: true })
    }

    if (!msg) return NextResponse.json({ ok: true })

    const chatId: number = msg.chat.id
    const text: string = msg.text || ''
    const firstName: string = msg.from?.first_name || 'Foydalanuvchi'
    const session = sessions.get(chatId)

    // ── /start ──────────────────────────────────────────────
    if (text.startsWith('/start')) {
      const param = text.split(' ')[1]

      // /start buy_[sellerId] — saytdan kelgan
      if (param?.startsWith('buy_')) {
        const sellerId = parseInt(param.replace('buy_', ''))
        const sellerSess = sessions.get(sellerId)

        sessions.set(chatId, {
          mode: 'deal',
          buyerId: chatId,
          buyerName: firstName,
          sellerId,
          sellerName: sellerSess?.sellerName,
          listingInfo: sellerSess?.listingInfo || 'Mahsulot',
          chatLog: [],
        })
        if (sellerSess) {
          sessions.set(sellerId, { ...sellerSess, mode: 'deal', buyerId: chatId, buyerName: firstName })
          await send(sellerId, `🛒 <b>Yangi xaridor ulandi!</b>\nXaridor: ${firstName}\n/stop — chiqish`)
        }

        await send(chatId,
          `🤝 <b>Anonim chat ochildi!</b>\n\n📦 ${sellerSess?.listingInfo || 'Mahsulot'}\n\n💬 Xabaringizni yozing.\n/stop — chatdan chiqish`
        )
        await notifyAdmin(`🛒 Deal: ${firstName}(${chatId}) → Sotuvchi(${sellerId})`)
        return NextResponse.json({ ok: true })
      }

      // Oddiy /start — Dialogflow orqali
      sessions.set(chatId, { mode: 'ai', chatLog: [] })
      const df = await detectIntent(String(chatId), 'start')

      const welcomeText = df.response ||
        `🌾 <b>Smart Agro AI</b> ga xush kelibsiz, <b>${firstName}</b>!\n\nMen sizning AI agronomingizman. Savol bering!`

      await send(chatId, welcomeText, {
        reply_markup: {
          keyboard: [
            [{ text: '🌱 Kasallik so\'rash' }, { text: '💧 Sug\'orish maslahat' }],
            [{ text: '💰 Mahsulot sotish' }, { text: '🛒 Mahsulot sotib olish' }],
            [{ text: '🌐 Saytga kirish' }, { text: '🆘 Yordam' }],
          ],
          resize_keyboard: true,
        }
      })
      await tg('sendMessage', {
        chat_id: chatId,
        text: '👇 Yoki saytga to\'g\'ridan-to\'g\'ri kiring:',
        reply_markup: {
          inline_keyboard: [[
            { text: '🌾 Smart Agro AI saytiga kirish', web_app: { url: SITE_URL } }
          ]]
        }
      })
      return NextResponse.json({ ok: true })
    }

    // ── /stop ────────────────────────────────────────────────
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
      await send(chatId,
        '⛔ To\'xtatildi.\n\n/start — qayta boshlash'
      )
      return NextResponse.json({ ok: true })
    }

    // ── Quick menu buttons ────────────────────────────────────
    if (text === '🆘 Yordam' || text === '/support') {
      await send(chatId, `🆘 <b>Qo'llab-quvvatlash</b>\n\nSavol yoki muammolar uchun:\n👤 ${SUPPORT}`)
      return NextResponse.json({ ok: true })
    }

    if (text === '🌐 Saytga kirish') {
      await tg('sendMessage', {
        chat_id: chatId,
        text: '🌐 Smart Agro AI saytiga kiring:',
        reply_markup: {
          inline_keyboard: [[
            { text: '🌾 Saytga kirish', web_app: { url: SITE_URL } }
          ]]
        }
      })
      return NextResponse.json({ ok: true })
    }

    // ── DEAL MODE: anonim relay ───────────────────────────────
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
        await notifyAdmin(
          `📋 Chat log (${session.sellerName} ↔ ${session.buyerName}):\n\n${updatedLog.slice(-5).join('\n')}`
        )
      }
      return NextResponse.json({ ok: true })
    }

    // ── SELL WAIT MODE ────────────────────────────────────────
    if (session?.mode === 'sell_wait') {
      sessions.set(chatId, { ...session, listingInfo: text })

      await tg('sendMessage', {
        chat_id: chatId,
        text: `✅ <b>E'lon qabul qilindi!</b>\n\n📦 ${text}\n\nXaridor topilganda xabar beraman!\n/stop — bekor qilish`,
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [[
            { text: '🌐 Bozorga kirish', web_app: { url: `${SITE_URL}/market` } }
          ]]
        }
      })
      await notifyAdmin(`📦 Yangi e'lon\n${firstName}(${chatId}): ${text}`)
      return NextResponse.json({ ok: true })
    }

    // ── DIALOGFLOW: barcha boshqa xabarlar ───────────────────
    await tg('sendChatAction', { chat_id: chatId, action: 'typing' })

    const df = await detectIntent(String(chatId), text)

    // Intent'ga qarab maxsus ishlov
    switch (df.intent) {
      case 'mahsulot.sotish':
      case 'Mahsulot sotish':
        sessions.set(chatId, { mode: 'sell_wait', sellerId: chatId, sellerName: firstName, chatLog: [] })
        await send(chatId,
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
            inline_keyboard: [[
              { text: '🌐 Bozorga kirish', web_app: { url: `${SITE_URL}/market` } }
            ]]
          }
        })
        break

      default:
        // Dialogflow javobini yuborish (AI Agronom yoki boshqa intent)
        if (df.response) {
          await send(chatId, df.response)
        } else {
          await send(chatId, "Savolingizni tushunmadim. Boshqacha yozing yoki /start bosing.")
        }
    }

    // Session AI rejimida saqlash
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
  return NextResponse.json({ bot: 'SmartAgroUzBot', engine: 'Dialogflow', status: 'active' })
}
