'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { translateAuthError } from '@/lib/auth-errors'

type AuthMode = 'password' | 'otp' | 'forgot'

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()

  const [mode, setMode] = useState<AuthMode>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)

  const [otpSent, setOtpSent] = useState(false)
  const [recoverySent, setRecoverySent] = useState(false)
  const [recoveryVerified, setRecoveryVerified] = useState(false)
  const [needsConfirm, setNeedsConfirm] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const switchMode = (next: AuthMode) => {
    setMode(next)
    setError(null)
    setInfo(null)
    setOtpSent(false)
    setRecoverySent(false)
    setRecoveryVerified(false)
    setNeedsConfirm(false)
    setOtpCode('')
  }

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setInfo(null)
    setNeedsConfirm(false)

    const { error: err } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    if (err) {
      setError(translateAuthError(err.message))
      if (err.message.toLowerCase().includes('email not confirmed')) {
        setNeedsConfirm(true)
      }
      setLoading(false)
      return
    }

    router.push('/')
    router.refresh()
  }

  const sendEmailOtp = async () => {
    if (!email.trim()) {
      setError('Avval email manzilingizni kiriting')
      return
    }
    setLoading(true)
    setError(null)
    setInfo(null)

    const { error: err } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        shouldCreateUser: true,
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    setLoading(false)
    if (err) {
      setError(translateAuthError(err.message))
      return
    }

    setOtpSent(true)
    setCooldown(60)
    setInfo(`${email.trim()} manziliga kirish kodi va havola yuborildi. Spam papkasini ham tekshiring.`)
  }

  const verifyEmailOtp = async (e: React.FormEvent) => {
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
      type: needsConfirm ? 'signup' : 'email',
    })

    if (err) {
      setError(translateAuthError(err.message))
      setLoading(false)
      return
    }

    router.push('/')
    router.refresh()
  }

  const resendSignupVerification = async () => {
    if (!email.trim()) return
    setLoading(true)
    setError(null)
    const { error: err } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    })
    setLoading(false)
    if (err) {
      setError(translateAuthError(err.message))
    } else {
      setOtpSent(true)
      setCooldown(60)
      setInfo('Tasdiqlash kodi/havolasi qayta yuborildi!')
    }
  }

  const sendRecoveryEmail = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!email.trim()) {
      setError('Email manzilingizni kiriting')
      return
    }
    setLoading(true)
    setError(null)
    setInfo(null)

    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    })

    setLoading(false)
    if (err) {
      setError(translateAuthError(err.message))
      return
    }

    setRecoverySent(true)
    setCooldown(60)
    setInfo(`${email.trim()} manziliga tiklash havolasi va 6 xonali kod yuborildi.`)
  }

  const verifyRecoveryOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const { error: err } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: otpCode.trim(),
      type: 'recovery',
    })

    setLoading(false)
    if (err) {
      setError(translateAuthError(err.message))
      return
    }

    setRecoveryVerified(true)
    setInfo('Kod tasdiqlandi! Endi yangi parolingizni kiriting.')
  }

  const saveNewPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword.length < 6) {
      setError("Parol kamida 6 ta belgidan iborat bo'lishi kerak")
      return
    }
    setLoading(true)
    setError(null)
    const { error: err } = await supabase.auth.updateUser({ password: newPassword })
    if (err) {
      setError(translateAuthError(err.message))
      setLoading(false)
      return
    }
    router.push('/')
    router.refresh()
  }

  return (
    <div className="auth-bg">
      <div className="auth-blob-1" />
      <div className="auth-blob-2" />
      <div className="auth-grid-bg" />

      <div className="auth-split">
        {/* Left: Modern 2026 showcase panel */}
        <div className="auth-showcase">
          <div className="live-pill" style={{ width: 'fit-content', marginBottom: 18 }}>
            <span className="live-dot" />
            SmartAgro Vision AI · 2026
          </div>
          <h1 className="auth-hero-title">
            Dalangiz uchun <span>yangi avlod</span> AI agronom
          </h1>
          <p className="auth-hero-desc">
            Barg rasmini yuklang — lokal Vision AI kasallikni aniqlaydi, aniq preparat dozasini beradi va hosildorlikni +35% gacha oshirish rejasini tuzadi.
          </p>

          <div className="auth-feature-grid">
            <div className="auth-feature-tile">
              <div className="aft-icon">🔬</div>
              <div className="aft-title">Vision Tashxis</div>
              <div className="aft-sub">Rasm piksellaridan kasallikni aniqlash</div>
            </div>
            <div className="auth-feature-tile">
              <div className="aft-icon">📈</div>
              <div className="aft-title">+35% Hosildorlik</div>
              <div className="aft-sub">NPK + FAO-56 tomchilatib sug&apos;orish</div>
            </div>
            <div className="auth-feature-tile">
              <div className="aft-icon">🛰️</div>
              <div className="aft-title">Epidemiya Radari</div>
              <div className="aft-sub">Xorazm va O&apos;zbekiston real monitoringi</div>
            </div>
            <div className="auth-feature-tile">
              <div className="aft-icon">💧</div>
              <div className="aft-title">Sho&apos;r &amp; Ob-havo</div>
              <div className="aft-sub">16 kunlik Open-Meteo va EC kalkulyator</div>
            </div>
          </div>
        </div>

        {/* Right: Clean Glass Auth Card */}
        <div className="auth-card">
          <div className="auth-logo">
            <div className="auth-logo-mark">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path d="M12 3C7.2 3 4 6.7 4 11.2c0 4.4 3.5 7.8 8 9.8 4.5-2 8-5.4 8-9.8C20 6.7 16.8 3 12 3z" fill="url(#lgAuth)" />
                <path d="M12 19V9M12 13l-3.5-3M12 15l3.5-3" stroke="#ecfdf5" strokeWidth="1.7" strokeLinecap="round" />
                <defs>
                  <linearGradient id="lgAuth" x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#34d399" />
                    <stop offset="1" stopColor="#059669" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <div className="auth-logo-text">
              Smart<span>Agro</span> AI
            </div>
          </div>

          {/* Segmented Mode Switch */}
          <div className="auth-tabs" role="tablist">
            <button type="button" className={'auth-tab' + (mode === 'password' ? ' active' : '')} onClick={() => switchMode('password')}>
              🔑 Parol
            </button>
            <button type="button" className={'auth-tab' + (mode === 'otp' ? ' active' : '')} onClick={() => switchMode('otp')}>
              ✉️ Email kod
            </button>
            <button type="button" className={'auth-tab' + (mode === 'forgot' ? ' active' : '')} onClick={() => switchMode('forgot')}>
              🔄 Tiklash
            </button>
          </div>

          {info && (
            <div className="alert alert-info" style={{ marginBottom: 14 }}>
              <div className="alert-icon">📬</div>
              <div style={{ flex: 1 }}>
                <div className="alert-text">{info}</div>
              </div>
            </div>
          )}

          {error && (
            <div className="alert alert-danger" style={{ marginBottom: 14 }}>
              <div className="alert-icon">⚠️</div>
              <div style={{ flex: 1 }}>
                <div className="alert-title">Diqqat</div>
                <div className="alert-text">{error}</div>
              </div>
            </div>
          )}

          {/* MODE 1: PASSWORD LOGIN */}
          {mode === 'password' && (
            <form onSubmit={handlePasswordLogin}>
              <div style={{ marginBottom: 14 }}>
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
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label className="input-label" style={{ marginBottom: 0 }}>Parol</label>
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    style={{ background: 'none', border: 'none', color: 'var(--leaf)', fontSize: 12, fontWeight: 600, cursor: 'pointer', padding: 0 }}
                  >
                    Parolni unutdingizmi?
                  </button>
                </div>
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

              {needsConfirm && (
                <div style={{ marginBottom: 14, padding: 12, borderRadius: 12, background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.22)' }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--soil)', marginBottom: 8 }}>
                    Emailingiz tasdiqlanmagan:
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm btn-block"
                    onClick={resendSignupVerification}
                    disabled={loading || cooldown > 0}
                  >
                    {cooldown > 0 ? `Qayta yuborish (${cooldown}s)` : '📩 Tasdiqlash xati / kodini yuborish'}
                  </button>
                  {otpSent && (
                    <div style={{ marginTop: 10, display: 'flex', gap: 6 }}>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        className="input"
                        placeholder="6 xonali kod"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      />
                      <button type="button" className="btn btn-soil btn-sm" onClick={verifyEmailOtp} disabled={loading}>
                        Tasdiqlash
                      </button>
                    </div>
                  )}
                </div>
              )}

              <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading || !email || !password}>
                {loading ? <div className="spinner" /> : 'Tizimga kirish →'}
              </button>
            </form>
          )}

          {/* MODE 2: EMAIL OTP LOGIN */}
          {mode === 'otp' && (
            <div>
              <div style={{ marginBottom: 14 }}>
                <label className="input-label">Email manzil</label>
                <input
                  type="email"
                  className="input"
                  placeholder="fermer@agro.uz"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                />
              </div>

              {!otpSent ? (
                <button type="button" className="btn btn-primary btn-block btn-lg" onClick={sendEmailOtp} disabled={loading || !email.trim()}>
                  {loading ? <div className="spinner" /> : '📩 Emailga kod yuborish'}
                </button>
              ) : (
                <form onSubmit={verifyEmailOtp}>
                  <div style={{ marginBottom: 14 }}>
                    <label className="input-label">6 xonali tasdiqlash kodi</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      className="input otp-input"
                      placeholder="• • • • • •"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      autoFocus
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading || otpCode.length < 6}>
                    {loading ? <div className="spinner" /> : 'Kodni tasdiqlab kirish →'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-block btn-sm"
                    style={{ marginTop: 8 }}
                    onClick={sendEmailOtp}
                    disabled={loading || cooldown > 0}
                  >
                    {cooldown > 0 ? `Qayta yuborish (${cooldown}s)` : '🔄 Kodni qayta yuborish'}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* MODE 3: FORGOT PASSWORD */}
          {mode === 'forgot' && (
            <div>
              {!recoverySent ? (
                <form onSubmit={sendRecoveryEmail}>
                  <div style={{ marginBottom: 14 }}>
                    <label className="input-label">Ro&apos;yxatdan o&apos;tgan email</label>
                    <input
                      type="email"
                      className="input"
                      placeholder="fermer@agro.uz"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      disabled={loading}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading || !email.trim()}>
                    {loading ? <div className="spinner" /> : '🔐 Tiklash kodi / havolani yuborish'}
                  </button>
                </form>
              ) : !recoveryVerified ? (
                <form onSubmit={verifyRecoveryOtp}>
                  <div style={{ marginBottom: 14 }}>
                    <label className="input-label">Emailga kelgan 6 xonali kod (yoki xatdagi linkni bosing)</label>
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
                    {loading ? <div className="spinner" /> : 'Kodni tasdiqlash →'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-block btn-sm"
                    style={{ marginTop: 8 }}
                    onClick={() => sendRecoveryEmail()}
                    disabled={loading || cooldown > 0}
                  >
                    {cooldown > 0 ? `Qayta yuborish (${cooldown}s)` : '🔄 Xat / kodni qayta yuborish'}
                  </button>
                </form>
              ) : (
                <form onSubmit={saveNewPassword}>
                  <div style={{ marginBottom: 14 }}>
                    <label className="input-label">Yangi parol (kamida 6 belgi)</label>
                    <input
                      type="password"
                      className="input"
                      placeholder="••••••••"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      minLength={6}
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading || newPassword.length < 6}>
                    {loading ? <div className="spinner" /> : 'Yangi parolni saqlash →'}
                  </button>
                </form>
              )}
            </div>
          )}

          <div className="auth-divider">YOKI</div>

          <Link href="/signup" className="btn btn-soil btn-block btn-lg" style={{ textDecoration: 'none' }}>
            Yangi hisob ochish (Bepul)
          </Link>
        </div>
      </div>
    </div>
  )
}
