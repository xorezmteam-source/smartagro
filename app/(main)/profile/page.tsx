'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { showToast } from '@/components/Toast'
import { calculateCreditScore, calculateFarmerPoints } from '@/lib/agro-features'
import { PaymentModal } from '@/components/modals'

const REGIONS = [
  'Xorazm', 'Toshkent shahar', 'Toshkent viloyati', 'Samarqand', 'Buxoro',
  'Andijon', "Farg'ona", 'Namangan', 'Qashqadaryo', 'Surxondaryo',
  'Jizzax', 'Sirdaryo', 'Navoiy', "Qoraqalpog'iston",
]

export default function ProfilePage() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [profile, setProfile] = useState<any>(null)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ full_name: '', location: '', phone: '' })
  const [stats, setStats] = useState({ diagnoses: 0, chats: 0, listings: 0, pestReports: 0 })
  const [saving, setSaving] = useState(false)
  const [diagnoses, setDiagnoses] = useState<any[]>([])
  const [payOpen, setPayOpen] = useState(false)

  const supabase = createClient()

  useEffect(() => {
    ;(async () => {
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

      const [diag, chats, listings, pests] = await Promise.all([
        supabase.from('diagnoses').select('*', { count: 'exact', head: false }).eq('user_id', u.id).order('created_at', { ascending: false }).limit(5),
        supabase.from('chat_messages').select('*', { count: 'exact', head: true }).eq('user_id', u.id),
        supabase.from('marketplace_listings').select('*', { count: 'exact', head: true }).eq('user_id', u.id),
        supabase.from('pest_reports').select('*', { count: 'exact', head: true }).eq('user_id', u.id),
      ])
      setStats({
        diagnoses: diag.count || 0,
        chats: chats.count || 0,
        listings: listings.count || 0,
        pestReports: pests.count || 0,
      })
      if (diag.data) setDiagnoses(diag.data)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      showToast('Saqlandi ✓')
    }
    setSaving(false)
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

  const credit = calculateCreditScore({
    diagnoses: stats.diagnoses,
    chats: stats.chats,
    listings: stats.listings,
    pestReports: stats.pestReports,
    hasPhone: Boolean(profile.phone),
    hasLocation: Boolean(profile.location),
  })
  const gamification = calculateFarmerPoints(stats)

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
        <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap', marginTop: 10 }}>
          <span style={{
            padding: '4px 10px', borderRadius: 8, background: 'rgba(134,239,172,0.18)',
            fontSize: 11, fontWeight: 600, color: 'var(--sprout)',
          }}>
            {gamification.level} · {gamification.points} ball
          </span>
        </div>
      </div>

      {/* Agro-Kredit Skoring kartasi */}
      <div style={{
        background: 'var(--paper)',
        border: '1px solid rgba(16,185,129,0.22)',
        borderRadius: 18,
        padding: 16,
        marginBottom: 14,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <div>
            <div style={{ fontSize: 10.5, fontFamily: 'var(--mono)', color: 'var(--leaf)', fontWeight: 700, textTransform: 'uppercase' }}>
              🏦 Agro-Kredit Skoring
            </div>
            <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 26, fontWeight: 700, color: 'var(--soil)' }}>
              {credit.score} <span style={{ fontSize: 13, color: '#7a6850' }}>/ 1000</span>
            </div>
          </div>
          <div style={{
            width: 52, height: 52, borderRadius: 14,
            background: 'linear-gradient(135deg, var(--leaf), var(--moss))',
            color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: 'var(--font-fraunces), serif', fontSize: 22, fontWeight: 700,
          }}>
            {credit.grade}
          </div>
        </div>

        <div style={{ height: 8, borderRadius: 99, background: 'rgba(26,18,8,0.08)', overflow: 'hidden', marginBottom: 10 }}>
          <div style={{ width: `${credit.score / 10}%`, height: '100%', background: 'linear-gradient(90deg, var(--amber), var(--leaf))' }} />
        </div>

        <div style={{ fontSize: 12.5, color: '#3d2d1a', marginBottom: 10 }}>
          Taxminiy mikrokredit limiti: <b>{credit.maxLoanUzs}</b> ({credit.interestHint})
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 10 }}>
          {credit.factors.map((f) => (
            <div key={f.label} style={{ background: 'rgba(26,18,8,0.04)', borderRadius: 8, padding: '6px 8px', fontSize: 11 }}>
              <div style={{ color: '#7a6850' }}>{f.label}</div>
              <div style={{ fontWeight: 700, color: 'var(--soil)' }}>{f.points}/{f.max}</div>
            </div>
          ))}
        </div>

        <div style={{ fontSize: 11.5, color: 'var(--leaf)', fontWeight: 600 }}>
          💡 Keyingi qadam: {credit.nextStep}
        </div>
      </div>

      {/* SmartAgro Pro (Payme / Click) */}
      <div className="ai-cockpit" style={{ marginBottom: 14, height: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <div className="live-pill" style={{ marginBottom: 8 }}>💎 SMARTAGRO PRO</div>
            <div style={{ fontFamily: 'var(--serif)', fontSize: 19, fontWeight: 700 }}>
              Cheksiz Vision AI va Hosil Prognozi
            </div>
            <div style={{ fontSize: 12.5, color: 'rgba(248,250,252,0.75)', marginTop: 3 }}>
              29,000 so&apos;m/oy · Payme yoki Click bilan 1-bosishda ulanish ({profile.plan === 'pro' ? '✅ Pro faol' : 'Bepul tarif'})
            </div>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => setPayOpen(true)}>
            💳 Payme / Click
          </button>
        </div>
      </div>
      {payOpen && <PaymentModal onClose={() => setPayOpen(false)} />}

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
            <input className="input" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </div>
          <div style={{ marginBottom: 12 }}>
            <label className="input-label">Hudud (Xorazm rejimi uchun Xorazm tanlang)</label>
            <select className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })}>
              {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div style={{ marginBottom: 14 }}>
            <label className="input-label">Telefon (+100 skoring ball)</label>
            <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+998 ..." />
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
          {diagnoses.map((d) => (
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

      <button className="btn btn-ghost btn-block btn-lg" onClick={signOut} style={{ marginTop: 12, color: 'var(--danger)' }}>
        🚪 Chiqish
      </button>

      <div style={{ textAlign: 'center', fontSize: 11, color: '#a89880', marginTop: 18 }}>
        Smart Agro AI v2.0 Maximum · INHA University Tashkent
      </div>
    </div>
  )
}
