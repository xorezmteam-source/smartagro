'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()
  const cardRef = useRef<HTMLDivElement>(null)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)
  const [resetMode, setResetMode] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  const [resetLoading, setResetLoading] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) {
      setError('Email kiriting')
      return
    }
    setResetLoading(true)
    setError(null)
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?type=recovery`,
    })
    setResetLoading(false)
    if (err) {
      setError(err.message)
    } else {
      setResetSent(true)
    }
  }

  // 3D tilt effect — sichqoncha harakatiga reaksiya
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!cardRef.current) return
    const rect = cardRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const cx = rect.width / 2
    const cy = rect.height / 2
    const rotX = ((y - cy) / cy) * -4
    const rotY = ((x - cx) / cx) * 4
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

    const { error: err } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    if (err) {
      setError(err.message.includes('Invalid') ? "Email yoki parol noto'g'ri" : err.message)
      setLoading(false)
    } else {
      router.push('/')
      router.refresh()
    }
  }

  // Password reset success screen
  if (resetSent) {
    return (
      <div className="auth-bg">
        <div className="auth-blob-1"></div>
        <div className="auth-blob-2"></div>
        <div className="particle"></div>
        <div className="particle"></div>
        <div className="particle"></div>
        <div className="particle"></div>
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 64, marginBottom: 16, animation: 'floaty 3s ease-in-out infinite' }}>📬</div>
          <h1 style={{ fontFamily: 'var(--serif)', fontSize: 24, fontWeight: 700, color: 'var(--soil)', marginBottom: 10, letterSpacing: '-0.5px' }}>
            Xat yuborildi!
          </h1>
          <p style={{ fontSize: 14, color: '#7a6850', lineHeight: 1.6, marginBottom: 20 }}>
            <b style={{ color: 'var(--leaf)' }}>{email}</b> manziliga parolni tiklash havolasi yuborildi.
          </p>
          <div className="alert alert-info" style={{ textAlign: 'left', marginBottom: 20 }}>
            <div className="alert-icon">💡</div>
            <div style={{ flex: 1 }}>
              <div className="alert-title">Xatni topa olmadingizmi?</div>
              <div className="alert-text">Spam papkasini tekshiring yoki 2 daqiqa kuting</div>
            </div>
          </div>
          <button className="btn btn-primary btn-block btn-lg" onClick={() => { setResetSent(false); setResetMode(false) }}>
            Kirish sahifasiga qaytish →
          </button>
        </div>
      </div>
    )
  }

  // Password reset form
  if (resetMode) {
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
        <div
          ref={cardRef}
          className="auth-card"
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          style={{ transition: 'transform 0.5s cubic-bezier(0.2, 0.7, 0.2, 1)' }}
        >
          <div className="auth-logo">
            <div className="auth-logo-icon">🔑</div>
            <div className="auth-logo-text">Parolni <span>tiklash</span></div>
          </div>
          <div className="auth-sub">Email manzilingizga tiklash havolasi yuboriladi</div>

          <form onSubmit={handleReset}>
            <div style={{ marginBottom: 16 }}>
              <label className="input-label">Email</label>
              <input
                type="email"
                className="input"
                placeholder="sizning@email.uz"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
                disabled={resetLoading}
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

            <button
              type="submit"
              className="btn btn-primary btn-block btn-lg"
              disabled={resetLoading || !email}
              style={{ marginBottom: 14 }}
            >
              {resetLoading ? (
                <><div className="spinner"></div> Yuborilmoqda...</>
              ) : (
                <>Havolani yuborish <span style={{ fontSize: 16 }}>→</span></>
              )}
            </button>
          </form>

          <button
            className="btn btn-ghost btn-block"
            onClick={() => { setResetMode(false); setError(null) }}
          >
            ← Kirish sahifasiga qaytish
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-bg">
      {/* Animated blobs */}
      <div className="auth-blob-1"></div>
      <div className="auth-blob-2"></div>

      {/* Particles */}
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
        {/* Logo */}
        <div className="auth-logo">
          <div className="auth-logo-icon">🌾</div>
          <div className="auth-logo-text">
            Smart <span>Agro</span> AI
          </div>
        </div>

        <div className="auth-sub">Sizning AI agronomingiz · 24/7 yordam</div>

        <form onSubmit={submit}>
          <div style={{ marginBottom: 16 }}>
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

          <div style={{ marginBottom: 18 }}>
            <label className="input-label">Parol</label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPwd ? 'text' : 'password'}
                className="input"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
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
                  transition: 'all 0.2s',
                }}
                aria-label="Parolni ko'rsatish"
              >
                {showPwd ? '🙈' : '👁'}
              </button>
            </div>
          </div>

          {error && (
            <div className="alert alert-danger" style={{ marginBottom: 14, animation: 'fadeIn 0.3s' }}>
              <div className="alert-icon">⚠️</div>
              <div style={{ flex: 1 }}>
                <div className="alert-title">Kirish xatosi</div>
                <div className="alert-text">{error}</div>
              </div>
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary btn-block btn-lg"
            disabled={loading || !email || !password}
            style={{ marginBottom: 14 }}
          >
            {loading ? (
              <>
                <div className="spinner"></div>
                Kirilmoqda...
              </>
            ) : (
              <>
                Kirish
                <span style={{ fontSize: 16 }}>→</span>
              </>
            )}
          </button>

          <div style={{ textAlign: 'center', fontSize: 13, color: '#7a6850' }}>
            <button
              type="button"
              onClick={() => { setResetMode(true); setError(null) }}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--leaf)',
                fontWeight: 500,
                cursor: 'pointer',
                fontSize: 13,
                fontFamily: 'var(--sans)',
                padding: 0,
              }}
            >
              Parolni unutdingizmi?
            </button>
          </div>
        </form>

        <div className="auth-divider">YOKI</div>

        <Link
          href="/signup"
          className="btn btn-soil btn-block btn-lg"
          style={{ textDecoration: 'none' }}
        >
          Yangi hisob ochish
        </Link>

        {/* Trust badges — endi kartochka ichida, pastda */}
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
            color: 'var(--clay)',
            background: 'rgba(26, 18, 8, 0.04)',
            padding: '5px 10px',
            borderRadius: 16,
            textTransform: 'uppercase',
            fontWeight: 600,
          }}>🌾 10,000+ fermerlar</div>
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
          }}>⚡ Kuchli AI</div>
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
          }}>🇺🇿 O'zbekiston</div>
        </div>
        {/* Sub-tagline at bottom of card */}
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
