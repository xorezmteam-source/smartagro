import { createClient as createSupabaseAdmin } from '@supabase/supabase-js'
import { createClient as createServerSsr } from '@/lib/supabase/server'

export function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY
  if (!url || !serviceKey) return null
  return createSupabaseAdmin(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

export async function signInOrCreateSyntheticUser(params: {
  email: string
  fullName: string
  phone?: string
  telegramUsername?: string
}) {
  const admin = getSupabaseAdmin()
  if (!admin) {
    throw new Error("Serverda SUPABASE_SERVICE_ROLE_KEY sozlanmagan.")
  }

  // Try creating user first; ignore if already exists
  const { error: createErr } = await admin.auth.admin.createUser({
    email: params.email,
    email_confirm: true,
    user_metadata: {
      full_name: params.fullName,
      phone: params.phone || null,
      telegram_username: params.telegramUsername || null,
    },
  })

  if (createErr && !createErr.message.toLowerCase().includes('already')) {
    throw new Error(createErr.message)
  }

  const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: params.email,
  })
  if (linkErr || !linkData?.properties?.hashed_token) {
    throw new Error(linkErr?.message || 'Sessiya tokenini yaratib bo‘lmadi')
  }

  const ssr = createServerSsr()
  const { error: verifyErr } = await ssr.auth.verifyOtp({
    type: 'magiclink',
    token_hash: linkData.properties.hashed_token,
  })
  if (verifyErr) {
    throw new Error(verifyErr.message)
  }

  const {
    data: { user },
  } = await ssr.auth.getUser()
  if (user && (params.phone || params.telegramUsername)) {
    await admin
      .from('profiles')
      .update({
        full_name: params.fullName,
        ...(params.phone ? { phone: params.phone } : {}),
        ...(params.telegramUsername ? { telegram_username: params.telegramUsername } : {}),
      })
      .eq('id', user.id)
  }

  return user
}
