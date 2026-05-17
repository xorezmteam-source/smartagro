'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { PestReportModal } from '@/components/modals'
import { showToast } from '@/components/Toast'

const REGIONS_COORDS: Record<string, [number, number]> = {
  'Toshkent': [67, 40],
  'Samarqand': [55, 55],
  'Buxoro': [35, 50],
  'Andijon': [82, 48],
  "Farg'ona": [78, 52],
  'Namangan': [78, 42],
  'Qashqadaryo': [45, 65],
  'Surxondaryo': [55, 75],
  'Xorazm': [22, 35],
  'Jizzax': [55, 45],
  'Sirdaryo': [62, 45],
  'Navoiy': [42, 45],
  "Qoraqalpog'iston": [22, 25],
}

export default function CommunityPage() {
  const [tab, setTab] = useState<'pests' | 'group'>('pests')
  const [reports, setReports] = useState<any[]>([])
  const [groups, setGroups] = useState<any[]>([])
  const [members, setMembers] = useState<any[]>([])
  const [userId, setUserId] = useState<string | null>(null)
  const [selectedPin, setSelectedPin] = useState<any>(null)
  const [reportModal, setReportModal] = useState(false)

  const supabase = createClient()

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) setUserId(user.id)

      const [{ data: r }, { data: g }, { data: m }] = await Promise.all([
        supabase.from('pest_reports').select('*').order('created_at', { ascending: false }).limit(50),
        supabase.from('group_buys').select('*').order('created_at', { ascending: false }),
        supabase.from('group_buy_members').select('*'),
      ])
      if (r) setReports(r)
      if (g) setGroups(g)
      if (m) setMembers(m)
    })()
  }, [])

  const submitReport = async (data: any) => {
    if (!userId) {
      showToast("Avval tizimga kiring")
      return
    }
    const coords = REGIONS_COORDS[data.region] || [60, 50]
    const { data: inserted, error } = await supabase.from('pest_reports').insert({
      user_id: userId,
      pest_name: data.name,
      crop: data.crop,
      region: data.region,
      severity: data.severity,
      lat: coords[0],
      lng: coords[1],
    }).select().single()

    if (error) {
      showToast("Xatolik: " + error.message)
    } else if (inserted) {
      setReports([inserted, ...reports])
      showToast("Rahmat! Hisobotingiz hamjamiyatga ulashildi 🌍")
    }
  }

  const isJoined = (groupId: string) => members.some(m => m.group_id === groupId && m.user_id === userId)

  const toggleJoin = async (groupId: string) => {
    if (!userId) return
    const joined = isJoined(groupId)
    
    if (joined) {
      await supabase.from('group_buy_members').delete().match({ group_id: groupId, user_id: userId })
      setMembers(members.filter(m => !(m.group_id === groupId && m.user_id === userId)))
      // Decrement counter
      const g = groups.find(g => g.id === groupId)
      if (g) {
        await supabase.from('group_buys').update({ current_count: Math.max(0, g.current_count - 1) }).eq('id', groupId)
        setGroups(groups.map(x => x.id === groupId ? { ...x, current_count: Math.max(0, x.current_count - 1) } : x))
      }
    } else {
      await supabase.from('group_buy_members').insert({ group_id: groupId, user_id: userId })
      setMembers([...members, { group_id: groupId, user_id: userId }])
      const g = groups.find(g => g.id === groupId)
      if (g) {
        await supabase.from('group_buys').update({ current_count: g.current_count + 1 }).eq('id', groupId)
        setGroups(groups.map(x => x.id === groupId ? { ...x, current_count: x.current_count + 1 } : x))
      }
      showToast("Birlashtirildi! Maxsus chegirma faollashdi 🎉")
    }
  }

  return (
    <div className="page">
      <div className="market-tabs" style={{ marginTop: 18 }}>
        <button className={'mt-tab' + (tab === 'pests' ? ' active' : '')} onClick={() => setTab('pests')}>
          🐛 Zararkunandalar
        </button>
        <button className={'mt-tab' + (tab === 'group' ? ' active' : '')} onClick={() => setTab('group')}>
          🤝 Birga sotib olish
        </button>
      </div>

      {tab === 'pests' && (
        <>
          <div className="cmap-card">
            <div className="cmap-canvas">
              <div style={{
                position: 'absolute',
                inset: 0,
                background: 'radial-gradient(circle at 30% 40%, rgba(0,0,0,0.15) 0%, transparent 60%), radial-gradient(circle at 70% 60%, rgba(0,0,0,0.1) 0%, transparent 50%)',
                pointerEvents: 'none',
              }}></div>
              <div style={{
                position: 'absolute',
                top: 12, left: 12,
                background: 'rgba(0,0,0,0.4)',
                backdropFilter: 'blur(8px)',
                padding: '4px 10px',
                borderRadius: 8,
                fontSize: 10,
                color: '#fff',
                fontWeight: 600,
                letterSpacing: 0.5,
                textTransform: 'uppercase',
              }}>🇺🇿 O'zbekiston</div>
              {reports.map(p => (
                <div
                  key={p.id}
                  className={'cmap-pin pin-' + (p.severity === 'high' ? 'red' : p.severity === 'medium' ? 'amber' : 'green')}
                  style={{ left: p.lat + '%', top: p.lng + '%' }}
                  onClick={() => setSelectedPin(p)}
                ></div>
              ))}
            </div>
            <div style={{ padding: '14px 16px' }}>
              <h3 style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 17, fontWeight: 600, color: 'var(--soil)', marginBottom: 6 }}>
                Zararkunanda xaritasi
              </h3>
              <p style={{ fontSize: 13, color: '#7a6850', marginBottom: 10 }}>
                Fermerlar real-vaqtda hisobot beradi. Yaqin atrofda nima xavf borligini biling.
              </p>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 11, color: '#5a4a35' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <div style={{ width: 9, height: 9, borderRadius: '50%', background: '#dc2626' }}></div>
                  Yuqori
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <div style={{ width: 9, height: 9, borderRadius: '50%', background: '#f59e0b' }}></div>
                  O'rta
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <div style={{ width: 9, height: 9, borderRadius: '50%', background: '#16a34a' }}></div>
                  Past
                </span>
              </div>
              <button className="btn btn-primary btn-sm btn-block" style={{ marginTop: 12 }} onClick={() => setReportModal(true)}>
                + Hisobot berish
              </button>
            </div>
          </div>

          {selectedPin && (
            <div className="alert alert-warning">
              <div className="alert-icon">⚠️</div>
              <div style={{ flex: 1 }}>
                <div className="alert-title">{selectedPin.pest_name} — {selectedPin.region}</div>
                <div className="alert-text">
                  {selectedPin.crop} ekiniga ta'sir qilmoqda. Xavf: {selectedPin.severity === 'high' ? 'Yuqori' : selectedPin.severity === 'medium' ? "O'rta" : 'Past'}
                </div>
              </div>
            </div>
          )}

          <div className="s-title"><h2>So'nggi hisobotlar</h2></div>
          {reports.slice(0, 10).map(p => (
            <div key={p.id} className="task-card" onClick={() => setSelectedPin(p)} style={{ cursor: 'pointer' }}>
              <div className="task-icon" style={{ fontSize: 22, background: 'rgba(26,18,8,0.06)' }}>🐛</div>
              <div className="task-body">
                <div className="task-title">{p.pest_name}</div>
                <div className="task-meta">
                  <span>📍 {p.region} · {p.crop}</span>
                  <span className={'chip ' + (p.severity === 'high' ? 'chip-rust' : p.severity === 'medium' ? 'chip-amber' : 'chip-green')}>
                    {p.severity === 'high' ? 'Yuqori' : p.severity === 'medium' ? "O'rta" : 'Past'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </>
      )}

      {tab === 'group' && (
        <>
          <div className="alert alert-info" style={{ marginTop: 14 }}>
            <div className="alert-icon">💡</div>
            <div style={{ flex: 1 }}>
              <div className="alert-title">Birga ol — chegirma katta!</div>
              <div className="alert-text">Yetarli fermerlar to'planganda omborga olib kelinadi. Vositachi yo'q.</div>
            </div>
          </div>

          {groups.map(g => {
            const joined = isJoined(g.id)
            const full = g.status === 'full' || g.current_count >= g.target
            return (
              <div key={g.id} className={'gb-card' + (full ? ' full' : '')}>
                <div className="gb-header">
                  <div className="gb-title">{g.image_emoji} {g.title}</div>
                  {g.discount && <div className="gb-discount">-{g.discount}%</div>}
                </div>
                {g.description && <div className="gb-desc">{g.description}</div>}
                <div style={{ marginBottom: 10 }}>
                  <div className="gb-pbar">
                    <div className="gb-pfill" style={{ width: Math.min(100, g.current_count / g.target * 100) + '%' }}></div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#7a6850', marginTop: 5 }}>
                    <b style={{ color: 'var(--soil)' }}>{g.current_count}/{g.target} fermer</b>
                    {full ? <span className="chip chip-amber">To'ldi</span> : null}
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 11, color: '#7a6850' }}>NARX</div>
                    <div style={{ fontFamily: 'var(--font-fraunces), serif', fontWeight: 700, color: 'var(--leaf)', fontSize: 15 }}>
                      {g.price}
                    </div>
                  </div>
                  <button
                    className={'btn btn-sm ' + (joined ? 'btn-ghost' : full ? 'btn-ghost' : 'btn-primary')}
                    onClick={() => toggleJoin(g.id)}
                    disabled={full && !joined}
                  >
                    {joined ? 'Qo\'shildingiz ✓' : full ? 'Navbatda' : 'Qo\'shilish'}
                  </button>
                </div>
              </div>
            )
          })}
        </>
      )}

      {reportModal && (
        <PestReportModal onClose={() => setReportModal(false)} onSubmit={submitReport} />
      )}
    </div>
  )
}
