import { NextRequest, NextResponse } from 'next/server'

// ============================================================
// SMART AGRO AI — TELEGRAM BOT
// Full dialog flow: AI agronom + anonymous marketplace chat
// ============================================================

const TOKEN = process.env.TELEGRAM_BOT_TOKEN!
const ADMIN_CHAT_ID = process.env.TELEGRAM_ADMIN_ID || '' // admin chat ID
const CLAUDE_KEY = process.env.ANTHROPIC_API_KEY!
const SITE_URL = 'https://smartagro-zeta.vercel.app'
const SUPPORT = '@jawauz'

// In-memory sessions (production uchun Supabase/Redis ishlatish kerak)
interface Session {
  mode: 'ai' | 'sell_wait' | 'buy_wait' | 'deal'
  sellerId?: number
  sellerName?: string
  buyerId?: number
  buyerName?: string
  listingInfo?: string
  chatLog?: string[]
}
const sessions = new Map<number, Session>()

// ── Telegram API helpers ──────────────────────────────────────
async function api(method: string, body: object) {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return r.json()
}

async function send(chatId: number, text: string, extra: object = {}) {
  return api('sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', ...extra })
}

async function sendWithButtons(chatId: number, text: string, buttons: any[][]) {
  return send(chatId, text, { reply_markup: { inline_keyboard: buttons } })
}

// Web app button (saytga kirish)
const WEB_APP_BTN = {
  reply_markup: {
    inline_keyboard: [[
      { text: '🌾 Smart Agro AI saytiga kirish', web_app: { url: SITE_URL } }
    ]]
  }
}

// ── Claude AI helper ──────────────────────────────────────────
async function askClaude(messages: { role: string; content: string }[]): Promise<string> {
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
        max_tokens: 600,
        system: `Siz Smart Agro AI — O'zbekiston fermerlari uchun AI agronomsiz. Telegram orqali suhbatlashmoqdasiz.

QOIDALAR:
- Faqat oddiy matn. ## | --- * belgisiz
- 2-4 ta qisqa jumla
- O'zbek tilida (lotin)
- Mahalliy dorilar: Aktara, Confidor, Ridomil Gold, Karate Zeon
- Aniq doza va ko'rsatma bering`,
        messages,
      }),
    })
    const data = await r.json()
    return data.content?.[0]?.text || "Xatolik yuz berdi. Qaytadan urinib ko'ring."
  } catch {
    return "AI bilan bog'lanishda xatolik. Biroz kuting."
  }
}

// ── Admin notification ────────────────────────────────────────
async function notifyAdmin(text: string) {
  if (!ADMIN_CHAT_ID) return
  await send(parseInt(ADMIN_CHAT_ID), `🔔 <b>Admin bildirishnoma</b>\n\n${text}`)
}

