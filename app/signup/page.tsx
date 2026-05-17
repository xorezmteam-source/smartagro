'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function SignupPage() {
  const router = useRouter()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [needsVerification, setNeedsVerification] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const supabase = createClient()
    const { data, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    if (authError) {
      if (authError.message.includes('already') || authError.message.includes('exists')) {
        setError('Bu email allaqachon ishlatilgan. Tizimga kiring.')
      } else if (authError.message.includes('rate limit')) {
        setError('Juda ko\'p urinish. 5-10 daqiqa kuting va qaytadan urining.')
      } else {
        setError('Xatolik: ' + authError.message)
      }
      setLoading(false)
      return
    }

    // Check if email confirmation is needed
    if (data.user && !data.session) {
      // Email confirmation required
      setNeedsVerification(true)
      setLoading(false)
    } else if (data.session) {
      // Auto-signed in (email confirmation disabled)
      router.push('/')
      router.refresh()
    }
  }

  if (needsVerification) {
    return (
      <div className="auth-bg">
        <div className="particle"></div>
        <div className="particle"></div>
        <div className="particle"></div>
        <div className="particle"></div>
        <div className="particle"></div>
        <div className="particle"></div>
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 64, marginBottom: 14, animation: 'floaty 3s ease-in-out infinite' }}>📧</div>
          <div className="auth-logo-text" style={{ fontSize: 24, marginBottom: 8 }}>Emailingizni tekshiring</div>
          <div style={{ fontSize: 13, color: '#5a4a35', lineHeight: 1.6, marginBottom: 20 }}>
            Biz <b style={{ color: 'var(--leaf)' }}>{email}</b> manziliga<br />
            tasdiqlash xati yubordik.
          </div>

          <div className="alert alert-info" style={{ textAlign: 'left' }}>
            <div className="alert-icon">📬</div>
            <div style={{ flex: 1 }}>
              <div className="alert-title">Nima qilish kerak:</div>
              <div className="alert-text" style={{ lineHeight: 1.6 }}>
                1. Gmail (yoki boshqa pochta)ni oching<br />
                2. "Smart Agro AI" xatini toping<br />
                3. <b>"Tasdiqlash"</b> tugmasini bosing<br />
                4. Avtomatik bu saytga qaytasiz
              </div>
            </div>
          </div>

          <div className="alert alert-warning" style={{ textAlign: 'left', marginTop: 10 }}>
            <div className="alert-icon">⚠️</div>
            <div style={{ flex: 1 }}>
              <div className="alert-text">
                Xat 1-2 daqiqada kelmasa — <b>Spam</b> yoki <b>Promotions</b> ni tekshiring.
              </div>
            </div>
          </div>

          <Link href="/login">
            <button className="btn btn-primary btn-block btn-lg" style={{ marginTop: 16 }}>
              🔑 Tizimga kirish
            </button>
          </Link>

          <button
            onClick={() => { setNeedsVerification(false); setEmail(''); setPassword(''); setFullName('') }}
            className="btn btn-ghost btn-block btn-sm"
            style={{ marginTop: 8 }}
          >
            ← Boshqa email bilan
          </button>
        </div>
      </div>
    )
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
        <div className="auth-sub">Bepul akkaunt · 30 soniyada</div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 14 }}>
            <label className="input-label">TO'LIQ ISM</label>
            <input
              type="text"
              className="input"
              placeholder="Akmal Karimov"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              autoComplete="name"
            />
          </div>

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
            <label className="input-label">PAROL (kamida 6 belgi)</label>
            <input
              type="password"
              className="input"
              placeholder="Kuchli parol"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="new-password"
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
            {loading ? <div className="spinner"></div> : '✨ Akkaunt yaratish'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: 18, fontSize: 13, color: '#7a6850' }}>
          Akkauntingiz bormi?{' '}
          <Link href="/login" style={{ color: 'var(--leaf)', fontWeight: 600, textDecoration: 'none' }}>
            Kiring →
          </Link>
        </div>

        <div style={{ textAlign: 'center', marginTop: 14, fontSize: 11, color: '#a89880', lineHeight: 1.5 }}>
          Akkaunt yaratish orqali siz<br />
          Foydalanish shartlariga rozilik bildirasiz
        </div>
      </div>
    </div>
  )
}
