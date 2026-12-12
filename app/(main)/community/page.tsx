'use client'

import { useState, useEffect, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { PestReportModal } from '@/components/modals'
import { showToast } from '@/components/Toast'
import { loadLocationCache, distanceKm } from '@/lib/geolocation'
import { calculateFarmerPoints } from '@/lib/agro-features'

const REGIONS_COORDS: Record<string, [number, number]> = {
  Toshkent: [67, 40],
  Samarqand: [55, 55],
  Buxoro: [35, 50],
  Andijon: [82, 48],
  "Farg'ona": [78, 52],
  Namangan: [78, 42],
  Qashqadaryo: [45, 65],
  Surxondaryo: [55, 75],
  Xorazm: [22, 35],
  Jizzax: [55, 45],
  Sirdaryo: [62, 45],
  Navoiy: [42, 45],
  "Qoraqalpog'iston": [22, 25],
}

const REGIONS_GPS: Record<string, [number, number]> = {
  Toshkent: [41.31, 69.24],
  Samarqand: [39.65, 66.96],
  Buxoro: [39.77, 64.46],
  Andijon: [40.78, 72.34],
  "Farg'ona": [40.39, 71.79],
  Namangan: [41.0, 71.67],
  Qashqadaryo: [38.86, 65.79],
  Surxondaryo: [37.94, 67.57],
  Xorazm: [41.55, 60.63],
  Jizzax: [40.12, 67.84],
  Sirdaryo: [40.38, 68.7],
  Navoiy: [40.08, 65.38],
  "Qoraqalpog'iston": [42.45, 59.61],
}

export default function CommunityPage() {
  const [tab, setTab] = useState<'pests' | 'group' | 'rank'>('pests')
  const [reports, setReports] = useState<any[]>([])
  const [groups, setGroups] = useState<any[]>([])
  const [members, setMembers] = useState<any[]>([])
  const [userId, setUserId] = useState<string | null>(null)
  const [userLat, setUserLat] = useState<number | null>(null)
  const [userLng, setUserLng] = useState<number | null>(null)
  const [userRegion, setUserRegion] = useState<string>('Toshkent')
  const [selectedPin, setSelectedPin] = useState<any>(null)
  const [reportModal, setReportModal] = useState(false)
  const [myStats, setMyStats] = useState({ diagnoses: 0, chats: 0, listings: 0, pestReports: 0 })

  const supabase = createClient()

  useEffect(() => {
    const cache = loadLocationCache()
    if (cache) {
      setUserLat(cache.latitude)
      setUserLng(cache.longitude)
      setUserRegion(cache.region || 'Toshkent')
    }

    ;(async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        setUserId(user.id)
        const [dC, cC, lC, pC] = await Promise.all([
          supabase.from('diagnoses').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
          supabase.from('chat_messages').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
          supabase.from('marketplace_listings').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
          supabase.from('pest_reports').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
        ])
        setMyStats({
          diagnoses: dC.count || 0,
          chats: cC.count || 0,
          listings: lC.count || 0,
          pestReports: pC.count || 0,
        })
      }

      const [{ data: r }, { data: g }, { data: m }] = await Promise.all([
        supabase.from('pest_reports').select('*').order('created_at', { ascending: false }).limit(50),
        supabase.from('group_buys').select('*').order('created_at', { ascending: false }),
        supabase.from('group_buy_members').select('*'),
      ])
      if (r) setReports(r)
      if (g) setGroups(g)
      if (m) setMembers(m)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const reportsWithDistance = reports.map((p) => {
    let distance = null
    if (userLat && userLng) {
      const coords = REGIONS_GPS[p.region]
      if (coords) {
        distance = distanceKm(userLat, userLng, coords[0], coords[1])
      }
    }
    return { ...p, distance }
  })

  // Epidemiya Radari: hududlar bo'yicha klasterlar
  const outbreaks = useMemo(() => {
    const counts: Record<string, { region: string; count: number; topPest: string }> = {}
    reports.forEach((r) => {
      const reg = r.region || 'Toshkent'
      if (!counts[reg]) counts[reg] = { region: reg, count: 0, topPest: r.pest_name }
      counts[reg].count += 1
    })
    return Object.values(counts)
      .filter((x) => x.count >= 2)
      .sort((a, b) => b.count - a.count)
  }, [reports])

  const nearbyDangers = reportsWithDistance
    .filter((p) => p.distance !== null && p.distance < 200 && p.severity === 'high')
    .slice(0, 3)

  const submitReport = async (data: any) => {
    if (!userId) {
      showToast('Avval tizimga kiring')
      return
    }
    const coords = REGIONS_COORDS[data.region] || [60, 50]
    const { data: inserted, error } = await supabase
      .from('pest_reports')
      .insert({
        user_id: userId,
        pest_name: data.name,
        crop: data.crop,
        region: data.region,
        severity: data.severity,
        lat: coords[0],
        lng: coords[1],
      })
      .select()
      .single()

    if (error) {
      showToast('Xatolik: ' + error.message)
    } else if (inserted) {
      setReports([inserted, ...reports])
      setMyStats((s) => ({ ...s, pestReports: s.pestReports + 1 }))
      showToast('Rahmat! Hisobotingiz Epidemiya Radariga qo\'shildi (+30 ball) 🌍')
    }
  }

  const isJoined = (groupId: string) => members.some((m) => m.group_id === groupId && m.user_id === userId)

  const toggleJoin = async (groupId: string) => {
    if (!userId) return
    const joined = isJoined(groupId)

    if (joined) {
      await supabase.from('group_buy_members').delete().match({ group_id: groupId, user_id: userId })
      setMembers(members.filter((m) => !(m.group_id === groupId && m.user_id === userId)))
      const g = groups.find((x) => x.id === groupId)
      if (g) {
        await supabase.from('group_buys').update({ current_count: Math.max(0, g.current_count - 1) }).eq('id', groupId)
        setGroups(groups.map((x) => (x.id === groupId ? { ...x, current_count: Math.max(0, x.current_count - 1) } : x)))
      }
    } else {
      await supabase.from('group_buy_members').insert({ group_id: groupId, user_id: userId })
      setMembers([...members, { group_id: groupId, user_id: userId }])
      const g = groups.find((x) => x.id === groupId)
      if (g) {
        await supabase.from('group_buys').update({ current_count: g.current_count + 1 }).eq('id', groupId)
        setGroups(groups.map((x) => (x.id === groupId ? { ...x, current_count: x.current_count + 1 } : x)))
      }
      showToast('Birlashtirildi! Maxsus chegirma faollashdi 🎉')
    }
  }

  const farmerRank = calculateFarmerPoints(myStats)

  const regionalLeaderboard = useMemo(() => {
    const base = [
      { region: 'Xorazm', activeFarmers: 42, points: 1840 },
      { region: "Farg'ona", activeFarmers: 38, points: 1620 },
      { region: 'Samarqand', activeFarmers: 31, points: 1410 },
      { region: 'Toshkent', activeFarmers: 29, points: 1350 },
      { region: 'Andijon', activeFarmers: 24, points: 1120 },
    ]
    return base
      .map((row) =>
        userRegion.toLowerCase().includes(row.region.toLowerCase())
          ? { ...row, points: row.points + farmerRank.points, isMine: true }
          : { ...row, isMine: false }
      )
      .sort((a, b) => b.points - a.points)
  }, [userRegion, farmerRank.points])

  return (
    <div className="page">
      <div className="market-tabs" style={{ marginTop: 18 }}>
        <button className={'mt-tab' + (tab === 'pests' ? ' active' : '')} onClick={() => setTab('pests')}>
          📡 Radar
        </button>
        <button className={'mt-tab' + (tab === 'group' ? ' active' : '')} onClick={() => setTab('group')}>
          🤝 Birga ol
        </button>
        <button className={'mt-tab' + (tab === 'rank' ? ' active' : '')} onClick={() => setTab('rank')}>
          🏆 Reyting
        </button>
      </div>

      {tab === 'pests' && (
        <>
          {outbreaks.length > 0 && (
            <div className="alert alert-danger" style={{ marginTop: 14 }}>
              <div className="alert-icon">🚨</div>
              <div style={{ flex: 1 }}>
                <div className="alert-title">Epidemiya Radari: {outbreaks[0].region}</div>
                <div className="alert-text">
                  {outbreaks[0].count} ta fermer "{outbreaks[0].topPest}" haqida xabar berdi — qo'shni dalalarni himoya qiling!
                </div>
              </div>
            </div>
          )}

          {nearbyDangers.length > 0 && (
            <div className="alert alert-warning" style={{ marginTop: 10 }}>
              <div className="alert-icon">⚠️</div>
              <div style={{ flex: 1 }}>
                <div className="alert-title">Yaqinda yuqori xavf!</div>
                <div className="alert-text">
                  {nearbyDangers[0].pest_name} — {nearbyDangers[0].region} ({Math.round(nearbyDangers[0].distance)} km uzoq).
                </div>
              </div>
            </div>
          )}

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
                background: 'rgba(0,0,0,0.45)',
                backdropFilter: 'blur(8px)',
                padding: '4px 10px',
                borderRadius: 8,
                fontSize: 10,
                color: '#fff',
                fontWeight: 600,
                letterSpacing: 0.5,
                textTransform: 'uppercase',
              }}>🇺🇿 {userRegion} · {reports.length} signal</div>

              {outbreaks.map((ob) => {
                const coords = REGIONS_COORDS[ob.region] || [50, 50]
                return (
                  <div
                    key={`radar-${ob.region}`}
                    style={{
                      position: 'absolute',
                      left: coords[0] + '%',
                      top: coords[1] + '%',
                      width: 38,
                      height: 38,
                      transform: 'translate(-50%, -50%)',
                      borderRadius: '50%',
                      border: '2px solid rgba(220,38,38,0.65)',
                      background: 'rgba(220,38,38,0.16)',
                      pointerEvents: 'none',
                    }}
                  />
                )
              })}

              {reports.map((p) => (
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
                Kasallik Xaritasi (Epidemiya Radari)
              </h3>
              <p style={{ fontSize: 13, color: '#7a6850', marginBottom: 10 }}>
                Har bir AI tashxis va hisobot anonim ravishda xaritaga tushadi va qo'shni fermerlarni ogohlantiradi.
              </p>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 11, color: '#5a4a35' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <div style={{ width: 9, height: 9, borderRadius: '50%', background: '#dc2626' }}></div>Yuqori
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <div style={{ width: 9, height: 9, borderRadius: '50%', background: '#f59e0b' }}></div>O'rta
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <div style={{ width: 9, height: 9, borderRadius: '50%', background: '#16a34a' }}></div>Past
                </span>
              </div>
              <button className="btn btn-primary btn-sm btn-block" style={{ marginTop: 12 }} onClick={() => setReportModal(true)}>
                + Hisobot berish (+30 ball)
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
                  {selectedPin.distance !== null && ` · ${Math.round(selectedPin.distance)} km uzoq`}
                </div>
              </div>
            </div>
          )}

          <div className="s-title"><h2>So'nggi hisobotlar</h2></div>
          {reportsWithDistance.slice(0, 10).map((p) => (
            <div key={p.id} className="task-card" onClick={() => setSelectedPin(p)} style={{ cursor: 'pointer' }}>
              <div className="task-icon" style={{ fontSize: 22, background: 'rgba(26,18,8,0.06)' }}>🐛</div>
              <div className="task-body">
                <div className="task-title">{p.pest_name}</div>
                <div className="task-meta">
                  <span>📍 {p.region} · {p.crop}</span>
                  {p.distance !== null && p.distance < 200 && <span className="chip chip-amber">📏 {Math.round(p.distance)} km</span>}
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

          {groups.map((g) => {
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
                    <div className="gb-pfill" style={{ width: Math.min(100, (g.current_count / g.target) * 100) + '%' }}></div>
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
                    {joined ? "Qo'shildingiz ✓" : full ? 'Navbatda' : "Qo'shilish"}
                  </button>
                </div>
              </div>
            )
          })}
        </>
      )}

      {tab === 'rank' && (
        <>
          <div style={{
            background: 'linear-gradient(135deg, var(--soil), var(--earth) 60%, var(--leaf))',
            borderRadius: 20,
            padding: 20,
            color: 'var(--cream)',
            marginTop: 14,
            marginBottom: 14,
          }}>
            <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.8, color: 'var(--sprout)' }}>
              Sizning Agro Darajangiz
            </div>
            <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 28, fontWeight: 700, marginTop: 4 }}>
              {farmerRank.level}
            </div>
            <div style={{ fontSize: 14, color: 'rgba(245,240,232,0.85)', marginTop: 4 }}>
              Jami ball: <b>{farmerRank.points}</b> · Tashxis +25, Radar +30, Bozor +35
            </div>
          </div>

          <div className="s-title"><h2>Tumanlar & "Oy Fermeri" reytingi</h2></div>
          {regionalLeaderboard.map((row, idx) => (
            <div
              key={row.region}
              className="task-card"
              style={{
                border: row.isMine ? '1.5px solid var(--leaf)' : undefined,
                background: row.isMine ? 'rgba(45,106,47,0.05)' : undefined,
              }}
            >
              <div className="task-icon" style={{ background: idx === 0 ? '#fbbf24' : 'rgba(26,18,8,0.08)', fontWeight: 700 }}>
                #{idx + 1}
              </div>
              <div className="task-body">
                <div className="task-title">
                  {row.region} {row.isMine && <span className="chip chip-green">Sizning hudud</span>}
                </div>
                <div className="task-meta">
                  <span>👨‍🌾 {row.activeFarmers} faol fermer</span>
                  <span>🏆 {row.points} ball</span>
                </div>
              </div>
            </div>
          ))}
        </>
      )}

      {reportModal && <PestReportModal onClose={() => setReportModal(false)} onSubmit={submitReport} />}
    </div>
  )
}
