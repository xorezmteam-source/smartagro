'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { translateAuthError } from '@/lib/auth-errors'
import { useLanguage, LanguageSwitcher } from '@/lib/i18n'
import FermerchiLogo from '@/components/FermerchiLogo'

export default function SignupPage() {
  const router = useRouter()
  const { t } = useLanguage()
  const supabase = createClient()

  const [signupMethod, setSignupMethod] = useState<'email' | 'telegram'>('telegram')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('+998 ')
  const [tgSent, setTgSent] = useState(false)
  const [tgCode, setTgCode] = useState('')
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

  const openTgBotSignup = () => {
    setError(null)
    window.open('https://t.me/SmartAgroUzBot?start=auth', '_blank', 'noopener,noreferrer')
    setTgSent(true)
    setInfo("@SmartAgroUzBot botiga o'tib «Telefon raqamimni yuborish» tugmasini bosing va kelgan 6 xonali kodni shu yerga kiriting!")
  }

  const verifyTgSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/auth/telegram-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, code: tgCode, fullName }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Kod xato')
      router.push('/')
      router.refresh()
    } catch (err: any) {
      setError(err.message)
      setLoading(false)
    }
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
              <FermerchiLogo size={28} />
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

              <div className="auth-tabs" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: 14 }}>
                <button
                  type="button"
                  className={'auth-tab' + (signupMethod === 'telegram' ? ' active' : '')}
                  onClick={() => { setSignupMethod('telegram'); setError(null); setInfo(null) }}
                >
                  ✈️ Telegram Bot (Bepul)
                </button>
                <button
                  type="button"
                  className={'auth-tab' + (signupMethod === 'email' ? ' active' : '')}
                  onClick={() => { setSignupMethod('email'); setError(null); setInfo(null) }}
                >
                  📧 Email bilan
                </button>
              </div>

              {info && (
                <div className="alert alert-info" style={{ marginBottom: 12 }}>
                  <div className="alert-icon">💡</div>
                  <div style={{ flex: 1 }}><div className="alert-text">{info}</div></div>
                </div>
              )}

              {signupMethod === 'telegram' ? (
                <div>
                  <div style={{ marginBottom: 13 }}>
                    <label className="input-label">Ismingiz</label>
                    <input
                      type="text"
                      className="input"
                      placeholder="Javohir aka"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      disabled={loading}
                    />
                  </div>
                  <div style={{ marginBottom: 13 }}>
                    <label className="input-label">Telefon raqamingiz</label>
                    <input
                      type="tel"
                      className="input"
                      placeholder="+998 90 123 45 67"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      disabled={loading}
                    />
                  </div>

                  {error && (
                    <div className="alert alert-danger" style={{ marginBottom: 14 }}>
                      <div className="alert-icon">⚠️</div>
                      <div style={{ flex: 1 }}><div className="alert-text">{error}</div></div>
                    </div>
                  )}

                  {!tgSent ? (
                    <button type="button" className="btn btn-primary btn-block btn-lg" onClick={openTgBotSignup} disabled={loading}>
                      ✈️ @SmartAgroUzBot ga o&apos;tib kod olish →
                    </button>
                  ) : (
                    <form onSubmit={verifyTgSignup}>
                      <div style={{ marginBottom: 12 }}>
                        <label className="input-label">Telegram bot bergan 6 xonali kod</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          className="input otp-input"
                          placeholder="• • • • • •"
                          value={tgCode}
                          onChange={(e) => setTgCode(e.target.value.replace(/\D/g, ''))}
                          autoFocus
                          required
                        />
                      </div>
                      <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading || tgCode.length < 6}>
                        {loading ? <div className="spinner" /> : 'Ro‘yxatdan o‘tib kirish →'}
                      </button>
                      <button type="button" className="btn btn-ghost btn-block btn-sm" style={{ marginTop: 8 }} onClick={openTgBotSignup}>
                        ✈️ Botni qayta ochish (@SmartAgroUzBot)
                      </button>
                    </form>
                  )}
                </div>
              ) : (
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
              )}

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
