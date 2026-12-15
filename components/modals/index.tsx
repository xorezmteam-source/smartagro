'use client'

import { useState, useMemo, useEffect } from 'react'
import { CROP_OPTIONS, ROTATION_DB, CROP_WATER, SOIL_COEF } from '@/lib/constants'
import {
  XORAZM_CALENDAR,
  calculateSalinityLeaching,
  calculateNPK,
  calculateFao56Irrigation,
  calculateYieldBoostPlan,
  WeatherSnapshot,
} from '@/lib/agro-features'
import { getAllSoilProfiles } from '@/lib/knowledge-rag'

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

export function IrrigationModal({ onClose, weather }: { onClose: () => void; weather?: WeatherSnapshot | null }) {
  const [crop, setCrop] = useState('pomidor')
  const [area, setArea] = useState(1)
  const [soil, setSoil] = useState<'sandy' | 'loamy' | 'clay'>('loamy')

  const fao = calculateFao56Irrigation(crop, area, soil, weather)
  const temp = weather?.current?.temperature_2m || 25

  return (
    <Modal onClose={onClose} title="💧 Aqlli sug'orish (FAO-56)" sub="Open-Meteo ET₀ + ekin koeffitsienti (Kc) + yog'in">
      <div style={{ marginBottom: 12 }}>
        <label className="input-label">Ekin</label>
        <select className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>
          {CROP_OPTIONS.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
          <option value="sholi">🍚 Sholi</option>
        </select>
      </div>
      <div style={{ marginBottom: 12 }}>
        <label className="input-label">Maydon (gektar)</label>
        <input type="number" className="input" value={area} step="0.1" min="0.1" max="100" onChange={(e) => setArea(parseFloat(e.target.value) || 0.1)} />
      </div>
      <div style={{ marginBottom: 12 }}>
        <label className="input-label">Tuproq</label>
        <select className="input" value={soil} onChange={(e) => setSoil(e.target.value as any)}>
          <option value="sandy">Qumloq (suv tez ketadi)</option>
          <option value="loamy">Loyqa (o'rtacha)</option>
          <option value="clay">Gilli (suv ushlaydi)</option>
        </select>
      </div>

      <div style={{
        background: fao.needIrrigation
          ? 'linear-gradient(135deg, var(--mist) 0%, #d4e5d6 100%)'
          : 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)',
        borderRadius: 14,
        padding: '14px 16px',
        marginTop: 10,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: fao.needIrrigation ? 'var(--leaf)' : '#92400e', textTransform: 'uppercase' }}>
            {fao.verdict}
          </div>
          <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 28, fontWeight: 700, color: 'var(--soil)', lineHeight: 1.1 }}>
            {fmt(fao.m3PerDay)} m³ / kun
          </div>
          <div style={{ fontSize: 11, color: '#5a4a35', marginTop: 3 }}>
            ET₀={fao.et0Mm}mm · Kc={fao.kc} · {Math.round(temp)}°C · {fao.rain3Days}mm yog'in
          </div>
        </div>
        <div style={{ fontSize: 36 }}>{fao.needIrrigation ? '💧' : '☔'}</div>
      </div>

      <div style={{
        marginTop: 14,
        padding: 12,
        background: '#fff8e1',
        borderRadius: 11,
        borderLeft: '3px solid var(--amber)',
      }}>
        <div style={{ fontSize: 11.5, fontWeight: 600, color: '#b45309', marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 }}>
          💡 FAO-56 Penman-Monteith tavsiyasi
        </div>
        <div style={{ fontSize: 13, color: '#5a4a35', lineHeight: 1.5 }}>
          {!fao.needIrrigation
            ? `3 kunlik yog'in (${fao.rain3Days} mm) yetarli — bugun sug'orish shart emas.`
            : temp > 29
              ? `Issiq havo (${Math.round(temp)}°C) — tongda 05:30–08:00 da sug'oring. Tomchilatib sug'orish bilan ${Math.round(fao.m3PerDay * 0.6)} m³ yetadi.`
              : `Optimal vaqt 06:00–09:00. Tomchilatib sug'orishda 40% suv tejaladi (${Math.round(fao.m3PerDay * 0.6)} m³).`
          }
        </div>
      </div>
    </Modal>
  )
}

