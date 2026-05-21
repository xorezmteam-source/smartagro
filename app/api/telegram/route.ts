import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// ============================================================
// SMART AGRO AI — TELEGRAM BOT
// Sotuvchi va xaridor o'rtasida vositachi bot
// Bot: @SmartAgroUzBot
// ============================================================

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN!
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!

// Bot API helper
async function sendTelegram(method: string, body: object) {
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return res.json()
}

async function sendMessage(chatId: number | string, text: string, extra?: object) {
  return sendTelegram('sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    ...extra,
  })
}

async function sendMessageWithKeyboard(chatId: number | string, text: string, buttons: object[][]) {
  return sendMessage(chatId, text, {
    reply_markup: { inline_keyboard: buttons },
  })
}

// ============================================================
// DIALOG FLOW STATES
// ============================================================
type BotState =
  | 'idle'
  | 'buyer_enter_quantity'
  | 'buyer_enter_name'
  | 'buyer_enter_phone'
  | 'buyer_confirm'
  | 'seller_confirm'
  | 'in_deal'

interface Session {
  state: BotState
  listing_id?: string
  product_name?: string
  product_emoji?: string
  product_price?: string
  product_unit?: string
  min_order?: number
  min_order_unit?: string
  seller_chat_id?: number
  seller_tg?: string
  buyer_chat_id?: number
  buyer_name?: string
  buyer_phone?: string
  quantity?: string
  deal_id?: string
}

// In-memory sessions (for production: use Redis or Supabase)
const sessions = new Map<string | number, Session>()

// ============================================================
// MESSAGE TEMPLATES
// ============================================================
const MSG = {
  start: (productName: string, emoji: string, price: string, unit: string, minOrder: number, minUnit: string, location: string) =>
    `🌾 <b>Smart Agro AI Bozor</b>

Siz <b>${emoji} ${productName}</b> sotib olishni xohlaysiz:

💰 Narx: <b>${price} ${unit}</b>
📦 Min buyurtma: <b>${minOrder} ${minUnit}</b>
📍 Sotuvchi: <b>${location}</b>

Qancha ${minUnit} sotib olmoqchisiz?`,

  buyerEnterName: (qty: string, unit: string) =>
    `✅ <b>${qty} ${unit}</b> tanlandi.

Ismingizni kiriting (sotuvchiga ko'rsatiladi):`,

  buyerEnterPhone: (name: string) =>
    `👋 <b>${name}</b>!

Telefon raqamingizni kiriting (+998XXXXXXXXX):`,

  buyerConfirm: (emoji: string, product: string, qty: string, unit: string, price: string, pUnit: string, name: string, phone: string) =>
    `📋 <b>Buyurtma ma'lumotlari:</b>

${emoji} ${product}
📦 Miqdor: <b>${qty} ${unit}</b>
💰 Narx: <b>${price} ${pUnit}</b>
👤 Ism: <b>${name}</b>
📞 Telefon: <b>${phone}</b>

Tasdiqlaysizmi?`,

  sellerNotify: (emoji: string, product: string, qty: string, unit: string, buyerName: string, buyerPhone: string) =>
    `🔔 <b>Yangi buyurtma!</b>

${emoji} <b>${product}</b>
📦 Miqdor: <b>${qty} ${unit}</b>
👤 Xaridor: <b>${buyerName}</b>
📞 Tel: <b>${buyerPhone}</b>

Buyurtmani qabul qilasizmi?`,

  buyerWaiting: () =>
    `⏳ Buyurtmangiz sotuvchiga yuborildi!

Sotuvchi qabul qilgach xabar beradi. 
Bot orqali muloqot qilishingiz mumkin.`,

  sellerAccepted: (buyerName: string) =>
    `✅ <b>${buyerName}</b> bilan bog'lanish o'rnatildi!

Endi to'g'ridan-to'g'ri bu bot orqali muloqot qilishingiz mumkin.
Xabaringizni yuboring 👇`,

  buyerAccepted: (sellerHello: string) =>
    `🎉 Sotuvchi buyurtmangizni qabul qildi!

Endi bu bot orqali sotuvchi bilan muloqot qilishingiz mumkin.

Sotuvchi xabari: <i>${sellerHello}</i>`,

  dealComplete: () =>
    `✅ <b>Deal yakunlandi!</b>

Smart Agro AI bozoridan foydalanganingiz uchun rahmat! 🌾

Yangi mahsulot qidirish uchun: @SmartAgroUzBot /start`,

  cancelDeal: () =>
    `❌ Buyurtma bekor qilindi.

Boshqa mahsulot qidirish uchun Smart Agro AI saytiga kiring:
🌐 smartagro-zeta.vercel.app`,
}

