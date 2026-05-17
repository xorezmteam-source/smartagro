'use client'

import { useState, useMemo } from 'react'
import { CROP_OPTIONS, ROTATION_DB, CROP_WATER, SOIL_COEF } from '@/lib/constants'

export function Modal({
  onClose,
  title,
  sub,
  children,
}: {
  onClose: () => void
  title?: string
  sub?: string
  children: React.ReactNode
}) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-handle"></div>
        <button className="modal-close" onClick={onClose}>✕</button>
        {title && <div className="modal-title">{title}</div>}
        {sub && <div className="modal-sub">{sub}</div>}
        {children}
      </div>
    </div>
  )
}

const fmt = (n: number) => {
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k'
  return String(Math.round(n))
}

export function IrrigationModal({ onClose, weather }: { onClose: () => void; weather?: any }) {
  const [crop, setCrop] = useState('pomidor')
  const [area, setArea] = useState(1)
  const [soil, setSoil] = useState('loamy')

  const baseWeekly = CROP_WATER[crop] || 40
  const coef = SOIL_COEF[soil] || 1
  const recentRain = weather?.daily?.precipitation_sum?.slice(0, 3).reduce((a: number, b: number) => a + b, 0) || 0
  const temp = weather?.current?.temperature_2m || 25
  const tempBoost = temp > 30 ? 1.2 : temp > 25 ? 1.1 : 1

  const dailyWater = Math.round(((baseWeekly * coef * tempBoost) - recentRain * 0.7) * area * 10 / 7)
  const safeWater = Math.max(0, dailyWater)

  return (
    <Modal onClose={onClose} title="💧 Aqlli sug'orish" sub="Real ob-havo + ekin + tuproq → kerakli suv miqdori">
      <div style={{ marginBottom: 12 }}>
        <label className="input-label">Ekin</label>
        <select className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>
          {CROP_OPTIONS.map(c => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
        </select>
      </div>
      <div style={{ marginBottom: 12 }}>
        <label className="input-label">Maydon (gektar)</label>
        <input type="number" className="input" value={area} step="0.1" min="0.1" max="100" onChange={e => setArea(parseFloat(e.target.value) || 0)} />
      </div>
      <div style={{ marginBottom: 12 }}>
        <label className="input-label">Tuproq</label>
        <select className="input" value={soil} onChange={e => setSoil(e.target.value)}>
          <option value="sandy">Qumloq (suv tez ketadi)</option>
          <option value="loamy">Loyqa (o'rtacha)</option>
          <option value="clay">Gilli (suv ushlaydi)</option>
        </select>
      </div>

      <div style={{
        background: 'linear-gradient(135deg, var(--mist) 0%, #d4e5d6 100%)',
        borderRadius: 14,
        padding: '14px 16px',
        marginTop: 10,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        <div>
          <div style={{ fontSize: 11.5, color: '#3d5a3d', textTransform: 'uppercase', letterSpacing: 0.4 }}>Kerakli suv</div>
          <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 28, fontWeight: 700, color: 'var(--leaf)', lineHeight: 1 }}>
            {fmt(safeWater)} m³
          </div>
          <div style={{ fontSize: 11, color: '#5a7a5e', marginTop: 2 }}>bugun</div>
        </div>
        <div style={{ fontSize: 36 }}>💧</div>
      </div>

      <div style={{
        marginTop: 14,
        padding: 12,
        background: '#fff8e1',
        borderRadius: 11,
        borderLeft: '3px solid var(--amber)',
      }}>
        <div style={{ fontSize: 11.5, fontWeight: 600, color: '#b45309', marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 }}>
          💡 AI tavsiyasi
        </div>
        <div style={{ fontSize: 13, color: '#5a4a35', lineHeight: 1.5 }}>
          {recentRain > 10
            ? `So'nggi 3 kunda ${recentRain.toFixed(1)} mm yog'in tushdi — sug'orishni bir kunga kechiktiring.`
            : tempBoost > 1.1
              ? `Issiq havo (${Math.round(temp)}°C) — tongda 06:00-08:00 oralig'ida sug'oring, bug'lanish kam bo'ladi.`
              : `Optimal sharoit. Tomchilatib sug'orish bilan ${Math.round(safeWater * 0.6)} m³ bilan ham yetadi (-40%).`
          }
        </div>
      </div>
    </Modal>
  )
}

export function RotationModal({ onClose }: { onClose: () => void }) {
  const [thisYear, setThisYear] = useState('paxta')
  const next = ROTATION_DB[thisYear]
  const thisOpt = CROP_OPTIONS.find(c => c.id === thisYear)

  return (
    <Modal onClose={onClose} title="🔄 Ekin almashlab ekish" sub="AI tuproq sog'ligini saqlash uchun maslahat beradi">
      <div style={{ marginBottom: 14 }}>
        <label className="input-label">Bu yil</label>
        <select className="input" value={thisYear} onChange={(e) => setThisYear(e.target.value)}>
          {Object.keys(ROTATION_DB).map(k => {
            const c = CROP_OPTIONS.find(o => o.id === k)
            return c ? <option key={k} value={k}>{c.icon} {c.name}</option> : null
          })}
        </select>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '14px 0' }}>
        <div style={{ flex: 1, background: 'var(--mist)', borderRadius: 11, padding: 10, textAlign: 'center' }}>
          <div style={{ fontSize: 22, marginBottom: 3 }}>{thisOpt?.icon}</div>
          <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--soil)' }}>{thisOpt?.name}</div>
          <div style={{ fontSize: 10, color: '#7a6850', textTransform: 'uppercase' }}>Bu yil</div>
        </div>
        <div style={{ color: '#bba898', fontSize: 18 }}>→</div>
        <div style={{ flex: 1, background: 'rgba(45,106,47,0.1)', borderRadius: 11, padding: 10, textAlign: 'center', border: '1px solid var(--leaf)' }}>
          <div style={{ fontSize: 22, marginBottom: 3 }}>{next?.icon}</div>
          <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--soil)' }}>{next?.next}</div>
          <div style={{ fontSize: 10, color: '#7a6850', textTransform: 'uppercase' }}>Keyingi yil</div>
        </div>
      </div>

      <div style={{
        marginTop: 10,
        padding: 14,
        background: 'rgba(45,106,47,0.06)',
        borderRadius: 11,
        borderLeft: '3px solid var(--leaf)',
      }}>
        <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--leaf)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>
          📚 Agronomik asos
        </div>
        <div style={{ fontSize: 13, color: '#3d2d1a', lineHeight: 1.55 }}>{next?.reason}</div>
      </div>

      <div style={{ marginTop: 10, padding: 14, background: '#fff8e1', borderRadius: 11 }}>
        <div style={{ fontSize: 12, color: '#5a4a35', lineHeight: 1.5 }}>
          <b style={{ color: '#b45309' }}>⚠️ Diqqat:</b> O'zbekistonda paxta va bug'doy uchun davlat kvotalari mavjud. AI tavsiyasi optimal, ammo lokal hokimiyat bilan kelishish kerak.
        </div>
      </div>
    </Modal>
  )
}

