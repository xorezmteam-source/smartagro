export function translateAuthError(message?: string | null): string {
  if (!message) return "Noma'lum xatolik yuz berdi. Qaytadan urinib ko'ring."
  const m = message.toLowerCase()

  if (m.includes('invalid login credentials') || m.includes('invalid_credentials')) {
    return "Email yoki parol noto'g'ri."
  }
  if (m.includes('email not confirmed')) {
    return "Emailingiz hali tasdiqlanmagan. Pochtangizdagi kodni kiriting yoki qayta yuboring."
  }
  if (m.includes('rate limit') || m.includes('over_email_send_rate_limit') || m.includes('security purposes')) {
    return "Email yuborish limiti vaqtincha to'ldi (Supabase himoyasi). 1–2 daqiqadan so'ng qayta urinib ko'ring yoki Gmail SMTP sozlang."
  }
  if (m.includes('user already registered') || m.includes('already been registered')) {
    return "Bu email allaqachon ro'yxatdan o'tgan. Kirish sahifasidan kiring yoki parolni tiklang."
  }
  if (m.includes('token has expired') || m.includes('otp_expired') || m.includes('invalid')) {
    return "Tasdiqlash kodi noto'g'ri yoki muddati o'tgan. Yangi kod so'rang."
  }
  if (m.includes('password should be at least')) {
    return "Parol kamida 6 ta belgidan iborat bo'lishi kerak."
  }
  if (m.includes('signup is disabled')) {
    return "Hozircha ro'yxatdan o'tish vaqtincha yopiq."
  }
  return message
}