// ── MAIN HANDLER ─────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const msg = body.message
    const cb = body.callback_query

    // Callback query
    if (cb) {
      await api('answerCallbackQuery', { callback_query_id: cb.id })
      const chatId = cb.from.id
      const data = cb.data

      if (data === 'start_ai') {
        sessions.set(chatId, { mode: 'ai', chatLog: [] })
        await send(chatId,
          `🌱 <b>AI Agronom boshlanди!</b>\n\nSavolingizni yozing — kasallik, sug'orish, o'g'it haqida so'rang.\n\n/stop — to'xtatish uchun`
        )
      } else if (data === 'sell_listing') {
        sessions.set(chatId, { mode: 'sell_wait', sellerId: chatId, sellerName: cb.from.first_name })
        await send(chatId,
          `💰 <b>Mahsulot sotish</b>\n\nMahsulot haqida ma'lumot yozing:\n— Nomi\n— Narxi\n— Miqdori\n— Viloyat\n\nMisol: <i>Pomidor, 18000 so'm/kg, 500 kg, Toshkent</i>`
        )
      } else if (data?.startsWith('buy_')) {
        const sellerId = parseInt(data.replace('buy_', ''))
        const sellerSess = sessions.get(sellerId)
        if (!sellerSess) {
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
        sessions.set(sellerId, { ...sellerSess, mode: 'deal', buyerId: chatId, buyerName: cb.from.first_name })

        const info = sellerSess.listingInfo || ''
        await send(chatId,
          `🤝 <b>Sotuvchi bilan anonim chat ochildi!</b>\n\n📦 ${info}\n\n💬 Xabaringizni yozing. Sotuvchi javob beradi.\n/stop — chatdan chiqish`
        )
        await send(sellerId,
          `🛒 <b>Yangi xaridor ulandi!</b>\n\n💬 Xaridor bilan anonim chat ochildi.\nXabaringizni yozing.\n/stop — chatdan chiqish`
        )
        await notifyAdmin(
          `🤝 Yangi deal boshlandi\nSotuvchi: ${sellerSess.sellerName} (${sellerId})\nXaridor: ${cb.from.first_name} (${chatId})\nMahsulot: ${info}`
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
    if (text === '/start' || text.startsWith('/start ')) {
      const param = text.split(' ')[1]

      // /start buy_[sellerId]
      if (param?.startsWith('buy_')) {
        const sellerId = parseInt(param.replace('buy_', ''))
        const sellerSess = sessions.get(sellerId)
        const info = sellerSess?.listingInfo || 'Mahsulot'

        sessions.set(chatId, {
          mode: 'deal',
          buyerId: chatId,
          buyerName: firstName,
          sellerId,
          sellerName: sellerSess?.sellerName,
          listingInfo: info,
          chatLog: [],
        })
        if (sellerSess) {
          sessions.set(sellerId, { ...sellerSess, mode: 'deal', buyerId: chatId, buyerName: firstName })
        }

        await send(chatId,
          `🤝 <b>Sotuvchi bilan anonim chat ochildi!</b>\n\n📦 ${info}\n\n💬 Xabaringizni yozing.\n/stop — chatdan chiqish`
        )
        if (sellerSess) {
          await send(sellerId,
            `🛒 <b>Yangi xaridor ulandi!</b>\n\nXaridor bilan anonim chat boshlandi.\n/stop — chiqish`
          )
        }
        await notifyAdmin(`🛒 Yangi deal: Xaridor ${firstName}(${chatId}) Sotuvchi(${sellerId}): ${info}`)
        return NextResponse.json({ ok: true })
      }

      // Oddiy /start
      sessions.set(chatId, { mode: 'ai', chatLog: [] })

      await send(chatId,
        `🌾 <b>Smart Agro AI</b> ga xush kelibsiz, <b>${firstName}</b>!\n\nMen sizning AI agronomingizman. Savol bering!`,
        {
          reply_markup: {
            keyboard: [
              [{ text: '🌱 Kasallik so\'rash' }, { text: '💧 Sug\'orish' }],
              [{ text: '💰 /sotish' }, { text: '🛒 /sotib_olish' }],
              [{ text: '🌐 Saytga kirish' }, { text: '🆘 /support' }],
            ],
            resize_keyboard: true,
            one_time_keyboard: false,
          },
          ...WEB_APP_BTN,
        }
      )
      return NextResponse.json({ ok: true })
    }

    // ── /stop ────────────────────────────────────────────────
    if (text === '/stop' || text.toLowerCase() === 'stop') {
      const sess = sessions.get(chatId)

      if (sess?.mode === 'deal') {
        const otherId = sess.buyerId === chatId ? sess.sellerId : sess.buyerId
        if (otherId) {
          await send(otherId, '❌ Suhbatdosh chatdan chiqdi. Deal yakunlandi.')
          sessions.delete(otherId)
        }
        await notifyAdmin(`⛔ Deal tugatildi. User: ${firstName}(${chatId})`)
      }

      sessions.delete(chatId)
      await send(chatId,
        '⛔ Suhbat to\'xtatildi.\n\n/start — qayta boshlash\n/sotish — mahsulot sotish\n/sotib_olish — mahsulot qidirish'
      )
      return NextResponse.json({ ok: true })
    }

    // ── /sotish ──────────────────────────────────────────────
    if (text === '/sotish' || text === '💰 /sotish') {
      sessions.set(chatId, { mode: 'sell_wait', sellerId: chatId, sellerName: firstName, chatLog: [] })
      await send(chatId,
        `💰 <b>Mahsulot sotish</b>\n\nMahsulot haqida yozing:\n— Nomi va turi\n— Narxi (so'm)\n— Miqdori (kg/tonna)\n— Viloyat\n\n<i>Misol: Pomidor BIO, 18000 so'm/kg, 500 kg, Toshkent</i>\n\n/stop — bekor qilish`
      )
      return NextResponse.json({ ok: true })
    }

    // ── /sotib_olish ─────────────────────────────────────────
    if (text === '/sotib_olish' || text === '🛒 /sotib_olish') {
      await send(chatId,
        `🛒 <b>Mahsulot qidirish</b>\n\nBozorda mavjud mahsulotlarni ko'rish uchun saytga kiring:`,
        WEB_APP_BTN
      )
      return NextResponse.json({ ok: true })
    }

    // ── /support ─────────────────────────────────────────────
    if (text === '/support' || text === '🆘 /support') {
      await send(chatId,
        `🆘 <b>Qo'llab-quvvatlash</b>\n\nSavol yoki muammolaringiz uchun:\n👤 ${SUPPORT}\n\n⏰ Ish vaqti: 9:00 — 22:00`
      )
      return NextResponse.json({ ok: true })
    }

    // ── Saytga kirish ─────────────────────────────────────────
    if (text === '🌐 Saytga kirish') {
      await send(chatId, '🌐 Smart Agro AI saytiga kirish:', WEB_APP_BTN)
      return NextResponse.json({ ok: true })
    }

    // ── Quick buttons ─────────────────────────────────────────
    if (text === '🌱 Kasallik so\'rash') {
      sessions.set(chatId, { mode: 'ai', chatLog: [] })
      await send(chatId, 'Qaysi ekinning qaysi kasalligi haqida so\'ramoqchisiz? Masalan: "Pomidor barglari sariqaribdi"')
      return NextResponse.json({ ok: true })
    }
    if (text === '💧 Sug\'orish') {
      sessions.set(chatId, { mode: 'ai', chatLog: [] })
      await send(chatId, 'Qaysi ekin uchun sug\'orish maslahat kerak? Viloyatingizni ham ayting.')
      return NextResponse.json({ ok: true })
    }

    // ── SELL WAIT mode: sotuvchi mahsulot ma'lumotini yozdi ──
    if (session?.mode === 'sell_wait') {
      const listing = text.trim()
      sessions.set(chatId, {
        ...session,
        mode: 'sell_wait',
        listingInfo: listing,
      })

      // Saytga e'lon linkini ham berish
      const buyUrl = `${SITE_URL}/market`
      await sendWithButtons(chatId,
        `✅ <b>E'lon qabul qilindi!</b>\n\n📦 ${listing}\n\n🔗 Xaridorlar saytdan ham ko'rishi mumkin.\nXaridor ulanganda sizga xabar beraman!\n\n/stop — e'lonni olib tashlash`,
        [[{ text: '🌐 Bozor sahifasini ko\'rish', url: buyUrl }]]
      )

      // Admin'ga bildir
      await notifyAdmin(`📦 Yangi e'lon:\nSotuvchi: ${firstName} (${chatId})\nMahsulot: ${listing}`)

      // E'lonni channel'da ham ulashish (agar CHANNEL_ID bo'lsa)
      const channelId = process.env.TELEGRAM_CHANNEL_ID
      if (channelId) {
        await sendWithButtons(parseInt(channelId),
          `🌾 <b>Yangi e'lon!</b>\n\n📦 ${listing}\n\nXaridor bo'lish uchun:`,
          [[{ text: '🛒 Sotib olish', url: `https://t.me/${process.env.BOT_USERNAME || 'SmartAgroUzBot'}?start=buy_${chatId}` }]]
        )
      }
      return NextResponse.json({ ok: true })
    }

    // ── DEAL mode: relay messages ─────────────────────────────
    if (session?.mode === 'deal') {
      const otherId = session.buyerId === chatId ? session.sellerId : session.buyerId
      const role = session.buyerId === chatId ? '🛒 Xaridor' : '🌾 Sotuvchi'

      if (!otherId) {
        await send(chatId, '❌ Suhbatdosh topilmadi. /stop')
        return NextResponse.json({ ok: true })
      }

      // Log saqlash (admin ko'rishi uchun)
      const logEntry = `${role}: ${text}`
      const updatedLog = [...(session.chatLog || []), logEntry]
      sessions.set(chatId, { ...session, chatLog: updatedLog })

      // Boshqa tomonga uzatish
      await send(otherId, `${role}:\n<i>${text}</i>`)

      // Admin'ga log (har 5 xabarda bir marta)
      if (updatedLog.length % 5 === 0 && ADMIN_CHAT_ID) {
        const logText = updatedLog.slice(-5).join('\n')
        await notifyAdmin(
          `📋 Chat log (${session.sellerName} ↔ ${session.buyerName}):\n\n${logText}`
        )
      }
      return NextResponse.json({ ok: true })
    }

    // ── AI AGRONOM mode (default) ─────────────────────────────
    // Har qanday matn → Claude'ga yuborish
    const currentSession = session || { mode: 'ai' as const, chatLog: [] }
    const history = (currentSession.chatLog || []).slice(-10).map((m, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: m,
    }))

    // Typing indicator
    await api('sendChatAction', { chat_id: chatId, action: 'typing' })

    const messages = [...history, { role: 'user', content: text }]
    const reply = await askClaude(messages)

    // Session yangilash
    const newLog = [...(currentSession.chatLog || []), text, reply]
    sessions.set(chatId, { mode: 'ai', chatLog: newLog })

    await send(chatId, reply, {
      reply_markup: {
        keyboard: [
          [{ text: '🌱 Kasallik so\'rash' }, { text: '💧 Sug\'orish' }],
          [{ text: '💰 /sotish' }, { text: '🛒 /sotib_olish' }],
          [{ text: '🌐 Saytga kirish' }, { text: '🆘 /support' }],
        ],
        resize_keyboard: true,
      }
    })

    return NextResponse.json({ ok: true })

  } catch (err) {
    console.error('Telegram bot error:', err)
    return NextResponse.json({ ok: true })
  }
}

export async function GET() {
  return NextResponse.json({ bot: 'SmartAgroUzBot', status: 'active' })
}
