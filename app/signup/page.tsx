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
  const [success, setSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const supabase = createClient()
    const { error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
      },
    })

    if (authError) {
      setError(authError.message.includes('already') 
        ? 'Bu email allaqachon ishlatilgan' 
        : 'Xatolik: ' + authError.message)
      setLoading(false)
      return
    }

    setSuccess(true)
    setLoading(false)
    setTimeout(() => {
      router.push('/')
      router.refresh()
    }, 1500)
  }

  if (success) {
    return (
      <div className="auth-bg">
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 56, marginBottom: 12 }}>✅</div>
          <div className="auth-logo-text">Xush kelibsiz!</div>
          <div className="auth-sub" style={{ marginTop: 10 }}>Akkauntingiz yaratildi, yo'naltirilmoqda...</div>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-bg">
      <div className="auth-card">
        <div className="auth-logo">
          <div className="auth-logo-icon">🌱</div>
          <div className="auth-logo-text">Smart <span>Agro</span> AI</div>
        </div>
        <div className="auth-sub">Bepul akkaunt yarating</div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 14 }}>
            <label className="input-label">To'liq ism</label>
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
            <label className="input-label">Email</label>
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
            <label className="input-label">Parol (kamida 6 ta belgi)</label>
            <input
              type="password"
              className="input"
              placeholder="kuchli parol"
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
            {loading ? <div className="spinner"></div> : 'Akkaunt yaratish'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: 18, fontSize: 13, color: '#7a6850' }}>
          Akkauntingiz bormi?{' '}
          <Link href="/login" style={{ color: 'var(--leaf)', fontWeight: 600, textDecoration: 'none' }}>
            Kiring
          </Link>
        </div>
      </div>
    </div>
  )
}