export function CarbonModal({ onClose }: { onClose: () => void }) {
  const credits = 12.5
  const usdPerCredit = 35
  const yearlyIncome = credits * usdPerCredit

  return (
    <Modal onClose={onClose} title="🌍 Carbon kredit" sub="Ekologik dehqonchilik xalqaro bozorda sotiladigan kreditga aylanadi">
      <div style={{
        background: 'linear-gradient(135deg, #16472b 0%, #2d6a2f 50%, #4d8a3f 100%)',
        borderRadius: 20,
        padding: 22,
        color: 'var(--cream)',
        marginBottom: 14,
      }}>
        <div style={{ fontSize: 12, color: 'rgba(245,240,232,0.65)', textTransform: 'uppercase', letterSpacing: 0.8 }}>
          Sizning kreditlaringiz
        </div>
        <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 48, fontWeight: 700, color: '#fff', lineHeight: 1, letterSpacing: -2, marginBottom: 4 }}>
          {credits}
        </div>
        <div style={{ fontSize: 13, color: 'rgba(245,240,232,0.7)' }}>Verra tCO₂e standartida</div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 16, paddingTop: 16, borderTop: '1px solid rgba(245,240,232,0.12)' }}>
          <div>
            <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 20, color: 'var(--sprout)', fontWeight: 700, lineHeight: 1 }}>
              ${fmt(yearlyIncome)}
            </div>
            <div style={{ fontSize: 10.5, color: 'rgba(245,240,232,0.55)', marginTop: 2 }}>Yillik daromad</div>
          </div>
          <div>
            <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 20, color: 'var(--sprout)', fontWeight: 700, lineHeight: 1 }}>
              {credits} t
            </div>
            <div style={{ fontSize: 10.5, color: 'rgba(245,240,232,0.55)', marginTop: 2 }}>CO₂ tejaldi</div>
          </div>
        </div>
      </div>

      {[
        { n: 1, t: 'Ekologik amaliyot', d: "Tomchilatib sug'orish, organik o'g'it, ekin almashlab ekish — barchasi yozib boriladi" },
        { n: 2, t: 'Tasdiqlash', d: "Verra yoki Gold Standard auditori ma'lumotlarni tekshiradi (yiliga 1 marta)" },
        { n: 3, t: 'Kredit sotish', d: 'Xalqaro kompaniyalar (Microsoft, Google) kredit sotib oladi — sizning hisobingizga tushadi' }
      ].map(s => (
        <div key={s.n} className="task-card">
          <div className="task-icon" style={{ background: 'var(--leaf)', color: '#fff', fontFamily: 'var(--font-fraunces), serif', fontWeight: 700 }}>
            {s.n}
          </div>
          <div className="task-body">
            <div className="task-title">{s.t}</div>
            <div style={{ fontSize: 12, color: '#5a4a35', lineHeight: 1.5 }}>{s.d}</div>
          </div>
        </div>
      ))}
    </Modal>
  )
}

