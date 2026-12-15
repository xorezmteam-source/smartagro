'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { translateAuthError } from '@/lib/auth-errors'
import { useLanguage, LanguageSwitcher } from '@/lib/i18n'

export default function SignupPage() {
  const router = useRouter()
  const { t } = useLanguage()
  const supabase = createClient()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const [needsVerification, setNeedsVerification] = useState(false)
  const [otpCode, setOtpCode] = useState('')
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setInfo(null)

    const cleanEmail = email.trim()
    const { data, error: err } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: { full_name: fullName.trim() || 'Fermer' },
      },
    })

    if (err) {
      setError(translateAuthError(err.message))
      setLoading(false)
      return
    }

    // Supabase returns identities: [] when an account already exists with this email
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      setError("Bu email allaqachon ro'yxatdan o'tgan. Kirish sahifasidan parol yoki Email kod bilan kiring.")
      setLoading(false)
      return
    }

    if (data.user && !data.session) {
      setNeedsVerification(true)
      setCooldown(60)
      setInfo(`${cleanEmail} manziliga tasdiqlash havolasi yuborildi. Xatdagi tugmani bosing (yoki kod kelgan bo'lsa quyiga kiriting).`)
      setLoading(false)
      return
    }

    router.push('/')
    router.refresh()
  }

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (otpCode.trim().length < 6) {
      setError('6 xonali kodni kiriting')
      return
    }
    setLoading(true)
    setError(null)

    const { error: err } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: otpCode.trim(),
      type: 'signup',
    })

    if (err) {
      setError(translateAuthError(err.message))
      setLoading(false)
      return
    }

    router.push('/')
    router.refresh()
  }

  const resendCode = async () => {
    setLoading(true)
    setError(null)
    setInfo(null)
    const { error: err } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    })
    setLoading(false)
    if (err) {
      setError(translateAuthError(err.message))
    } else {
      setCooldown(60)
      setInfo('Tasdiqlash xati va kodi qayta yuborildi! Spam/Promotions papkasini ham tekshiring.')
    }
  }

  return (
    <div className="auth-bg">
      <div className="auth-blob-1" />
      <div className="auth-blob-2" />
      <div className="auth-grid-bg" />

      <div className="auth-split">
        <div className="auth-showcase">
          <div className="live-pill" style={{ width: 'fit-content', marginBottom: 18 }}>
            <span className="live-dot" />
            Fermerchi AI Platforma
          </div>
          <h1 className="auth-hero-title">
            1 daqiqada <span>aqlli</span> fermer hisobini oching
          </h1>
          <p className="auth-hero-desc">
            Barg rasmi orqali kasallik tashxisi, Xorazm sho&apos;r yuvish hisoblagichi, +35% hosildorlik AI rejasi va Agro-Bozor — barchasi bitta tizimda.
          </p>
          <div className="auth-feature-grid">
            <div className="auth-feature-tile">
              <div className="aft-icon">📸</div>
              <div className="aft-title">Vision Skayner</div>
              <div className="aft-sub">20+ ekin kasalliklarini tezkor aniqlash</div>
            </div>
            <div className="auth-feature-tile">
              <div className="aft-icon">🌾</div>
              <div className="aft-title">Hosildorlik AI</div>
              <div className="aft-sub">NPK + sug&apos;orishdan maksimal foyda</div>
            </div>
          </div>
        </div>

        <div className="auth-card">
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
            <LanguageSwitcher />
          </div>
          <div className="auth-logo">
            <div className="auth-logo-mark">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path d="M12 3C7.2 3 4 6.7 4 11.2c0 4.4 3.5 7.8 8 9.8 4.5-2 8-5.4 8-9.8C20 6.7 16.8 3 12 3z" fill="url(#lgSign)" />
                <path d="M12 19V9M12 13l-3.5-3M12 15l3.5-3" stroke="#ecfdf5" strokeWidth="1.7" strokeLinecap="round" />
                <defs>
                  <linearGradient id="lgSign" x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#34d399" />
                    <stop offset="1" stopColor="#059669" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <div className="auth-logo-text">
              Fermer<span>chi</span> AI
            </div>
          </div>

          {needsVerification ? (
            <div>
              <div style={{ textAlign: 'center', marginBottom: 16 }}>
                <div style={{ fontSize: 44, marginBottom: 8 }}>📬</div>
                <h2 style={{ fontFamily: 'var(--serif)', fontSize: 22, fontWeight: 700, color: 'var(--soil)' }}>
                  Emailni tasdiqlang
                </h2>
                <p style={{ fontSize: 13, color: '#64748b', marginTop: 6, lineHeight: 1.5 }}>
                  <b style={{ color: 'var(--leaf)' }}>{email}</b> manziliga xat yuborildi. Havolani bosing yoki quyiga 6 xonali kodni kiriting:
                </p>
              </div>

              {info && (
                <div className="alert alert-info" style={{ marginBottom: 12 }}>
                  <div className="alert-icon">💡</div>
                  <div style={{ flex: 1 }}><div className="alert-text">{info}</div></div>
                </div>
              )}

              {error && (
                <div className="alert alert-danger" style={{ marginBottom: 12 }}>
                  <div className="alert-icon">⚠️</div>
                  <div style={{ flex: 1 }}><div className="alert-text">{error}</div></div>
                </div>
              )}

              <form onSubmit={verifyOtp}>
                <div style={{ marginBottom: 12 }}>
                  <label className="input-label">6 xonali tasdiqlash kodi</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className="input otp-input"
                    placeholder="• • • • • •"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading || otpCode.length < 6}>
                  {loading ? <div className="spinner" /> : 'Tasdiqlash va kirish →'}
                </button>
              </form>

              <button
                type="button"
                className="btn btn-ghost btn-block btn-sm"
                style={{ marginTop: 10 }}
                onClick={resendCode}
                disabled={loading || cooldown > 0}
              >
                {cooldown > 0 ? `Qayta yuborish (${cooldown}s)` : '🔄 Kod / xatni qayta yuborish'}
              </button>

              <button
                type="button"
                className="btn btn-ghost btn-block btn-sm"
                style={{ marginTop: 6 }}
                onClick={() => { setNeedsVerification(false); setError(null) }}
              >
                ← Emailni o&apos;zgartirish
              </button>
            </div>
          ) : (
            <>
              <div className="auth-sub">Yangi fermer hisobini yaratish</div>

              <form onSubmit={submit}>
                <div style={{ marginBottom: 13 }}>
                  <label className="input-label">Ismingiz</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Javohir aka"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>

                <div style={{ marginBottom: 13 }}>
                  <label className="input-label">Email manzil</label>
                  <input
                    type="email"
                    className="input"
                    placeholder="fermer@agro.uz"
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
                      style={{ paddingRight: 48 }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd(!showPwd)}
                      className="pwd-eye-btn"
                      aria-label="Parolni ko'rsatish"
                    >
                      {showPwd ? '🙈' : '👁'}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="alert alert-danger" style={{ marginBottom: 14 }}>
                    <div className="alert-icon">⚠️</div>
                    <div style={{ flex: 1 }}>
                      <div className="alert-title">Ro&apos;yxatdan o&apos;tish xatosi</div>
                      <div className="alert-text">{error}</div>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  className="btn btn-primary btn-block btn-lg"
                  disabled={loading || !email || !password || password.length < 6}
                >
                  {loading ? <div className="spinner" /> : t.auth.signupBtn}
                </button>
              </form>

              <div className="auth-divider">{t.auth.alreadyHave}</div>

              <Link href="/login" className="btn btn-ghost btn-block btn-lg" style={{ textDecoration: 'none' }}>
                {t.auth.loginBtn.replace(' →', '')}
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
