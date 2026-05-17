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
      setError(authError.message.includes('Invalid') 
        ? "Email yoki parol noto'g'ri"
        : 'Xatolik: ' + authError.message)
      setLoading(false)
      return
    }

    router.push('/')
    router.refresh()
  }

  return (
    <div className="auth-bg">
      <div className="auth-card">
        <div className="auth-logo">
          <div className="auth-logo-icon">🌱</div>
          <div className="auth-logo-text">Smart <span>Agro</span> AI</div>
        </div>
        <div className="auth-sub">Akkauntingizga kiring</div>

        <form onSubmit={handleSubmit}>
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
            <label className="input-label">Parol</label>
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

          <button
            type="submit"
            className="btn btn-primary btn-block btn-lg"
            disabled={loading}
          >
            {loading ? <div className="spinner"></div> : 'Kirish'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: 18, fontSize: 13, color: '#7a6850' }}>
          Akkaunt yo'qmi?{' '}
          <Link href="/signup" style={{ color: 'var(--leaf)', fontWeight: 600, textDecoration: 'none' }}>
            Ro'yxatdan o'ting
          </Link>
        </div>
      </div>
    </div>
  )
}
