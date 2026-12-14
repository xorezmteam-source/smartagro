import Link from 'next/link'

export const metadata = {
  title: 'Foydalanish shartlari (Terms of Service) — Smart Agro AI / Fermerchi.uz',
}

export default function TermsPage() {
  return (
    <main style={{ maxWidth: 820, margin: '0 auto', padding: '40px 20px', fontFamily: 'var(--sans)', lineHeight: 1.75, color: '#1a1208' }}>
      <Link href="/" style={{ color: '#2d6a2f', fontWeight: 700, textDecoration: 'none', fontSize: 13 }}>
        ← Bosh sahifaga qaytish
      </Link>
      <h1 style={{ fontFamily: 'var(--serif)', fontSize: 32, margin: '14px 0 8px' }}>
        Foydalanish Shartlari (Terms of Service)
      </h1>
      <p style={{ fontSize: 13, color: '#6b5a45', marginBottom: 24 }}>
        Yangilangan sana: 15-dekabr 2026 · Smart Agro AI / Fermerchi.uz
      </p>

      <h2>1. Xizmat mohiyati va mas’uliyat chegarasi</h2>
      <p>
        Smart Agro AI sun’iy intellekt yordamida dastlabki agronomik maslahat va o‘simlik kasalliklarini taxminiy aniqlash xizmatini ko‘rsatadi. Ishonch darajasi 70% dan past holatlarda tizim «Aniq emas» ogohlantirishini beradi. Kimyoviy pestitsidlarni katta maydonlarga qo‘llashdan oldin mahalliy sertifikatlangan agronom bilan maslahatlashish tavsiya etiladi.
      </p>

      <h2>2. Obuna va To‘lovlar</h2>
      <p>
        Bepul tarifda asosiy funksiyalar mavjud. Pullik Pro tarif va xizmatlar Payme / Click orqali rasmiylashtiriladi.
      </p>

      <h2>3. Intellektual mulk</h2>
      <p>
        Ilova kodi, o‘zbekcha bilimlar bazasi, modellar va dizayn Smart Agro AI jamoasiga tegishli. Foydalanuvchi tomonidan tasdiqlangan anonim barg tasvirlari model sifatini yaxshilash uchun ishlatilishi mumkin.
      </p>

      <div style={{ marginTop: 28, paddingTop: 16, borderTop: '1px solid rgba(26,18,8,0.1)', fontSize: 13 }}>
        <Link href="/privacy" style={{ color: '#2d6a2f', fontWeight: 600 }}>← Maxfiylik siyosati</Link>
      </div>
    </main>
  )
}
