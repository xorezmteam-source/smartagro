import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { getSupabaseAdmin } from '@/lib/supabase/admin'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  const admin = getSupabaseAdmin()
  if (!admin) {
    return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 })
  }

  // Click webhook (form/json with click_trans_id + sign_string)
  const contentType = req.headers.get('content-type') || ''
  if (contentType.includes('application/x-www-form-urlencoded') || req.nextUrl.searchParams.get('provider') === 'click') {
    const form = await req.formData().catch(() => null)
    const clickTransId = String(form?.get('click_trans_id') || '')
    const serviceId = String(form?.get('service_id') || '')
    const orderId = String(form?.get('merchant_trans_id') || '')
    const amount = String(form?.get('amount') || '')
    const action = String(form?.get('action') || '')
    const signTime = String(form?.get('sign_time') || '')
    const signString = String(form?.get('sign_string') || '')
    const secret = process.env.CLICK_SECRET_KEY || ''

    if (!secret) return NextResponse.json({ error: -8, error_note: 'CLICK_SECRET_KEY missing' })
    const expected = crypto
      .createHash('md5')
      .update(`${clickTransId}${serviceId}${secret}${orderId}${amount}${action}${signTime}`)
      .digest('hex')

    if (expected !== signString) {
      return NextResponse.json({ error: -1, error_note: 'SIGN CHECK FAILED' })
    }

    if (action === '1') {
      const { data: order } = await admin.from('payment_orders').update({ status: 'paid' }).eq('id', orderId).select().single()
      if (order?.user_id && order.plan === 'pro_monthly') {
        await admin.from('profiles').update({ plan: 'pro' }).eq('id', order.user_id)
      }
    }
    return NextResponse.json({ error: 0, error_note: 'Success', click_trans_id: clickTransId, merchant_trans_id: orderId })
  }

  // Payme Merchant JSON-RPC
  const authHeader = req.headers.get('authorization') || ''
  const paymeKey = process.env.PAYME_SECRET_KEY || ''
  if (!paymeKey || !authHeader.startsWith('Basic ')) {
    return NextResponse.json({ error: { code: -32504, message: 'Unauthorized' } }, { status: 200 })
  }
  const decoded = Buffer.from(authHeader.slice(6), 'base64').toString('utf8')
  if (!decoded.endsWith(`:${paymeKey}`)) {
    return NextResponse.json({ error: { code: -32504, message: 'Invalid secret' } }, { status: 200 })
  }

  const rpc = await req.json().catch(() => ({}))
  const orderId = rpc?.params?.account?.order_id
  if (rpc?.method === 'PerformTransaction' && orderId) {
    const { data: order } = await admin.from('payment_orders').update({ status: 'paid' }).eq('id', orderId).select().single()
    if (order?.user_id && order.plan === 'pro_monthly') {
      await admin.from('profiles').update({ plan: 'pro' }).eq('id', order.user_id)
    }
  }
  return NextResponse.json({ id: rpc?.id || 1, result: { state: 2 } })
}