export function FertilizerModal({ onClose }: { onClose: () => void }) {
  const [crop, setCrop] = useState('pomidor')
  const [area, setArea] = useState(1)
  const npk = calculateNPK(crop, area)

  return (
    <Modal onClose={onClose} title="🧪 O'g'it (NPK) kalkulyatori" sub="Ekin va maydon asosida aniq mineral o'g'it normasi">
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
        <div>
          <label className="input-label">Ekin</label>
          <select className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>
            <option value="pomidor">🍅 Pomidor</option>
            <option value="paxta">☁️ Paxta</option>
            <option value="bug'doy">🌾 Bug'doy</option>
            <option value="sholi">🌾 Sholi</option>
            <option value="kartoshka">🥔 Kartoshka</option>
            <option value="qovun">🍈 Qovun</option>
            <option value="uzum">🍇 Uzum</option>
            <option value="piyoz">🧅 Piyoz</option>
          </select>
        </div>
        <div>
          <label className="input-label">Maydon (ga)</label>
          <input type="number" className="input" min="0.1" step="0.1" value={area} onChange={(e) => setArea(parseFloat(e.target.value) || 0.1)} />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 12 }}>
        {[
          { label: 'Karbamid (N)', kg: npk.ureaKg, pure: npk.nKg, color: '#2d6a2f' },
          { label: 'Ammofos (P)', kg: npk.ammophosKg, pure: npk.pKg, color: '#b45309' },
          { label: 'Kaliy xlorid (K)', kg: npk.potashKg, pure: npk.kKg, color: '#1d4ed8' },
        ].map((item) => (
          <div key={item.label} style={{ background: 'var(--mist)', borderRadius: 12, padding: 10, textAlign: 'center' }}>
            <div style={{ fontSize: 10.5, color: '#5a4a35', fontWeight: 600 }}>{item.label}</div>
            <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 22, fontWeight: 700, color: item.color, marginTop: 2 }}>
              {item.kg} kg
            </div>
            <div style={{ fontSize: 10, color: '#7a6850' }}>({item.pure} kg sof)</div>
          </div>
        ))}
      </div>

      <div style={{ padding: 12, background: '#fff8e1', borderRadius: 11, borderLeft: '3px solid var(--amber)', fontSize: 12.5, color: '#5a4a35' }}>
        <b>💡 Agronom eslatmasi:</b> {npk.note}
      </div>
    </Modal>
  )
}

