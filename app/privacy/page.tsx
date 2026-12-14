import Link from 'next/link'

export const metadata = {
  title: 'Maxfiylik siyosati (Privacy Policy) — Smart Agro AI / Fermerchi.uz',
}

export default function PrivacyPolicyPage() {
  return (
    <main style={{ maxWidth: 820, margin: '0 auto', padding: '40px 20px', fontFamily: 'var(--sans)', lineHeight: 1.75, color: '#1a1208' }}>
      <Link href="/" style={{ color: '#2d6a2f', fontWeight: 700, textDecoration: 'none', fontSize: 13 }}>
        ← Bosh sahifaga qaytish
      </Link>
      <h1 style={{ fontFamily: 'var(--serif)', fontSize: 32, margin: '14px 0 8px' }}>
        Maxfiylik Siyosati (Privacy Policy)
      </h1>
      <p style={{ fontSize: 13, color: '#6b5a45', marginBottom: 24 }}>
        Kuchga kirish sanasi: 15-dekabr 2026 · Operator: Smart Agro AI / Fermerchi.uz (O‘zbekiston Respublikasi)
      </p>

      <h2>1. Qanday ma’lumotlar yig‘iladi?</h2>
      <ul>
        <li><b>Hisob ma’lumotlari:</b> Telefon raqami, email, ism-sharif va Telegram ID (ixtiyoriy kirish uchun).</li>
        <li><b>Dala va tashxis ma’lumotlari:</b> Yuklangan o‘simlik/barg rasmlari, hudud (masalan, Xorazm), taxminiy joylashuv (ob-havo va tuproq ko‘rsatkichlari uchun) hamda «To‘g‘ri/Noto‘g‘ri» fikrlari.</li>
        <li><b>To‘lov ma’lumotlari:</b> Payme va Click orqali o‘tgan buyurtma identifikatori (karta raqamlari va CVV bizning serverda saqlanmaydi).</li>
      </ul>

      <h2>2. Ma’lumotlardan foydalanish maqsadi</h2>
      <p>
        Yig‘ilgan barg rasmlari va agronomik savollar faqat kasalliklarni aniqlash, sug‘orish/NPK tavsiyasini berish, epidemiya radarini shakllantirish (anonim tarzda) hamda Smart Agro AI modelini qayta o‘qitib sifatini oshirish uchun ishlatiladi.
      </p>

      <h2>3. Ma’lumotlarni saqlash va uchinchi shaxslar</h2>
      <p>
        Foydalanuvchi ma’lumotlari shifrlangan Supabase Postgres (RLS himoyasi) bazasida saqlanadi. Biz foydalanuvchilarning shaxsiy telefon raqami yoki emailini reklama kompaniyalariga sotmaymiz.
      </p>

      <h2>4. Foydalanuvchi huquqlari (O‘chirish so‘rovi)</h2>
      <p>
        Har bir foydalanuvchi o‘z hisobi va yuklagan tashxis rasmlarini o‘chirish huquqiga ega. So‘rov uchun ilova ichidagi Profil bo‘limidan yoki rasmiy aloqa emailidan foydalanishingiz mumkin.
      </p>

      <div style={{ marginTop: 28, paddingTop: 16, borderTop: '1px solid rgba(26,18,8,0.1)', fontSize: 13 }}>
        <Link href="/terms" style={{ color: '#2d6a2f', fontWeight: 600 }}>Foydalanish shartlarini o‘qish →</Link>
      </div>
    </main>
  )
}
