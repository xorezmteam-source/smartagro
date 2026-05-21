'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { showToast } from '@/components/Toast'

const REGIONS = [
  'Toshkent shahar', 'Toshkent viloyati', 'Samarqand', 'Buxoro',
  'Andijon', "Farg'ona", 'Namangan', 'Qashqadaryo', 'Surxondaryo',
  'Xorazm', 'Jizzax', 'Sirdaryo', 'Navoiy', "Qoraqalpog'iston"
]

function ProfileContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const isReset = searchParams.get('reset') === 'true'

  const [user, setUser] = useState<any>(null)
  const [profile, setProfile] = useState<any>(null)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ full_name: '', location: '', phone: '' })
  const [stats, setStats] = useState({ diagnoses: 0, chats: 0, listings: 0 })
  const [saving, setSaving] = useState(false)
  const [diagnoses, setDiagnoses] = useState<any[]>([])

  // Password reset state
  const [showPasswordForm, setShowPasswordForm] = useState(isReset)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [showNewPwd, setShowNewPwd] = useState(false)

  const supabase = createClient()

  useEffect(() => {
    (async () => {
      const { data: { user: u } } = await supabase.auth.getUser()
      if (!u) {
        router.push('/login')
        return
      }
      setUser(u)

      const { data: p } = await supabase.from('profiles').select('*').eq('id', u.id).single()
      if (p) {
        setProfile(p)
        setForm({ full_name: p.full_name || '', location: p.location || '', phone: p.phone || '' })
      }

      const [diag, chats, listings] = await Promise.all([
        supabase.from('diagnoses').select('*', { count: 'exact', head: false }).eq('user_id', u.id).order('created_at', { ascending: false }).limit(5),
        supabase.from('chat_messages').select('*', { count: 'exact', head: true }).eq('user_id', u.id),
        supabase.from('marketplace_listings').select('*', { count: 'exact', head: true }).eq('user_id', u.id),
      ])
      setStats({
        diagnoses: diag.count || 0,
        chats: chats.count || 0,
        listings: listings.count || 0,
      })
      if (diag.data) setDiagnoses(diag.data)
    })()
  }, [router])

  const save = async () => {
    if (!user) return
    setSaving(true)
    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: form.full_name.trim() || 'Fermer',
        location: form.location.trim() || 'Toshkent viloyati',
        phone: form.phone.trim() || null,
      })
      .eq('id', user.id)

    if (error) {
      showToast('Xatolik: ' + error.message)
    } else {
      setProfile({ ...profile, ...form })
      setEditing(false)
      showToast("Saqlandi ✓")
    }
    setSaving(false)
  }

  const savePassword = async () => {
    if (newPassword.length < 6) {
      showToast('Parol kamida 6 ta belgi bo\'lishi kerak')
      return
    }
    if (newPassword !== confirmPassword) {
      showToast('Parollar mos kelmaydi')
      return
    }
    setPasswordSaving(true)
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    setPasswordSaving(false)
    if (error) {
      showToast('Xatolik: ' + error.message)
    } else {
      showToast('Parol yangilandi ✓')
      setShowPasswordForm(false)
      setNewPassword('')
      setConfirmPassword('')
      // Remove reset param from URL
      router.replace('/profile')
    }
  }

  const signOut = async () => {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  if (!user || !profile) {
    return (
      <div className="page" style={{ textAlign: 'center', padding: 60 }}>
        <div className="spinner-lg spinner" style={{ margin: '0 auto' }}></div>
      </div>
    )
  }

  return (
    <div className="page">
      <div style={{
        background: 'linear-gradient(135deg, var(--soil), var(--earth) 60%, var(--leaf))',
        borderRadius: 20,
        padding: 24,
        color: 'var(--cream)',
        marginTop: 18,
        marginBottom: 14,
        textAlign: 'center',
      }}>
        <div style={{
          width: 70, height: 70, borderRadius: '50%',
          background: 'linear-gradient(135deg, var(--leaf), var(--gold))',
          margin: '0 auto 12px',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 28, fontWeight: 700, color: '#fff', fontFamily: 'var(--font-fraunces), serif',
        }}>
          {(profile.full_name || 'F').charAt(0).toUpperCase()}
        </div>
        <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 22, fontWeight: 700, letterSpacing: -0.3 }}>
          {profile.full_name || 'Fermer'}
        </div>
        <div style={{ fontSize: 12, color: 'rgba(245,240,232,0.65)', marginTop: 3 }}>
          📍 {profile.location}
        </div>
        <div style={{
          display: 'inline-block',
          marginTop: 10,
          padding: '4px 12px',
          borderRadius: 8,
          background: 'rgba(134,239,172,0.18)',
          fontSize: 11,
          fontWeight: 600,
          color: 'var(--sprout)',
          letterSpacing: 0.5,
          textTransform: 'uppercase',
        }}>
          {profile.tier === 'premium' ? '⭐ Premium' : '🌱 Bepul tarif'}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 14 }}>
        {[
          { v: stats.diagnoses, l: 'Tashxis' },
          { v: stats.chats, l: 'Suhbat' },
          { v: stats.listings, l: "E'lon" },
        ].map((s, i) => (
          <div key={i} style={{
            background: 'var(--paper)',
            border: '1px solid rgba(26,18,8,0.07)',
            borderRadius: 12,
            padding: 12,
            textAlign: 'center',
          }}>
            <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 22, fontWeight: 700, color: 'var(--leaf)', lineHeight: 1 }}>{s.v}</div>
            <div style={{ fontSize: 11, color: '#7a6850', marginTop: 4 }}>{s.l}</div>
          </div>
        ))}
      </div>

      <div className="s-title">
        <h2>Sozlamalar</h2>
        <button className="btn btn-ghost btn-sm" onClick={() => setEditing(!editing)}>
          {editing ? 'Bekor' : '✏️ Tahrirlash'}
        </button>
      </div>

      {editing ? (
        <div className="task-card" style={{ display: 'block', padding: 16 }}>
          <div style={{ marginBottom: 12 }}>
            <label className="input-label">Ism</label>
            <input className="input" value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} />
          </div>
          <div style={{ marginBottom: 12 }}>
            <label className="input-label">Joylashuv</label>
            <select
              className="input"
              value={form.location}
              onChange={e => setForm({ ...form, location: e.target.value })}
            >
              {REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div style={{ marginBottom: 14 }}>
            <label className="input-label">Telefon</label>
            <input className="input" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="+998 ..." />
          </div>
          <button className="btn btn-primary btn-block" onClick={save} disabled={saving}>
            {saving ? <div className="spinner"></div> : 'Saqlash'}
          </button>
        </div>
      ) : (
        <>
          <div className="task-card">
            <div className="task-icon qa-i-green">📧</div>
            <div className="task-body">
              <div className="task-title">{user.email}</div>
              <div className="task-meta"><span>Email</span></div>
            </div>
          </div>
          {profile.phone && (
            <div className="task-card">
              <div className="task-icon qa-i-sky">📱</div>
              <div className="task-body">
                <div className="task-title">{profile.phone}</div>
                <div className="task-meta"><span>Telefon</span></div>
              </div>
            </div>
          )}
        </>
      )}

      {diagnoses.length > 0 && (
        <>
          <div className="s-title"><h2>So'nggi tashxislar</h2></div>
          {diagnoses.map(d => (
            <div key={d.id} className="task-card">
              <div className="task-icon qa-i-green">🌱</div>
              <div className="task-body">
                <div className="task-title">{d.disease_name}</div>
                <div className="task-meta">
                  <span className={'chip ' + (d.severity === 'high' ? 'chip-rust' : d.severity === 'moderate' ? 'chip-amber' : 'chip-green')}>
                    {Math.round((d.confidence || 0.85) * 100)}%
                  </span>
                  <span>{new Date(d.created_at).toLocaleDateString('uz-UZ')}</span>
                </div>
              </div>
            </div>
          ))}
        </>
      )}

      <div className="alert alert-info" style={{ marginTop: 18 }}>
        <div className="alert-icon">⭐</div>
        <div style={{ flex: 1 }}>
          <div className="alert-title">Premium tarif (tez kunda)</div>
          <div className="alert-text">Cheksiz tashxis, ovozli AI, SMS hisobotlar — 49,000 so'm/oy</div>
        </div>
      </div>

      {/* Password change section */}
      <div className="s-title" style={{ marginTop: 24 }}>
        <h2>Xavfsizlik</h2>
        <button className="btn btn-ghost btn-sm" onClick={() => setShowPasswordForm(!showPasswordForm)}>
          {showPasswordForm ? 'Bekor' : '🔑 Parol'}
        </button>
      </div>

      {showPasswordForm && (
        <div className="task-card" style={{ display: 'block', padding: 16, marginBottom: 12 }}>
          {isReset && (
            <div className="alert alert-success" style={{ marginBottom: 14 }}>
              <div className="alert-icon">✅</div>
              <div style={{ flex: 1 }}>
                <div className="alert-title">Yangi parol o'rnating</div>
                <div className="alert-text">Parolni tiklash havolasi tasdiqlandi. Yangi parol kiriting.</div>
              </div>
            </div>
          )}
          <div style={{ marginBottom: 12 }}>
            <label className="input-label">Yangi parol (kamida 6 belgi)</label>
            <div style={{ position: 'relative' }}>
              <input
                type={showNewPwd ? 'text' : 'password'}
                className="input"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                placeholder="••••••••"
                style={{ paddingRight: 50 }}
              />
              <button
                type="button"
                onClick={() => setShowNewPwd(!showNewPwd)}
                style={{
                  position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)',
                  background: 'rgba(26,18,8,0.05)', border: 'none', width: 36, height: 36,
                  borderRadius: 8, cursor: 'pointer', fontSize: 14,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                {showNewPwd ? '🙈' : '👁'}
              </button>
            </div>
          </div>
          <div style={{ marginBottom: 14 }}>
            <label className="input-label">Parolni tasdiqlang</label>
            <input
              type="password"
              className="input"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>
          {newPassword && confirmPassword && newPassword !== confirmPassword && (
            <div style={{ fontSize: 12, color: 'var(--danger)', marginBottom: 10 }}>
              ⚠️ Parollar mos kelmaydi
            </div>
          )}
          <button
            className="btn btn-primary btn-block"
            onClick={savePassword}
            disabled={passwordSaving || newPassword.length < 6 || newPassword !== confirmPassword}
          >
            {passwordSaving ? <div className="spinner"></div> : '🔑 Parolni yangilash'}
          </button>
        </div>
      )}

      <button className="btn btn-ghost btn-block btn-lg" onClick={signOut} style={{ marginTop: 12, color: 'var(--danger)' }}>
        🚪 Chiqish
      </button>

      <div style={{ textAlign: 'center', fontSize: 11, color: '#a89880', marginTop: 18 }}>
        Smart Agro AI v1.0 · INHA University Tashkent
      </div>
    </div>
  )
}

export default function ProfilePage() {
  return (
    <Suspense fallback={
      <div className="page" style={{ textAlign: 'center', padding: 60 }}>
        <div className="spinner-lg spinner" style={{ margin: '0 auto' }}></div>
      </div>
    }>
      <ProfileContent />
    </Suspense>
  )
}