// ============================================================
// WEBHOOK HANDLER
// ============================================================
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const message = body.message || body.callback_query?.message
    const callbackQuery = body.callback_query
    const chatId = message?.chat?.id
    const text = message?.text || ''
    const userId = message?.from?.id || callbackQuery?.from?.id
    const userName = message?.from?.first_name || callbackQuery?.from?.first_name || 'Foydalanuvchi'

    if (!chatId && !callbackQuery) return NextResponse.json({ ok: true })

    const effectiveChatId = callbackQuery ? callbackQuery.from.id : chatId
    const session: Session = sessions.get(effectiveChatId) || { state: 'idle' }

    // ── /start command ──────────────────────────────────────
    if (text.startsWith('/start')) {
      const param = text.split(' ')[1] // e.g. "buy_listingId"

      if (param?.startsWith('buy_')) {
        const listingId = param.replace('buy_', '')

        // Fetch listing from Supabase
        const supabase = createClient()
        const { data: listing } = await supabase
          .from('marketplace_listings')
          .select('*')
          .eq('id', listingId)
          .single()

        if (!listing) {
          await sendMessage(effectiveChatId, '❌ Mahsulot topilmadi. Ehtimol o\'chirilgan.')
          return NextResponse.json({ ok: true })
        }

        // Save session
        sessions.set(effectiveChatId, {
          state: 'buyer_enter_quantity',
          listing_id: listingId,
          product_name: listing.product_name,
          product_emoji: listing.emoji,
          product_price: listing.price,
          product_unit: listing.unit,
          min_order: listing.min_order || 1,
          min_order_unit: listing.min_order_unit || 'kg',
          seller_tg: listing.telegram_username,
          seller_chat_id: listing.seller_chat_id,
          buyer_chat_id: effectiveChatId,
        })

        await sendMessage(
          effectiveChatId,
          MSG.start(
            listing.product_name,
            listing.emoji,
            listing.price,
            listing.unit,
            listing.min_order || 1,
            listing.min_order_unit || 'kg',
            listing.location || "Noma'lum"
          ),
          {
            reply_markup: {
              keyboard: [
                [{ text: `${listing.min_order || 1} ${listing.min_order_unit || 'kg'} (minimum)` }],
                [{ text: `${(listing.min_order || 1) * 2} ${listing.min_order_unit || 'kg'}` }],
                [{ text: `${(listing.min_order || 1) * 5} ${listing.min_order_unit || 'kg'}` }],
                [{ text: '✏️ O\'zim kiritaman' }],
              ],
              resize_keyboard: true,
              one_time_keyboard: true,
            }
          }
        )
        return NextResponse.json({ ok: true })
      }

      // Regular /start
      sessions.delete(effectiveChatId)
      await sendMessage(effectiveChatId, `🌾 <b>Smart Agro AI Bozor Boti</b>

Assalomu alaykum, <b>${userName}</b>!

Bu bot orqali siz:
• 🛒 Mahsulot sotib olishingiz
• 💬 Sotuvchi bilan muloqot qilishingiz
• ✅ Xavfsiz deal yakunlashingiz mumkin

Mahsulot sotib olish uchun saytga o'ting:
🌐 <a href="https://smartagro-zeta.vercel.app/market">smartagro-zeta.vercel.app/market</a>

Kerakli mahsulotdagi "Sotib olish" tugmasini bosing.`)
      return NextResponse.json({ ok: true })
    }

    // ── State machine ────────────────────────────────────────

    // BUYER: Enter quantity
    if (session.state === 'buyer_enter_quantity') {
      let qty = text
      if (text === '✏️ O\'zim kiritaman') {
        await sendMessage(effectiveChatId, `Miqdorni kiriting (masalan: 100):`)
        return NextResponse.json({ ok: true })
      }

      // Extract number from text like "50 kg (minimum)"
      const numMatch = text.match(/\d+/)
      if (!numMatch) {
        await sendMessage(effectiveChatId, '❗ Raqam kiriting (masalan: 100)')
        return NextResponse.json({ ok: true })
      }

      qty = numMatch[0]
      const qtyNum = parseInt(qty)

      if (session.min_order && qtyNum < session.min_order) {
        await sendMessage(effectiveChatId, `❗ Minimum buyurtma: <b>${session.min_order} ${session.min_order_unit}</b>. Ko'proq kiriting.`)
        return NextResponse.json({ ok: true })
      }

      sessions.set(effectiveChatId, { ...session, state: 'buyer_enter_name', quantity: qty })
      await sendMessage(effectiveChatId, MSG.buyerEnterName(qty, session.min_order_unit || 'kg'), {
        reply_markup: { remove_keyboard: true }
      })
      return NextResponse.json({ ok: true })
    }

    // BUYER: Enter name
    if (session.state === 'buyer_enter_name') {
      sessions.set(effectiveChatId, { ...session, state: 'buyer_enter_phone', buyer_name: text })
      await sendMessage(effectiveChatId, MSG.buyerEnterPhone(text))
      return NextResponse.json({ ok: true })
    }

    // BUYER: Enter phone
    if (session.state === 'buyer_enter_phone') {
      const phone = text.replace(/\s/g, '')
      if (!/^\+?998\d{9}$/.test(phone)) {
        await sendMessage(effectiveChatId, '❗ Noto\'g\'ri raqam. Format: +998901234567')
        return NextResponse.json({ ok: true })
      }

      sessions.set(effectiveChatId, { ...session, state: 'buyer_confirm', buyer_phone: phone })
      await sendMessageWithKeyboard(
        effectiveChatId,
        MSG.buyerConfirm(
          session.product_emoji || '🌾',
          session.product_name || '',
          session.quantity || '',
          session.min_order_unit || 'kg',
          session.product_price || '',
          session.product_unit || '',
          session.buyer_name || '',
          phone
        ),
        [
          [{ text: '✅ Tasdiqlash', callback_data: 'buyer_confirm_yes' }],
          [{ text: '❌ Bekor qilish', callback_data: 'buyer_cancel' }],
        ]
      )
      return NextResponse.json({ ok: true })
    }

    // ── Callback queries ──────────────────────────────────────
    if (callbackQuery) {
      const cbChatId = callbackQuery.from.id
      const cbData = callbackQuery.data
      const cbSession: Session = sessions.get(cbChatId) || { state: 'idle' }

      // Answer callback
      await sendTelegram('answerCallbackQuery', { callback_query_id: callbackQuery.id })

      // BUYER confirmed
      if (cbData === 'buyer_confirm_yes' && cbSession.state === 'buyer_confirm') {
        await sendMessage(cbChatId, MSG.buyerWaiting())

        // Save order to Supabase
        const supabase = createClient()
        const { data: order } = await supabase.from('marketplace_orders').insert({
          listing_id: cbSession.listing_id,
          buyer_chat_id: cbChatId,
          buyer_name: cbSession.buyer_name,
          buyer_phone: cbSession.buyer_phone,
          quantity: cbSession.quantity,
          quantity_unit: cbSession.min_order_unit,
          status: 'pending',
        }).select().single()

        sessions.set(cbChatId, { ...cbSession, state: 'in_deal', deal_id: order?.id })

        // Notify seller
        if (cbSession.seller_chat_id) {
          await sendMessageWithKeyboard(
            cbSession.seller_chat_id,
            MSG.sellerNotify(
              cbSession.product_emoji || '🌾',
              cbSession.product_name || '',
              cbSession.quantity || '',
              cbSession.min_order_unit || 'kg',
              cbSession.buyer_name || '',
              cbSession.buyer_phone || ''
            ),
            [
              [{ text: '✅ Qabul qilish', callback_data: `seller_accept_${cbChatId}` }],
              [{ text: '❌ Rad etish', callback_data: `seller_reject_${cbChatId}` }],
            ]
          )

          // Set seller session
          const sellerSession: Session = {
            ...cbSession,
            state: 'seller_confirm',
            buyer_chat_id: cbChatId,
          }
          sessions.set(cbSession.seller_chat_id, sellerSession)
        } else if (cbSession.seller_tg) {
          // Seller not registered in bot yet
          await sendMessage(cbChatId,
            `📨 Buyurtmangiz qabul qilindi!\n\n` +
            `Sotuvchi bilan to'g'ridan-to'g'ri bog'laning:\n` +
            `Telegram: <b>${cbSession.seller_tg}</b>\n\n` +
            `Yoki sotuvchi saytda bot bilan ro'yxatdan o'tguncha kuting.`
          )
        }
        return NextResponse.json({ ok: true })
      }

      // BUYER cancelled
      if (cbData === 'buyer_cancel') {
        sessions.delete(cbChatId)
        await sendMessage(cbChatId, MSG.cancelDeal())
        return NextResponse.json({ ok: true })
      }

      // SELLER accepted
      if (cbData?.startsWith('seller_accept_')) {
        const buyerChatId = parseInt(cbData.replace('seller_accept_', ''))
        const sellerSess = sessions.get(cbChatId) || { state: 'idle' }

        await sendMessage(cbChatId, MSG.sellerAccepted(sellerSess.buyer_name || 'Xaridor'))

        const buyerSess = sessions.get(buyerChatId) || { state: 'idle' }
        await sendMessage(buyerChatId, MSG.buyerAccepted('Assalomu alaykum! Buyurtmangizni qabul qildim, muloqot uchun tayyorman.'))

        // Link sessions
        sessions.set(cbChatId, { ...sellerSess, state: 'in_deal', buyer_chat_id: buyerChatId })
        sessions.set(buyerChatId, { ...buyerSess, state: 'in_deal', seller_chat_id: cbChatId })

        return NextResponse.json({ ok: true })
      }

      // SELLER rejected
      if (cbData?.startsWith('seller_reject_')) {
        const buyerChatId = parseInt(cbData.replace('seller_reject_', ''))
        sessions.delete(cbChatId)
        sessions.delete(buyerChatId)

        await sendMessage(cbChatId, '❌ Buyurtma rad etildi.')
        await sendMessage(buyerChatId,
          '😔 Afsuski, sotuvchi hozir mavjud emas.\n\n' +
          'Boshqa mahsulot qidirish uchun:\n🌐 smartagro-zeta.vercel.app/market'
        )
        return NextResponse.json({ ok: true })
      }

      // Deal complete
      if (cbData === 'deal_complete') {
        const sess = sessions.get(cbChatId)
        if (sess?.buyer_chat_id) await sendMessage(sess.buyer_chat_id, MSG.dealComplete())
        if (sess?.seller_chat_id) await sendMessage(sess.seller_chat_id, MSG.dealComplete())
        sessions.delete(cbChatId)
        return NextResponse.json({ ok: true })
      }
    }

    // ── In-deal: relay messages between buyer and seller ─────
    if (session.state === 'in_deal') {
      const targetChatId = session.seller_chat_id || session.buyer_chat_id

      if (targetChatId && text && !text.startsWith('/')) {
        const senderLabel = session.buyer_chat_id === effectiveChatId ? '🛒 Xaridor' : '🌾 Sotuvchi'

        await sendMessageWithKeyboard(
          targetChatId,
          `${senderLabel}:\n<i>${text}</i>`,
          [[{ text: '✅ Deal yakunlandi', callback_data: 'deal_complete' }]]
        )
      }
      return NextResponse.json({ ok: true })
    }

    // Default
    await sendMessage(effectiveChatId,
      '🌾 <b>Smart Agro AI</b>\n\nMahsulot sotib olish uchun:\n🌐 smartagro-zeta.vercel.app/market\n\n"Sotib olish" tugmasini bosing.'
    )

  } catch (err) {
    console.error('Telegram webhook error:', err)
  }

  return NextResponse.json({ ok: true })
}

// GET — webhook sozlash uchun
export async function GET() {
  return NextResponse.json({
    bot: 'SmartAgroUzBot',
    status: 'active',
    webhook: '/api/telegram',
  })
}