export function TwinModal({ onClose }: { onClose: () => void }) {
  const [selectedPlot, setSelectedPlot] = useState<any>(null)

  const field = useMemo(() => {
    return Array.from({ length: 48 }).map((_, i) => {
      const r = (Math.sin(i * 1.3) + Math.cos(i * 0.7)) / 2 + 0.5
      let status: string, ndvi: number, advice: string
      if (r > 0.6) { status = 'h'; ndvi = 0.78; advice = "Sog'lom o'sish" }
      else if (r > 0.35) { status = 'm'; ndvi = 0.55; advice = "O'rta — kuzatuv kerak" }
      else if (r > 0.15) { status = 'w'; ndvi = 0.35; advice = 'Suv yetishmaydi' }
      else { status = 'd'; ndvi = 0.18; advice = 'Tezda sug\'oring!' }
      return { id: i, status, ndvi, advice }
    })
  }, [])

  const stats = field.reduce((acc: any, p) => { acc[p.status] = (acc[p.status] || 0) + 1; return acc }, {})
  const healthyPct = Math.round((stats.h || 0) / field.length * 100)

  const colors: Record<string, string> = {
    h: '#2d6a2f', m: '#84a73d', w: '#d18a3a', d: '#9a4a2a'
  }

  return (
    <Modal onClose={onClose} title="🌾 Dala raqamli egizak" sub="Sentinel-2 sun'iy yo'ldosh ma'lumotlari (NDVI indeksi)">
      <div style={{
        background: 'linear-gradient(180deg, #d9e8d9 0%, #c8d8b5 50%, #b8a07a 100%)',
        borderRadius: 18,
        padding: 18,
        marginBottom: 14,
      }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 3, marginBottom: 14 }}>
          {field.map(p => (
            <div
              key={p.id}
              onClick={() => setSelectedPlot(p)}
              style={{
                aspectRatio: '1',
                borderRadius: 5,
                background: colors[p.status],
                cursor: 'pointer',
                outline: selectedPlot?.id === p.id ? '2px solid #fff' : 'none',
              }}
            ></div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: 11, color: '#3d2d1a' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <div style={{ width: 11, height: 11, borderRadius: 3, background: '#2d6a2f' }}></div>
            Sog'lom ({stats.h || 0})
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <div style={{ width: 11, height: 11, borderRadius: 3, background: '#84a73d' }}></div>
            O'rta ({stats.m || 0})
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <div style={{ width: 11, height: 11, borderRadius: 3, background: '#d18a3a' }}></div>
            Ogohlik ({stats.w || 0})
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <div style={{ width: 11, height: 11, borderRadius: 3, background: '#9a4a2a' }}></div>
            Quruq ({stats.d || 0})
          </div>
        </div>
      </div>

      {selectedPlot && (
        <div className="alert alert-info">
          <div className="alert-icon">🛰️</div>
          <div style={{ flex: 1 }}>
            <div className="alert-title">Bo'lak #{selectedPlot.id + 1} · NDVI {selectedPlot.ndvi}</div>
            <div className="alert-text">{selectedPlot.advice}</div>
          </div>
        </div>
      )}

      <div style={{
        background: 'linear-gradient(135deg, #2d6a2f, #4caf50)',
        borderRadius: 20,
        padding: 22,
        color: 'var(--cream)',
        marginTop: 14,
      }}>
        <div style={{ fontSize: 12, color: 'rgba(245,240,232,0.65)', textTransform: 'uppercase', letterSpacing: 0.8 }}>
          Umumiy sog'lik darajasi
        </div>
        <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 48, fontWeight: 700, color: '#fff', lineHeight: 1, letterSpacing: -2 }}>
          {healthyPct}%
        </div>
      </div>
    </Modal>
  )
}

