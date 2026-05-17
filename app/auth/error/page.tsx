import Link from 'next/link'

export default function AuthErrorPage() {
  return (
    <div className="auth-bg">
      <div className="particle"></div>
      <div className="particle"></div>
      <div className="particle"></div>
      <div className="particle"></div>
      <div className="auth-card" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 64, marginBottom: 14 }}>⚠️</div>
        <div className="auth-logo-text" style={{ fontSize: 22, marginBottom: 8 }}>
          Tasdiqlash xatosi
        </div>
        <div style={{ fontSize: 13, color: '#5a4a35', lineHeight: 1.6, marginBottom: 22 }}>
          Email tasdiqlash linki muddati o'tgan yoki noto'g'ri.<br />
          Iltimos, qaytadan urinib ko'ring.
        </div>

        <Link href="/login">
          <button className="btn btn-primary btn-block btn-lg">
            🔑 Tizimga kirish
          </button>
        </Link>

        <Link href="/signup">
          <button className="btn btn-ghost btn-block btn-sm" style={{ marginTop: 8 }}>
            Yangi akkaunt yaratish →
          </button>
        </Link>
      </div>
    </div>
  )
}
