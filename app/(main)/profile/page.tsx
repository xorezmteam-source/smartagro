'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { showToast } from '@/components/Toast'

export default function ProfilePage() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [profile, setProfile] = useState<any>(null)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ full_name: '', location: '', phone: '' })
  const [stats, setStats] = useState({ diagnoses: 0, chats: 0, listings: 0 })
  const [saving, setSaving] = useState(false)
  const [diagnoses, setDiagnoses] = useState<any[]>([])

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
      {/* Profile hero with real farm photo */}
      <div className="profile-hero">
        <img
          src="https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=1200&q=90"
          alt="Farm"
          className="profile-hero-bg"
        />
        <div className="profile-hero-overlay" />
        <div className="profile-hero-content">
          <div style={{
            width:70, height:70, borderRadius:'50%',
            background:'linear-gradient(135deg, var(--leaf), var(--gold))',
            display:'flex', alignItems:'center', justifyContent:'center',
            fontSize:28, fontWeight:700, color:'#fff',
            fontFamily:'var(--font-fraunces), serif',
            boxShadow:'0 4px 20px rgba(0,0,0,0.3), 0 0 0 3px rgba(134,239,172,0.3)',
            marginBottom:12,
          }}>
            {(profile.full_name || 'F').charAt(0).toUpperCase()}
          </div>
          <div style={{ fontFamily:'var(--font-fraunces), serif', fontSize:22, fontWeight:700, color:'#fff', letterSpacing:-0.3 }}>
            {profile.full_name || 'Fermer'}
          </div>
          <div style={{ fontSize:12, color:'rgba(245,240,232,0.65)', marginTop:3 }}>
            📍 {profile.location}
          </div>
          <div style={{
            display:'inline-block', marginTop:10,
            padding:'4px 12px', borderRadius:8,
            background:'rgba(134,239,172,0.18)',
            fontSize:11, fontWeight:600, color:'var(--sprout)',
            letterSpacing:0.5, textTransform:'uppercase',
          }}>
            {profile.tier === 'premium' ? '⭐ Premium' : '🌱 Bepul tarif'}
          </div>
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
            <input className="input" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="Viloyat, tuman" />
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

      <button className="btn btn-ghost btn-block btn-lg" onClick={signOut} style={{ marginTop: 12, color: 'var(--danger)' }}>
        🚪 Chiqish
      </button>

      <div style={{ textAlign: 'center', fontSize: 11, color: '#a89880', marginTop: 18 }}>
        Smart Agro AI v1.0 · INHA University Tashkent
      </div>
    </div>
  )
}