export function XorazmModal({ onClose }: { onClose: () => void }) {
  const soils = getAllSoilProfiles()
  const [region, setRegion] = useState('Xorazm')
  const activeSoil = soils.find((s) => s.region === region) || soils[0]
  const [ec, setEc] = useState(4.2)
  const [area, setArea] = useState(1)
  const [soil, setSoil] = useState<'sandy' | 'loamy' | 'clay'>('loamy')
  const leach = calculateSalinityLeaching(ec, area, soil)

  return (
    <Modal onClose={onClose} title="🏜️ Hududiy Tuproq & Xorazm Rejimi" sub="ISRIC SoilGrids sun'iy yo'ldosh tuproq tahlili + sho'r yuvish">
      {activeSoil && (
        <div style={{ marginBottom: 12 }}>
          <label className="input-label">Hududni tanlang (SoilGrids v2.0)</label>
          <select className="input" value={region} onChange={(e) => setRegion(e.target.value)} style={{ marginBottom: 8 }}>
            {soils.map((s) => <option key={s.region} value={s.region}>{s.region}</option>)}
          </select>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
            <div style={{ background: 'var(--mist)', borderRadius: 10, padding: '8px 6px', textAlign: 'center' }}>
              <div style={{ fontSize: 10, color: '#5a4a35' }}>pH</div>
              <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--leaf)' }}>{activeSoil.ph_water}</div>
            </div>
            <div style={{ background: 'var(--mist)', borderRadius: 10, padding: '8px 6px', textAlign: 'center' }}>
              <div style={{ fontSize: 10, color: '#5a4a35' }}>Loy</div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>{activeSoil.clay_pct}%</div>
            </div>
            <div style={{ background: 'var(--mist)', borderRadius: 10, padding: '8px 6px', textAlign: 'center' }}>
              <div style={{ fontSize: 10, color: '#5a4a35' }}>Qum</div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>{activeSoil.sand_pct}%</div>
            </div>
            <div style={{ background: 'var(--mist)', borderRadius: 10, padding: '8px 6px', textAlign: 'center' }}>
              <div style={{ fontSize: 10, color: '#5a4a35' }}>Gum</div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>{activeSoil.organic_carbon_g_kg}</div>
            </div>
          </div>
        </div>
      )}

      <div style={{
        background: 'linear-gradient(135deg, #1a3d1f, #2d6a2f)',
        borderRadius: 16,
        padding: 16,
        color: '#fff',
        marginBottom: 14,
      }}>
        <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.7, color: 'rgba(255,255,255,0.7)' }}>
          Sho'r yuvish hisoblagichi (EC = {ec.toFixed(1)} dS/m)
        </div>
        <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 32, fontWeight: 700, marginTop: 4 }}>
          {fmt(leach.totalM3)} m³ suv
        </div>
        <div style={{ fontSize: 12, color: '#86efac', marginTop: 2 }}>
          {leach.level} · {leach.passes} marta yuvish ({leach.perHa} m³/ga)
        </div>
      </div>

      <div style={{ marginBottom: 10 }}>
        <label className="input-label">Tuproq sho&apos;rlanishi EC (dS/m): {ec.toFixed(1)}</label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, marginBottom: 8 }}>
          {[
            { val: 1.5, label: '🟢 Oq dog‘ yo‘q (1.5)' },
            { val: 3.5, label: '🟡 Yengil oqish (3.5)' },
            { val: 6.5, label: '🔴 Qalin tuz (6.5)' },
          ].map((p) => (
            <button
              key={p.val}
              type="button"
              onClick={() => setEc(p.val)}
              style={{
                padding: '6px 4px',
                borderRadius: 8,
                fontSize: 11,
                fontWeight: 600,
                cursor: 'pointer',
                border: Math.abs(ec - p.val) < 0.7 ? '1.5px solid var(--leaf)' : '1px solid #cbd5e1',
                background: Math.abs(ec - p.val) < 0.7 ? 'var(--mist)' : '#fff',
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
        <input type="range" min="0.5" max="12" step="0.1" value={ec} onChange={(e) => setEc(parseFloat(e.target.value))} style={{ width: '100%' }} />
        <div style={{ fontSize: 11.5, color: '#5a4a35', marginTop: 4 }}>
          💡 Asbobsiz bilish: 1 stakan tuproq + 5 stakan suv aralashtirib o‘lchang (Asl sho‘r ≈ EC₅ × 5) yoki tuproq rasmini /diagnose ga yuklang.
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
        <div>
          <label className="input-label">Maydon (ga)</label>
          <input type="number" className="input" min="0.1" step="0.5" value={area} onChange={(e) => setArea(parseFloat(e.target.value) || 0.1)} />
        </div>
        <div>
          <label className="input-label">Tuproq turi</label>
          <select className="input" value={soil} onChange={(e) => setSoil(e.target.value as any)}>
            <option value="sandy">Qumloq</option>
            <option value="loamy">Loyqa</option>
            <option value="clay">Og'ir gilli</option>
          </select>
        </div>
      </div>

      <div style={{ padding: 10, background: 'rgba(45,106,47,0.08)', borderRadius: 10, fontSize: 12.5, color: '#2d1f0a', marginBottom: 14 }}>
        💧 {leach.advice}
      </div>

      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--soil)', marginBottom: 8, textTransform: 'uppercase' }}>
        📅 Xorazm ekin kalendari
      </div>
      {XORAZM_CALENDAR.map((item) => (
        <div key={item.crop} className="task-card" style={{ marginBottom: 8 }}>
          <div className="task-icon" style={{ background: 'rgba(45,106,47,0.1)' }}>{item.icon}</div>
          <div className="task-body">
            <div className="task-title">{item.crop} <span style={{ fontSize: 11, color: 'var(--leaf)' }}>({item.months})</span></div>
            <div style={{ fontSize: 12, color: '#5a4a35', marginTop: 2 }}>{item.tip}</div>
          </div>
        </div>
      ))}
    </Modal>
  )
}

export function SensorModal({ onClose }: { onClose: () => void }) {
  const [readings, setReadings] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [simulating, setSimulating] = useState(false)
  const [advice, setAdvice] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      const r = await fetch('/api/sensors')
      const data = await r.json()
      if (data.readings) setReadings(data.readings)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const simulateEsp32 = async () => {
    setSimulating(true)
    try {
      const payload = {
        device_id: 'esp32-xorazm-01',
        region: 'Xorazm',
        soil_moisture: Number((28 + Math.random() * 35).toFixed(1)),
        soil_temp: Number((18 + Math.random() * 10).toFixed(1)),
        ec_salinity: Number((1.8 + Math.random() * 5.2).toFixed(1)),
        ph: Number((6.6 + Math.random() * 1.4).toFixed(1)),
        battery_pct: Math.floor(75 + Math.random() * 25),
      }
      const r = await fetch('/api/sensors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await r.json()
      if (data.reading) {
        setReadings((prev) => [data.reading, ...prev].slice(0, 10))
        setAdvice(data.advice)
      }
    } finally {
      setSimulating(false)
    }
  }

  const latest = readings[0]

  return (
    <Modal onClose={onClose} title="📡 IoT Tuproq Sensori" sub="ESP32 + namlik/EC sho'rlanish datchigi (~$10)">
      {loading ? (
        <div style={{ textAlign: 'center', padding: 30 }}><div className="spinner" style={{ margin: '0 auto' }}></div></div>
      ) : latest ? (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
            <div style={{ background: 'var(--mist)', borderRadius: 12, padding: 12 }}>
              <div style={{ fontSize: 11, color: '#5a4a35' }}>💧 Tuproq namligi</div>
              <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 28, fontWeight: 700, color: latest.soil_moisture < 35 ? '#dc2626' : 'var(--leaf)' }}>
                {latest.soil_moisture}%
              </div>
            </div>
            <div style={{ background: '#fff8e1', borderRadius: 12, padding: 12 }}>
              <div style={{ fontSize: 11, color: '#5a4a35' }}>🧂 Sho'rlanish (EC)</div>
              <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 28, fontWeight: 700, color: latest.ec_salinity >= 4 ? '#dc2626' : '#b45309' }}>
                {latest.ec_salinity} <span style={{ fontSize: 12 }}>dS/m</span>
              </div>
            </div>
            <div style={{ background: 'rgba(26,18,8,0.04)', borderRadius: 12, padding: 12 }}>
              <div style={{ fontSize: 11, color: '#5a4a35' }}>🌡️ Tuproq harorati</div>
              <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 22, fontWeight: 700 }}>{latest.soil_temp}°C</div>
            </div>
            <div style={{ background: 'rgba(26,18,8,0.04)', borderRadius: 12, padding: 12 }}>
              <div style={{ fontSize: 11, color: '#5a4a35' }}>⚗️ pH · Batareya</div>
              <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 22, fontWeight: 700 }}>{latest.ph} · {latest.battery_pct}%</div>
            </div>
          </div>

          {advice && (
            <div style={{ padding: 10, background: 'rgba(45,106,47,0.08)', borderRadius: 10, fontSize: 12.5, marginBottom: 12 }}>
              🤖 <b>AI Tavsiya:</b> {advice}
            </div>
          )}
        </>
      ) : null}

      <button className="btn btn-primary btn-block" onClick={simulateEsp32} disabled={simulating}>
        {simulating ? 'Yuborilmoqda...' : '📡 ESP32 Yangi Signal Yuborish (Demo)'}
      </button>
      <div style={{ fontSize: 11, color: '#7a6850', marginTop: 8, textAlign: 'center' }}>
        Endpoint: <code>POST /api/sensors</code> — ESP32 WiFi dan to'g'ridan-to'g'ri JSON qabul qiladi
      </div>
    </Modal>
  )
}

