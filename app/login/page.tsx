'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const supabase = createClient()
    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (authError) {
      if (authError.message.includes('Email not confirmed')) {
        setError("Email tasdiqlanmagan. Pochta yashigingizni tekshiring.")
      } else if (authError.message.includes('Invalid')) {
        setError("Email yoki parol noto'g'ri")
      } else {
        setError('Xatolik: ' + authError.message)
      }
      setLoading(false)
      return
    }

    router.push('/')
    router.refresh()
  }

  return (
    <div className="auth-bg">
      <div className="particle"></div>
      <div className="particle"></div>
      <div className="particle"></div>
      <div className="particle"></div>
      <div className="particle"></div>
      <div className="particle"></div>
      <div className="auth-card">
        <div className="auth-logo">
          <div className="auth-logo-icon">🌱</div>
          <div className="auth-logo-text">Smart <span>Agro</span> AI</div>
        </div>
        <div className="auth-sub">Sizning AI agronomingiz · 24/7 yordam</div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 14 }}>
            <label className="input-label">EMAIL MANZIL</label>
            <input
              type="email"
              className="input"
              placeholder="siz@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>

          <div style={{ marginBottom: 18 }}>
            <label className="input-label">PAROL</label>
            <input
              type="password"
              className="input"
              placeholder="Parolingiz"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              minLength={6}
            />
          </div>

          {error && (
            <div className="alert alert-danger" style={{ marginBottom: 14 }}>
              <div className="alert-icon">⚠️</div>
              <div className="alert-text" style={{ color: '#dc2626' }}>{error}</div>
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading}>
            {loading ? <div className="spinner"></div> : '🚀 Kirish'}
          </button>
        </form>

        <div className="auth-divider">YOKI</div>

        <Link href="/signup" style={{ display: 'block' }}>
          <button type="button" className="btn btn-ghost btn-block btn-lg" style={{ background: 'rgba(45,106,47,0.06)', color: 'var(--leaf)' }}>
            ✨ Yangi akkaunt yaratish
          </button>
        </Link>

        <div style={{ textAlign: 'center', marginTop: 18, fontSize: 11, color: '#a89880' }}>
          🔒 Ma'lumotlaringiz xavfsiz · Supabase enterprise security
        </div>
      </div>

      <div className="auth-trust">
        <div className="auth-trust-item">🌍 10,000+ fermerlar</div>
        <div className="auth-trust-item">⚡ Claude AI</div>
        <div className="auth-trust-item">🇺🇿 O'zbekiston</div>
      </div>
    </div>
  )
}