export function PestReportModal({
  onClose,
  onSubmit,
}: {
  onClose: () => void
  onSubmit: (data: any) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [crop, setCrop] = useState('Pomidor')
  const [region, setRegion] = useState('Toshkent')
  const [severity, setSeverity] = useState('medium')
  const [submitting, setSubmitting] = useState(false)

  const submit = async () => {
    if (!name.trim()) return
    setSubmitting(true)
    try {
      await onSubmit({ name: name.trim(), crop, region, severity })
      onClose()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal onClose={onClose} title="🐛 Zararkunanda hisoboti" sub="Hisobotingiz boshqa fermerlarga yordam beradi">
      <div style={{ marginBottom: 12 }}>
        <label className="input-label">Zararkunanda nomi</label>
        <input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="masalan: Oq pashsha, Trips" />
      </div>
      <div style={{ marginBottom: 12 }}>
        <label className="input-label">Ekin</label>
        <select className="input" value={crop} onChange={e => setCrop(e.target.value)}>
          {['Pomidor', 'Paxta', "Bug'doy", 'Kartoshka', 'Qovun', 'Uzum', 'Piyoz', 'Karam', "Bog'"].map(c => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div style={{ marginBottom: 12 }}>
        <label className="input-label">Viloyat</label>
        <select className="input" value={region} onChange={e => setRegion(e.target.value)}>
          {['Toshkent', 'Samarqand', 'Buxoro', 'Andijon', "Farg'ona", 'Namangan', 'Qashqadaryo', 'Surxondaryo', 'Xorazm', 'Jizzax', 'Sirdaryo', 'Navoiy', "Qoraqalpog'iston"].map(r => <option key={r}>{r}</option>)}
        </select>
      </div>
      <div style={{ marginBottom: 14 }}>
        <label className="input-label">Xavf darajasi</label>
        <div style={{ display: 'flex', gap: 8 }}>
          {[
            { v: 'low', t: 'Past' },
            { v: 'medium', t: "O'rta" },
            { v: 'high', t: 'Yuqori' }
          ].map(s => (
            <button
              key={s.v}
              className={'btn btn-sm' + (severity === s.v ? ' btn-primary' : ' btn-ghost')}
              style={{ flex: 1 }}
              onClick={() => setSeverity(s.v)}
              type="button"
            >{s.t}</button>
          ))}
        </div>
      </div>
      <button className="btn btn-primary btn-block btn-lg" onClick={submit} disabled={!name.trim() || submitting}>
        {submitting ? <div className="spinner"></div> : '📤 Hisobot yuborish'}
      </button>
    </Modal>
  )
}