export function RotationModal({ onClose }: { onClose: () => void }) {
  const [thisYear, setThisYear] = useState('paxta')
  const next = ROTATION_DB[thisYear]
  const thisOpt = CROP_OPTIONS.find((c) => c.id === thisYear)

  return (
    <Modal onClose={onClose} title="🔄 Ekin almashlab ekish" sub="AI tuproq sog'ligini saqlash uchun maslahat beradi">
      <div style={{ marginBottom: 14 }}>
        <label className="input-label">Bu yil</label>
        <select className="input" value={thisYear} onChange={(e) => setThisYear(e.target.value)}>
          {Object.keys(ROTATION_DB).map((k) => {
            const c = CROP_OPTIONS.find((o) => o.id === k)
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
        { n: 3, t: 'Kredit sotish', d: 'Xalqaro kompaniyalar (Microsoft, Google) kredit sotib oladi — sizning hisobingizga tushadi' },
      ].map((s) => (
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
  const [region, setRegion] = useState('Xorazm')
  const [polygonPts, setPolygonPts] = useState<{ x: number; y: number }[]>([
    { x: 24, y: 26 },
    { x: 74, y: 24 },
    { x: 80, y: 74 },
    { x: 22, y: 70 },
  ])
  const [ndviData, setNdviData] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [selectedPlot, setSelectedPlot] = useState<any>(null)

  const REGION_GPS: Record<string, [number, number]> = {
    Xorazm: [41.55, 60.63],
    "Qoraqalpog'iston": [42.45, 59.61],
    Toshkent: [41.31, 69.24],
    Samarqand: [39.65, 66.96],
    Buxoro: [39.77, 64.46],
    "Farg'ona": [40.39, 71.79],
  }

  const fetchSentinelNdvi = async (pts = polygonPts, reg = region) => {
    setLoading(true)
    try {
      const base = REGION_GPS[reg] || REGION_GPS.Xorazm
      const geoPoly = pts.map((p) => [
        base[0] + ((50 - p.y) / 100) * 0.02,
        base[1] + ((p.x - 50) / 100) * 0.025,
      ])
      const res = await fetch('/api/ndvi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ region: reg, lat: base[0], lng: base[1], polygon: geoPoly }),
      })
      const json = await res.json()
      if (res.ok) setNdviData(json)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchSentinelNdvi()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region])

  const handleFieldClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 100)
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 100)
    const next = polygonPts.length >= 6 ? [{ x, y }] : [...polygonPts, { x, y }]
    setPolygonPts(next)
    if (next.length >= 3) fetchSentinelNdvi(next, region)
  }

  const zones: any[] = ndviData?.zones || []
  const stats = zones.reduce((acc: any, p) => { acc[p.status] = (acc[p.status] || 0) + 1; return acc }, {})
  const healthyPct = zones.length ? Math.round(((stats.h || 0) / zones.length) * 100) : 64
  const colors: Record<string, string> = { h: '#10b981', m: '#84cc16', w: '#f59e0b', d: '#ef4444' }

  return (
    <Modal onClose={onClose} title="🛰️ Sentinel-2 Dala NDVI" sub="Copernicus Data Space sun'iy yo'ldosh tahlili — dala chegarasini bosing">
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, alignItems: 'center' }}>
        <select className="input" value={region} onChange={(e) => setRegion(e.target.value)} style={{ flex: 1 }}>
          {Object.keys(REGION_GPS).map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            const def = [{ x: 20, y: 24 }, { x: 78, y: 22 }, { x: 82, y: 76 }, { x: 18, y: 74 }]
            setPolygonPts(def)
            fetchSentinelNdvi(def, region)
          }}
        >
          🔄 Poligonni tiklash
        </button>
      </div>

      {/* Interactive Field Polygon Canvas */}
      <div style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', background: '#071a12', padding: 12, marginBottom: 12, border: '1px solid rgba(110,231,183,0.2)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, fontFamily: 'var(--mono)', color: '#6ee7b7', marginBottom: 8 }}>
          <span>{ndviData?.source || 'Copernicus Sentinel-2'}</span>
          <span>Bulut: {ndviData?.cloudCoverPct ?? 8}% · {ndviData?.areaHa ?? 4.5} ga</span>
        </div>

        <div style={{ position: 'relative', height: 155, borderRadius: 12, overflow: 'hidden', background: 'linear-gradient(135deg, #0b2e20, #124833)' }}>
          <div style={{ position: 'absolute', inset: 0, display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 2, padding: 6, opacity: 0.9 }}>
            {zones.map((p) => (
              <div
                key={p.id}
                onClick={() => setSelectedPlot(p)}
                style={{
                  borderRadius: 4,
                  background: colors[p.status],
                  cursor: 'pointer',
                  outline: selectedPlot?.id === p.id ? '2px solid #fff' : 'none',
                }}
              />
            ))}
          </div>
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            onClick={handleFieldClick}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', cursor: 'crosshair' }}
          >
            {polygonPts.length >= 2 && (
              <polygon
                points={polygonPts.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="rgba(110, 231, 183, 0.14)"
                stroke="#6ee7b7"
                strokeWidth="1.5"
                strokeDasharray="3 2"
              />
            )}
            {polygonPts.map((p, idx) => (
              <circle key={idx} cx={p.x} cy={p.y} r="2.6" fill="#fff" stroke="#059669" strokeWidth="1" />
            ))}
          </svg>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: 11, color: '#cbd5e1', marginTop: 10 }}>
          <span>🟢 Sog&apos;lom ({stats.h || 0})</span>
          <span>🟡 O&apos;rta ({stats.m || 0})</span>
          <span>🟠 Stress ({stats.w || 0})</span>
          <span>🔴 Kritik ({stats.d || 0})</span>
        </div>
      </div>

      {loading && <div style={{ fontSize: 12, color: 'var(--leaf)', marginBottom: 8 }}>🛰️ Sun&apos;iy yo&apos;ldosh ma&apos;lumoti yuklanmoqda...</div>}

      {selectedPlot && (
        <div className="alert alert-info">
          <div className="alert-icon">🛰️</div>
          <div style={{ flex: 1 }}>
            <div className="alert-title">Bo&apos;lak #{selectedPlot.id + 1} · NDVI {selectedPlot.ndvi}</div>
            <div className="alert-text">{selectedPlot.advice}</div>
          </div>
        </div>
      )}

      <div style={{
        background: 'linear-gradient(135deg, #064e3b, #059669)',
        borderRadius: 18,
        padding: 18,
        color: '#fff',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        <div>
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.72)', textTransform: 'uppercase' }}>
            O&apos;rtacha NDVI · Sog&apos;lik
          </div>
          <div style={{ fontFamily: 'var(--serif)', fontSize: 34, fontWeight: 700, lineHeight: 1.05 }}>
            {ndviData?.meanNdvi ?? 0.68} <span style={{ fontSize: 16, color: '#a7f3d0' }}>({healthyPct}%)</span>
          </div>
        </div>
        <div style={{ textAlign: 'right', fontSize: 12, color: '#d1fae5' }}>
          <div>Tuproq namligi: <b>{ndviData?.soilMoisturePct ?? 24}%</b></div>
          <div>ET₀ bug&apos;lanish: <b>{ndviData?.et0Mm ?? 4.5} mm</b></div>
        </div>
      </div>
    </Modal>
  )
}

