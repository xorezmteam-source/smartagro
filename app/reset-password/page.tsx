'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function ResetPasswordPage() {
  const router = useRouter()
  const supabase = createClient()

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 6) {
      setError("Parol kamida 6 ta belgidan iborat bo'lishi kerak")
      return
    }
    if (password !== confirm) {
      setError('Parollar bir-biriga mos kelmadi')
      return
    }

    setLoading(true)
    setError(null)
    const { error: err } = await supabase.auth.updateUser({ password })
    if (err) {
      setError(err.message)
      setLoading(false)
    } else {
      setDone(true)
      setLoading(false)
      setTimeout(() => {
        router.push('/')
        router.refresh()
      }, 1500)
    }
  }

  return (
    <div className="auth-bg">
      <div className="auth-blob-1" />
      <div className="auth-blob-2" />
      <div className="auth-grid-bg" />

      <div className="auth-card" style={{ maxWidth: 440 }}>
        <div className="auth-logo">
          <div className="auth-badge-pill">🔐 Xavfsizlik</div>
          <div className="auth-logo-text" style={{ marginTop: 10 }}>
            Yangi <span>parol</span> o&apos;rnatish
          </div>
        </div>
        <div className="auth-sub">Hisobingiz uchun kuchli parol kiriting</div>

        {done ? (
          <div className="alert alert-info" style={{ textAlign: 'center', display: 'block', padding: 20 }}>
            <div style={{ fontSize: 38, marginBottom: 8 }}>✅</div>
            <div className="alert-title">Parol muvaffaqiyatli yangilandi!</div>
            <div className="alert-text">Bosh sahifaga yo&apos;naltirilmoqdasiz...</div>
          </div>
        ) : (
          <form onSubmit={submit}>
            <div style={{ marginBottom: 14 }}>
              <label className="input-label">Yangi parol</label>
              <input
                type="password"
                className="input"
                placeholder="Kamida 6 ta belgi"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                required
                disabled={loading}
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label className="input-label">Parolni tasdiqlang</label>
              <input
                type="password"
                className="input"
                placeholder="Parolni qayta kiriting"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                minLength={6}
                required
                disabled={loading}
              />
            </div>

            {error && (
              <div className="alert alert-danger" style={{ marginBottom: 14 }}>
                <div className="alert-icon">⚠️</div>
                <div style={{ flex: 1 }}>
                  <div className="alert-title">Xatolik</div>
                  <div className="alert-text">{error}</div>
                </div>
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading}>
              {loading ? <div className="spinner" /> : 'Parolni saqlash →'}
            </button>
          </form>
        )}

        <div style={{ textAlign: 'center', marginTop: 16 }}>
          <Link href="/login" style={{ fontSize: 13, color: 'var(--leaf)', fontWeight: 600 }}>
            ← Kirish sahifasiga qaytish
          </Link>
        </div>
      </div>
    </div>
  )
}
