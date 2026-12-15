import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { checkRateLimit } from '@/lib/rate-limit'

export const runtime = 'nodejs'

const PLANS: Record<string, { title: string; amountUzs: number }> = {
  pro_monthly: { title: 'Fermerchi Pro (1 oylik cheksiz AI + Prognoz)', amountUzs: 29000 },
  drone_spray: { title: 'Dron Uber purkash xizmati (avto zakaz)', amountUzs: 120000 },
}

export async function POST(req: NextRequest) {
  try {
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401 })
    }

    const rl = await checkRateLimit(user.id, 'payments')
    if (!rl.allowed) {
      return NextResponse.json({ error: "To'lov so'rovlari limiti oshdi. Birozdan so'ng urining." }, { status: 429 })
    }

    const body = await req.json().catch(() => ({}))
    const provider = body.provider === 'click' ? 'click' : 'payme'
    const planKey = body.plan === 'drone_spray' ? 'drone_spray' : 'pro_monthly'
    const preset = PLANS[planKey]
    // XAVFSIZLIK: Narx hech qachon mijozdan (client body) olinmaydi — faqat serverda hisoblanadi!
    const areaHa = planKey === 'drone_spray' ? Math.max(1, Math.min(500, Math.round(Number(body.metadata?.areaHa || body.areaHa || 1)))) : 1
    const amountUzs = planKey === 'drone_spray' ? areaHa * preset.amountUzs : preset.amountUzs
    const orderId = `SA-${Date.now()}-${user.id.slice(0, 6)}`

    // Save pending order to Supabase (graceful if table not migrated yet)
    try {
      await supabase.from('payment_orders').insert({
        id: orderId,
        user_id: user.id,
        provider,
        plan: planKey,
        amount_uzs: amountUzs,
        status: 'pending',
        metadata: body.metadata || {},
      })
    } catch {
      // ignore if payment_orders table isn't created yet
    }

    const returnUrl = `${req.nextUrl.origin}/profile?paid=${orderId}`

    if (provider === 'payme') {
      const merchantId = process.env.PAYME_MERCHANT_ID || ''
      if (!merchantId) {
        return NextResponse.json({
          demoMode: true,
          provider: 'payme',
          orderId,
          amountUzs,
          title: preset.title,
          message:
            "Payme merchant kaliti (PAYME_MERCHANT_ID) hali Vercel'ga kiritilmagan — buyurtma demo rejimda saqlandi.",
        })
      }
      const amountTiyin = amountUzs * 100
      const payload = Buffer.from(`m=${merchantId};ac.order_id=${orderId};a=${amountTiyin};c=${returnUrl}`).toString('base64')
      return NextResponse.json({
        demoMode: false,
        provider: 'payme',
        orderId,
        amountUzs,
        checkoutUrl: `https://checkout.paycom.uz/${payload}`,
      })
    }

    const clickMerchant = process.env.CLICK_MERCHANT_ID || ''
    const clickService = process.env.CLICK_SERVICE_ID || ''
    if (!clickMerchant || !clickService) {
      return NextResponse.json({
        demoMode: true,
        provider: 'click',
        orderId,
        amountUzs,
        title: preset.title,
        message:
          "Click kalitlari (CLICK_MERCHANT_ID, CLICK_SERVICE_ID) hali Vercel'ga kiritilmagan — buyurtma demo rejimda saqlandi.",
      })
    }

    const checkoutUrl = `https://my.click.uz/services/pay?service_id=${encodeURIComponent(
      clickService
    )}&merchant_id=${encodeURIComponent(clickMerchant)}&amount=${amountUzs}&transaction_param=${encodeURIComponent(
      orderId
    )}&return_url=${encodeURIComponent(returnUrl)}`

    return NextResponse.json({
      demoMode: false,
      provider: 'click',
      orderId,
      amountUzs,
      checkoutUrl,
    })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "To'lov yaratishda xatolik" }, { status: 500 })
  }
}