export function PaymentModal({
  onClose,
  plan = 'pro_monthly',
  title = 'Fermerchi Pro Obuna',
  amountUzs = 29000,
}: {
  onClose: () => void
  plan?: string
  title?: string
  amountUzs?: number
}) {
  const [provider, setProvider] = useState<'payme' | 'click'>('payme')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<any>(null)

  const createCheckout = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, plan, amountUzs }),
      })
      const json = await res.json()
      setResult(json)
      if (!json.demoMode && json.checkoutUrl) {
        window.open(json.checkoutUrl, '_blank')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal onClose={onClose} title={`💳 ${title}`} sub="Payme yoki Click orqali xavfsiz to'lov">
      <div style={{ background: 'linear-gradient(135deg, #061b12, #0f4c3a)', borderRadius: 18, padding: 18, color: '#fff', marginBottom: 14 }}>
        <div style={{ fontSize: 11, fontFamily: 'var(--mono)', color: '#6ee7b7' }}>TO&apos;LOV SUMMASI</div>
        <div style={{ fontFamily: 'var(--serif)', fontSize: 32, fontWeight: 700, marginTop: 4 }}>
          {amountUzs.toLocaleString('uz-UZ')} <span style={{ fontSize: 15, color: '#a7f3d0' }}>so&apos;m</span>
        </div>
        <div style={{ fontSize: 12, color: 'rgba(248,250,252,0.75)', marginTop: 4 }}>
          Cheksiz Vision AI, hosildorlik prognozi va Dron Uber ustuvor buyurtmasi
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
        <button
          type="button"
          className={'btn ' + (provider === 'payme' ? 'btn-primary' : 'btn-ghost')}
          onClick={() => setProvider('payme')}
        >
          🟦 Payme
        </button>
        <button
          type="button"
          className={'btn ' + (provider === 'click' ? 'btn-primary' : 'btn-ghost')}
          onClick={() => setProvider('click')}
        >
          🟩 Click Evolution
        </button>
      </div>

      {result && (
        <div className={'alert ' + (result.error ? 'alert-danger' : 'alert-info')} style={{ marginBottom: 12 }}>
          <div className="alert-icon">{result.error ? '⚠️' : '🧾'}</div>
          <div style={{ flex: 1 }}>
            <div className="alert-title">
              {result.error ? 'Xatolik' : `Buyurtma: ${result.orderId}`}
            </div>
            <div className="alert-text">
              {result.error || result.message || "To'lov oynasi ochildi — yakunlagach sahifani yangilang."}
            </div>
          </div>
        </div>
      )}

      <button type="button" className="btn btn-primary btn-block btn-lg" onClick={createCheckout} disabled={loading}>
        {loading ? <div className="spinner" /> : `${provider === 'payme' ? 'Payme' : 'Click'} bilan to'lash →`}
      </button>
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
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="masalan: Oq pashsha, Trips" />
      </div>
      <div style={{ marginBottom: 12 }}>
        <label className="input-label">Ekin</label>
        <select className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>
          {['Pomidor', 'Paxta', "Bug'doy", 'Sholi', 'Kartoshka', 'Qovun', 'Uzum', 'Piyoz', 'Karam', "Bog'"].map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div style={{ marginBottom: 12 }}>
        <label className="input-label">Viloyat</label>
        <select className="input" value={region} onChange={(e) => setRegion(e.target.value)}>
          {['Xorazm', 'Toshkent', 'Samarqand', 'Buxoro', 'Andijon', "Farg'ona", 'Namangan', 'Qashqadaryo', 'Surxondaryo', 'Jizzax', 'Sirdaryo', 'Navoiy', "Qoraqalpog'iston"].map((r) => <option key={r}>{r}</option>)}
        </select>
      </div>
      <div style={{ marginBottom: 14 }}>
        <label className="input-label">Xavf darajasi</label>
        <div style={{ display: 'flex', gap: 8 }}>
          {[
            { v: 'low', t: 'Past' },
            { v: 'medium', t: "O'rta" },
            { v: 'high', t: 'Yuqori' },
          ].map((s) => (
            <button
              key={s.v}
              className={'btn btn-sm' + (severity === s.v ? ' btn-primary' : ' btn-ghost')}
              style={{ flex: 1 }}
              onClick={() => setSeverity(s.v)}
              type="button"
            >
              {s.t}
            </button>
          ))}
        </div>
      </div>
      <button className="btn btn-primary btn-block btn-lg" onClick={submit} disabled={!name.trim() || submitting}>
        {submitting ? <div className="spinner"></div> : '📤 Hisobot yuborish'}
      </button>
    </Modal>
  )
}

