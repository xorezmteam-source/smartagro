'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function SignupPage() {
  const router = useRouter()
  const supabase = createClient()
  const cardRef = useRef<HTMLDivElement>(null)

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [needsVerification, setNeedsVerification] = useState(false)

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!cardRef.current) return
    const rect = cardRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const cx = rect.width / 2
    const cy = rect.height / 2
    const rotX = ((y - cy) / cy) * -3
    const rotY = ((x - cx) / cx) * 3
    cardRef.current.style.transform = `perspective(1200px) rotateX(${rotX}deg) rotateY(${rotY}deg)`
  }

  const handleMouseLeave = () => {
    if (cardRef.current) {
      cardRef.current.style.transform = 'perspective(1200px) rotateX(0) rotateY(0)'
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const { data, error: err } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: { full_name: fullName.trim() || 'Fermer' },
      },
    })

    if (err) {
      setError(err.message)
      setLoading(false)
    } else if (data.user && !data.session) {
      setNeedsVerification(true)
      setLoading(false)
    } else {
      router.push('/')
      router.refresh()
    }
  }

  if (needsVerification) {
    return (
      <div className="auth-bg">
        <div className="auth-blob-1"></div>
        <div className="auth-blob-2"></div>
        <div className="particle"></div>
        <div className="particle"></div>
        <div className="particle"></div>
        <div className="particle"></div>
        <div className="particle"></div>
        <div className="particle"></div>

        <div className="auth-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 72, marginBottom: 20, animation: 'floaty 3s ease-in-out infinite' }}>📬</div>
          <h1 style={{
            fontFamily: 'var(--serif)',
            fontSize: 26,
            fontWeight: 700,
            color: 'var(--soil)',
            marginBottom: 10,
            letterSpacing: '-0.5px',
          }}>
            Emailingizni tasdiqlang
          </h1>
          <p style={{ fontSize: 14, color: '#7a6850', lineHeight: 1.6, marginBottom: 24 }}>
            <b style={{ color: 'var(--leaf)' }}>{email}</b> manziliga tasdiqlash xati yuborildi.
            Pochta qutingizni tekshiring va tasdiqlash havolasini bosing.
          </p>
          <div className="alert alert-info" style={{ textAlign: 'left', marginBottom: 20 }}>
            <div className="alert-icon">💡</div>
            <div style={{ flex: 1 }}>
              <div className="alert-title">Xatni topa olmadingizmi?</div>
              <div className="alert-text">Spam papkasini tekshiring yoki 2 daqiqa kuting</div>
            </div>
          </div>
          <Link href="/login" className="btn btn-primary btn-block btn-lg" style={{ textDecoration: 'none' }}>
            Login sahifasiga qaytish →
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-bg">
      <div className="auth-blob-1"></div>
      <div className="auth-blob-2"></div>
      <div className="particle"></div>
      <div className="particle"></div>
      <div className="particle"></div>
      <div className="particle"></div>
      <div className="particle"></div>
      <div className="particle"></div>
      <div className="particle"></div>
      <div className="particle"></div>

      <div
        ref={cardRef}
        className="auth-card"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{ transition: 'transform 0.5s cubic-bezier(0.2, 0.7, 0.2, 1)' }}
      >
        <div className="auth-logo">
          <div className="auth-logo-icon">🌱</div>
          <div className="auth-logo-text">
            Smart <span>Agro</span> AI
          </div>
        </div>

        <div className="auth-sub">Bepul AI agronomingiz — bir daqiqa ichida</div>

        <form onSubmit={submit}>
          <div style={{ marginBottom: 14 }}>
            <label className="input-label">Ismingiz</label>
            <input
              type="text"
              className="input"
              placeholder="Karim aka"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          <div style={{ marginBottom: 14 }}>
            <label className="input-label">Email</label>
            <input
              type="email"
              className="input"
              placeholder="sizning@email.uz"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              disabled={loading}
            />
          </div>

          <div style={{ marginBottom: 16 }}>
            <label className="input-label">Parol (kamida 6 belgi)</label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPwd ? 'text' : 'password'}
                className="input"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                required
                disabled={loading}
                style={{ paddingRight: 50 }}
              />
              <button
                type="button"
                onClick={() => setShowPwd(!showPwd)}
                style={{
                  position: 'absolute',
                  right: 8,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'rgba(26,18,8,0.05)',
                  border: 'none',
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  cursor: 'pointer',
                  fontSize: 14,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {showPwd ? '🙈' : '👁'}
              </button>
            </div>
          </div>

          {error && (
            <div className="alert alert-danger" style={{ marginBottom: 14 }}>
              <div className="alert-icon">⚠️</div>
              <div style={{ flex: 1 }}>
                <div className="alert-title">Ro'yxatdan o'tish xatosi</div>
                <div className="alert-text">{error}</div>
              </div>
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary btn-block btn-lg"
            disabled={loading || !email || !password || password.length < 6}
            style={{ marginBottom: 14 }}
          >
            {loading ? (
              <>
                <div className="spinner"></div>
                Yaratilmoqda...
              </>
            ) : (
              <>
                Hisob ochish
                <span style={{ fontSize: 16 }}>→</span>
              </>
            )}
          </button>
        </form>

        <div className="auth-divider">ALLAQACHON BOR</div>

        <Link href="/login" className="btn btn-ghost btn-block btn-lg" style={{ textDecoration: 'none' }}>
          Tizimga kirish
        </Link>

        <div style={{
          display: 'flex',
          justifyContent: 'center',
          gap: 6,
          marginTop: 22,
          paddingTop: 18,
          borderTop: '1px solid rgba(26, 18, 8, 0.07)',
          flexWrap: 'wrap',
        }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontFamily: 'var(--mono)',
            fontSize: 9.5,
            letterSpacing: 0.6,
            color: 'var(--leaf)',
            background: 'rgba(45, 106, 47, 0.08)',
            padding: '5px 10px',
            borderRadius: 16,
            textTransform: 'uppercase',
            fontWeight: 600,
          }}>🆓 Bepul</div>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontFamily: 'var(--mono)',
            fontSize: 9.5,
            letterSpacing: 0.6,
            color: 'var(--clay)',
            background: 'rgba(26, 18, 8, 0.04)',
            padding: '5px 10px',
            borderRadius: 16,
            textTransform: 'uppercase',
            fontWeight: 600,
          }}>🔒 Xavfsiz</div>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontFamily: 'var(--mono)',
            fontSize: 9.5,
            letterSpacing: 0.6,
            color: 'var(--clay)',
            background: 'rgba(26, 18, 8, 0.04)',
            padding: '5px 10px',
            borderRadius: 16,
            textTransform: 'uppercase',
            fontWeight: 600,
          }}>⚡ Tez</div>
        </div>
        <div style={{
          textAlign: 'center',
          fontFamily: 'var(--serif)',
          fontStyle: 'italic',
          fontSize: 12,
          color: '#7a6850',
          marginTop: 14,
          lineHeight: 1.4,
        }}>
          O'zbekistondagi <b style={{ color: 'var(--leaf)', fontWeight: 600 }}>birinchi</b> kuchli AI agronom
        </div>
      </div>
    </div>
  )
}
