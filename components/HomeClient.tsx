'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import WeatherCard from '@/components/WeatherCard'
import {
  IrrigationModal,
  RotationModal,
  CarbonModal,
  TwinModal,
} from '@/components/modals'

const quickActions = [
  { id: 'scan', icon: '🔬', label: 'Skanerla', cls: 'qa-i-green', target: 'diagnose' },
  { id: 'water', icon: '💧', label: 'Suv', cls: 'qa-i-sky', target: 'water' },
  { id: 'pest', icon: '🐛', label: 'Zararkunanda', cls: 'qa-i-rust', target: 'community' },
  { id: 'market', icon: '🏷️', label: 'Sotish', cls: 'qa-i-amber', target: 'market' },
  { id: 'twin', icon: '🌾', label: 'Dala', cls: 'qa-i-teal', target: 'twin' },
  { id: 'rotation', icon: '🔄', label: 'Almashlab', cls: 'qa-i-purple', target: 'rotation' },
  { id: 'group', icon: '🤝', label: 'Birga ol', cls: 'qa-i-pink', target: 'community' },
  { id: 'carbon', icon: '🌍', label: 'Carbon', cls: 'qa-i-gold', target: 'carbon' },
]

export default function HomeClient({ userName }: { userName: string }) {
  const router = useRouter()
  const [modal, setModal] = useState<string | null>(null)

  const handleAction = (target: string) => {
    if (['water', 'rotation', 'carbon', 'twin'].includes(target)) {
      setModal(target)
    } else {
      router.push('/' + target)
    }
  }

  const today = new Date().toLocaleDateString('uz-UZ', {
    weekday: 'long', day: 'numeric', month: 'long'
  })

  const tasks = [
    { id: 1, icon: '💧', iconBg: 'qa-i-sky', title: "Pomidor maydonini sug'orish", meta: '📍 Maydon A · ⏰ 06:00-08:00', chip: { cls: 'chip-sky', txt: 'Tongda' } },
    { id: 2, icon: '🔬', iconBg: 'qa-i-green', title: 'Paxta barglarini tekshirish', meta: 'Oq pashsha xavfi yuqori', chip: { cls: 'chip-amber', txt: 'Muhim' } },
    { id: 3, icon: '🌾', iconBg: 'qa-i-gold', title: "Bug'doy o'g'itlash navbati", meta: 'NPK 16-16-16 · 200 kg/ga', chip: { cls: 'chip-gray', txt: 'Erta' } },
  ]

  return (
    <div className="page">
      <div style={{ padding: '22px 0 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 24, fontWeight: 700, color: 'var(--soil)', letterSpacing: '-0.5px', lineHeight: 1.15 }}>
            Assalomu alaykum, {userName.split(' ')[0]}!<br />
            <em style={{ color: 'var(--leaf)', fontStyle: 'italic', fontWeight: 500 }}>{today}</em>
          </h1>
          <div style={{ fontSize: 13, color: '#7a6850', marginTop: 3 }}>3 ta vazifa · 1 ta xavf</div>
        </div>
        <div style={{
          width: 42, height: 42, borderRadius: '50%',
          background: 'linear-gradient(135deg, var(--leaf) 0%, var(--gold) 100%)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', fontWeight: 700, fontSize: 15, fontFamily: 'var(--font-fraunces), serif',
        }}>
          {userName.charAt(0).toUpperCase()}
        </div>
      </div>

      <WeatherCard />

      <div className="alert alert-info">
        <div className="alert-icon">🛰️</div>
        <div style={{ flex: 1 }}>
          <div className="alert-title">Sun'iy yo'ldosh tahlili</div>
          <div className="alert-text">Sentinel-2 dan haftalik NDVI ma'lumotlari yangilandi. Maydonni ko'rish uchun "Dala" tugmasini bosing.</div>
        </div>
      </div>

      <div className="s-title"><h2>Tezkor harakatlar</h2></div>
      <div className="qa-grid">
        {quickActions.map(a => (
          <button key={a.id} className="qa-item" onClick={() => handleAction(a.target)}>
            <div className={'qa-icon ' + a.cls}>{a.icon}</div>
            <div style={{ fontSize: 10.5, fontWeight: 500, color: '#3d2d1a', lineHeight: 1.2 }}>{a.label}</div>
          </button>
        ))}
      </div>

      <div className="s-title"><h2>Bugungi vazifalar</h2></div>
      {tasks.map(t => (
        <div key={t.id} className="task-card">
          <div className={'task-icon ' + t.iconBg}>{t.icon}</div>
          <div className="task-body">
            <div className="task-title">{t.title}</div>
            <div className="task-meta">
              <span>{t.meta}</span>
              <span className={'chip ' + t.chip.cls}>{t.chip.txt}</span>
            </div>
          </div>
          <div style={{ fontSize: 18, color: '#bba898' }}>›</div>
        </div>
      ))}

      {modal === 'water' && <IrrigationModal onClose={() => setModal(null)} />}
      {modal === 'rotation' && <RotationModal onClose={() => setModal(null)} />}
      {modal === 'carbon' && <CarbonModal onClose={() => setModal(null)} />}
      {modal === 'twin' && <TwinModal onClose={() => setModal(null)} />}
    </div>
  )
}