export function YieldModal({ onClose, onAskAi }: { onClose: () => void; onAskAi?: (prompt: string) => void }) {
  const [crop, setCrop] = useState('pomidor')
  const [area, setArea] = useState(2)
  const [soilEc, setSoilEc] = useState(3.2)
  const [irrigationType, setIrrigationType] = useState<'flood' | 'drip'>('flood')

  const plan = calculateYieldBoostPlan({
    crop,
    areaHa: area,
    soilEc,
    irrigationType,
    hasDiseaseRisk: true,
  })

  return (
    <Modal onClose={onClose} title="📈 Hosildorlikni Oshirish AI" sub="FAO-56 + NPK + Sho'r nazorati + Vision AI asosida hosil rejasi">
      <div style={{
        background: 'linear-gradient(135deg, #132c17 0%, #245728 65%, #377a3b 100%)',
        borderRadius: 18,
        padding: 18,
        color: 'var(--cream)',
        marginBottom: 14,
        position: 'relative',
        overflow: 'hidden',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <div>
            <div style={{ fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: 1.5, color: 'var(--sprout)', textTransform: 'uppercase' }}>
              Kutilayotgan o'sish
            </div>
            <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 38, fontWeight: 700, lineHeight: 1.05, marginTop: 4 }}>
              +{plan.boostPct}% <span style={{ fontSize: 15, fontWeight: 500, color: 'rgba(245,240,232,0.75)' }}>hosil</span>
            </div>
            <div style={{ fontSize: 12.5, color: 'rgba(245,240,232,0.82)', marginTop: 4 }}>
              {plan.baseYieldTonHa} → <b style={{ color: '#86efac' }}>{plan.potentialYieldTonHa} t/ga</b> · Jami +{plan.extraTotalTons} tonna
            </div>
          </div>
          <div style={{
            background: 'rgba(134,239,172,0.16)',
            border: '1px solid rgba(134,239,172,0.35)',
            borderRadius: 12,
            padding: '8px 11px',
            textAlign: 'right',
          }}>
            <div style={{ fontSize: 10, color: 'rgba(245,240,232,0.7)' }}>Qo'shimcha daromad</div>
            <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 18, fontWeight: 700, color: '#fde68a' }}>
              +{plan.extraProfitMlnUzs} mln
            </div>
          </div>
        </div>
        <div className="yield-bar-track" style={{ background: 'rgba(255,255,255,0.14)', marginTop: 12 }}>
          <div className="yield-bar-fill" style={{ width: `${Math.min(100, 50 + plan.boostPct)}%` }} />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
        <div>
          <label className="input-label">Ekin turi</label>
          <select className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>
            <option value="pomidor">🍅 Pomidor</option>
            <option value="paxta">☁️ Paxta</option>
            <option value="sholi">🍚 Sholi (Xorazm)</option>
            <option value="bug'doy">🌾 Bug'doy</option>
            <option value="qovun">🍈 Qovun</option>
            <option value="kartoshka">🥔 Kartoshka</option>
            <option value="uzum">🍇 Uzum</option>
          </select>
        </div>
        <div>
          <label className="input-label">Maydon (gektar)</label>
          <input type="number" className="input" min="0.2" step="0.5" value={area} onChange={(e) => setArea(parseFloat(e.target.value) || 0.2)} />
        </div>
      </div>

      <div style={{ marginBottom: 10 }}>
        <label className="input-label">Tuproq sho'rlanishi EC: {soilEc.toFixed(1)} dS/m</label>
        <input type="range" min="0.5" max="10" step="0.1" value={soilEc} onChange={(e) => setSoilEc(parseFloat(e.target.value))} style={{ width: '100%' }} />
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        <button
          type="button"
          className={'btn btn-sm ' + (irrigationType === 'flood' ? 'btn-primary' : 'btn-ghost')}
          style={{ flex: 1 }}
          onClick={() => setIrrigationType('flood')}
        >
          🌊 Egatdan sug'orish
        </button>
        <button
          type="button"
          className={'btn btn-sm ' + (irrigationType === 'drip' ? 'btn-primary' : 'btn-ghost')}
          style={{ flex: 1 }}
          onClick={() => setIrrigationType('drip')}
        >
          💧 Tomchilatib sug'orish
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
        {plan.steps.map((s) => (
          <div key={s.phase} className="task-card" style={{ marginBottom: 0, cursor: 'default' }}>
            <div className="task-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
                <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--leaf)', fontWeight: 700 }}>{s.phase}</span>
                <span className="chip chip-green">{s.impactPct}</span>
              </div>
              <div className="task-title" style={{ fontSize: 13.5 }}>{s.title}</div>
              <div style={{ fontSize: 12, color: '#5a4a35', lineHeight: 1.45, marginTop: 2 }}>{s.detail}</div>
            </div>
          </div>
        ))}
      </div>

      {onAskAi && (
        <button
          type="button"
          className="btn btn-primary btn-block"
          onClick={() => {
            onClose()
            onAskAi(
              `${area} gektar ${plan.cropLabel} dalasi (EC ${soilEc.toFixed(1)} dS/m, ${irrigationType === 'drip' ? 'tomchilatib' : "egatdan sug'orish"}) uchun hosildorlikni +${plan.boostPct}% oshirish bo'yicha aniq o'g'it va sug'orish rejasini tuzib bering.`
            )
          }}
        >
          🤖 Fermerchi AI dan batafsil reja olish
        </button>
      )}
    </Modal>
  )
}
