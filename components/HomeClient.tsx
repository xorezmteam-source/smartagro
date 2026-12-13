'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import WeatherCard from '@/components/WeatherCard'
import {
  IrrigationModal,
  RotationModal,
  CarbonModal,
  TwinModal,
  XorazmModal,
  FertilizerModal,
  SensorModal,
  YieldModal,
} from '@/components/modals'
import { WeatherSnapshot } from '@/lib/agro-features'

interface HomeClientProps {
  userName: string
  location: string
}

const QUICK_ACTIONS = [
  { id: 'scan', icon: '🔬', label: 'Skanerla', color: 'qa-i-green', path: '/diagnose' },
  { id: 'water', icon: '💧', label: 'Suv', color: 'qa-i-sky', modal: 'irrigation' },
  { id: 'fertilizer', icon: '🧪', label: "O'g'it", color: 'qa-i-amber', modal: 'fertilizer' },
  { id: 'xorazm', icon: '🏜️', label: 'Xorazm', color: 'qa-i-gold', modal: 'xorazm' },
  { id: 'field', icon: '🌾', label: 'Dala', color: 'qa-i-green', modal: 'twin' },
  { id: 'rotation', icon: '🔄', label: 'Almashlab', color: 'qa-i-purple', modal: 'rotation' },
  { id: 'sensor', icon: '📡', label: 'Sensor', color: 'qa-i-rust', modal: 'sensor' },
  { id: 'carbon', icon: '🌍', label: 'Carbon', color: 'qa-i-teal', modal: 'carbon' },
]

export default function HomeClient({ userName, location }: HomeClientProps) {
  const router = useRouter()
  const [activeModal, setActiveModal] = useState<string | null>(null)
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null)
  const [greeting, setGreeting] = useState('Assalomu alaykum')
  const [timeOfDay, setTimeOfDay] = useState('')
  const [isOnline, setIsOnline] = useState(true)
  const [doneTasks, setDoneTasks] = useState<Record<string, boolean>>({})

  useEffect(() => {
    const hr = new Date().getHours()
    if (hr < 6) { setGreeting('Yaxshi tun'); setTimeOfDay('Tunda ham AI yoningizda') }
    else if (hr < 12) { setGreeting('Xayrli tong'); setTimeOfDay('Bugun nima qilamiz?') }
    else if (hr < 17) { setGreeting('Xayrli kun'); setTimeOfDay('Dala ishlari qanday?') }
    else if (hr < 21) { setGreeting('Xayrli kech'); setTimeOfDay('Erta tongga tayyormisiz?') }
    else { setGreeting('Xayrli oqshom'); setTimeOfDay('Ertangi reja tayyor') }

    try {
      const saved = localStorage.getItem('smartagro_done_tasks')
      if (saved) setDoneTasks(JSON.parse(saved))
    } catch {
      // ignore
    }

    if (typeof window !== 'undefined') {
      setIsOnline(navigator.onLine)
      const onOnline = () => setIsOnline(true)
      const onOffline = () => setIsOnline(false)
      window.addEventListener('online', onOnline)
      window.addEventListener('offline', onOffline)

      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').catch(() => {})
      }

      return () => {
        window.removeEventListener('online', onOnline)
        window.removeEventListener('offline', onOffline)
      }
    }
  }, [])

  const toggleTask = (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    const next = { ...doneTasks, [id]: !doneTasks[id] }
    setDoneTasks(next)
    try {
      localStorage.setItem('smartagro_done_tasks', JSON.stringify(next))
    } catch {
      // ignore
    }
  }

  const handleAction = (action: typeof QUICK_ACTIONS[0]) => {
    if (action.modal) setActiveModal(action.modal)
    else if (action.path) router.push(action.path)
  }

  const initials = userName.split(' ').map((s) => s[0]).slice(0, 2).join('').toUpperCase() || 'F'
  const isXorazmUser = location.toLowerCase().includes('xorazm')

  return (
    <div className="page">
      {!isOnline && (
        <div className="alert alert-warning" style={{ marginTop: 14 }}>
          <div className="alert-icon">📴</div>
          <div style={{ flex: 1 }}>
            <div className="alert-title">Offline rejim</div>
            <div className="alert-text">Internet yo'q — tashxis suratlari vaqtincha saqlanadi va tarmoq qaytganda yuboriladi.</div>
          </div>
        </div>
      )}

      {/* Top row: avatar */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 20, marginBottom: 4 }}>
        <div className="home-avatar">{initials}</div>
      </div>

      {/* Editorial greeting */}
      <div style={{ marginBottom: 20, animation: 'fadeIn 0.5s 0.05s both' }}>
        <div style={{
          fontFamily: 'var(--mono)',
          fontSize: 10,
          letterSpacing: 2,
          color: 'var(--clay)',
          textTransform: 'uppercase',
          fontWeight: 600,
          marginBottom: 8,
        }}>
          {timeOfDay}
        </div>
        <div style={{
          fontFamily: 'var(--serif)',
          fontSize: 32,
          fontWeight: 700,
          color: 'var(--soil)',
          letterSpacing: '-0.8px',
          lineHeight: 1.05,
        }}>
          {greeting},
        </div>
        <div style={{
          fontFamily: 'var(--serif)',
          fontStyle: 'italic',
          fontWeight: 500,
          fontSize: 28,
          color: 'var(--leaf)',
          letterSpacing: '-0.5px',
          lineHeight: 1.1,
          marginTop: 2,
        }}>
          {userName}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            background: 'rgba(45, 106, 47, 0.08)',
            color: 'var(--leaf)',
            padding: '3px 9px',
            borderRadius: 6,
            fontWeight: 600,
            fontSize: 10.5,
            fontFamily: 'var(--mono)',
            letterSpacing: 0.8,
            textTransform: 'uppercase',
          }}>
            📍 {location}
          </span>
          {isXorazmUser && (
            <button
              onClick={() => setActiveModal('xorazm')}
              style={{
                background: 'rgba(200, 150, 42, 0.14)',
                color: '#92400e',
                border: 'none',
                padding: '3px 9px',
                borderRadius: 6,
                fontWeight: 700,
                fontSize: 10.5,
                cursor: 'pointer',
              }}
            >
              🏜️ Xorazm rejimi faol
            </button>
          )}
        </div>
      </div>

      {/* Weather with real callback */}
      <div style={{ animation: 'slideUpStrong 0.6s 0.1s both' }}>
        <WeatherCard defaultLocation={location} onWeatherLoaded={setWeather} />
      </div>

      {/* AI Vision & Yield Cockpit */}
      <div className="ai-cockpit">
        <div className="ai-cockpit-orb" />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div className="live-pill" style={{ marginBottom: 10 }}>
            <span className="live-dot" />
            SmartAgro Vision + RAG
          </div>
          <div style={{ fontFamily: 'var(--serif)', fontSize: 21, fontWeight: 700, lineHeight: 1.2, letterSpacing: '-0.4px' }}>
            Kasallikni rasm orqali <em style={{ color: 'var(--sprout)', fontStyle: 'italic' }}>aniqlang</em> va hosilni oshiring
          </div>
          <div style={{ fontSize: 12.5, color: 'rgba(245,240,232,0.72)', marginTop: 5 }}>
            100% o'zimizning lokal AI modeli — bargni skanerlaydi, dori dozasini beradi va +25–45% hosil rejasini tuzadi.
          </div>
        </div>
        <div className="cockpit-cta-row">
          <button type="button" className="cockpit-btn cockpit-btn-vision" onClick={() => router.push('/diagnose')}>
            <div style={{ fontSize: 18, marginBottom: 4 }}>🔬</div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>Bargni Skanerlash</div>
            <div style={{ fontSize: 10.5, opacity: 0.78, marginTop: 1 }}>Vision AI tashxis</div>
          </button>
          <button type="button" className="cockpit-btn cockpit-btn-yield" onClick={() => setActiveModal('yield')}>
            <div style={{ fontSize: 18, marginBottom: 4 }}>📈</div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>Hosildorlik +35%</div>
            <div style={{ fontSize: 10.5, color: 'var(--sprout)', marginTop: 1 }}>AI reja va foyda</div>
          </button>
        </div>
      </div>

      {/* Quick links to Outbreak Radar & Drone Market */}
      <div className="alert alert-info" style={{ animation: 'slideUpStrong 0.6s 0.2s both', cursor: 'pointer' }} onClick={() => router.push('/community')}>
        <div className="alert-icon">🛰️</div>
        <div style={{ flex: 1 }}>
          <div className="alert-title">Epidemiya Radari va Sun'iy Yo'ldosh</div>
          <div className="alert-text">Hududingizdagi kasallik xaritasi va tuman reytingini ko'rish uchun bosing →</div>
        </div>
      </div>

      {/* Quick actions */}
      <div className="editorial-rule" style={{ animation: 'fadeIn 0.6s 0.3s both' }}>
        <span className="editorial-rule-text">Tezkor harakatlar</span>
      </div>

      <div className="qa-grid stagger" style={{ animationDelay: '0.4s' }}>
        {QUICK_ACTIONS.map((action) => (
          <button key={action.id} className="qa-item" onClick={() => handleAction(action)}>
            <div className={`qa-icon ${action.color}`}>{action.icon}</div>
            <div className="qa-label">{action.label}</div>
          </button>
        ))}
      </div>

      {/* Interactive tasks */}
      <div className="s-title">
        <div>
          <div className="s-eyebrow">Bugun</div>
          <h2>Vazifalar <em>{3 - Object.values(doneTasks).filter(Boolean).length}</em></h2>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => setDoneTasks({})}>Yangilash</button>
      </div>

      <div className="stagger">
        <div className="task-card" onClick={() => router.push('/diagnose')} style={{ opacity: doneTasks.t1 ? 0.55 : 1 }}>
          <button
            type="button"
            onClick={(e) => toggleTask('t1', e)}
            style={{ background: 'none', border: 'none', fontSize: 18, cursor: 'pointer' }}
            aria-label="Vazifani belgilash"
          >
            {doneTasks.t1 ? '✅' : '⬜'}
          </button>
          <div className="task-icon" style={{ background: 'linear-gradient(135deg, rgba(245,158,11,0.16), rgba(245,158,11,0.06))', color: 'var(--amber)' }}>🔬</div>
          <div className="task-body">
            <div className="task-title" style={{ textDecoration: doneTasks.t1 ? 'line-through' : 'none' }}>Ekin barglarini AI bilan tekshiring</div>
            <div className="task-meta">
              <span className="chip chip-amber">Bugun</span>
              <span>📷 Surat oling (+25 ball)</span>
            </div>
          </div>
          <div style={{ color: '#bba898', fontSize: 18 }}>›</div>
        </div>

        <div className="task-card" onClick={() => setActiveModal('irrigation')} style={{ opacity: doneTasks.t2 ? 0.55 : 1 }}>
          <button
            type="button"
            onClick={(e) => toggleTask('t2', e)}
            style={{ background: 'none', border: 'none', fontSize: 18, cursor: 'pointer' }}
            aria-label="Vazifani belgilash"
          >
            {doneTasks.t2 ? '✅' : '⬜'}
          </button>
          <div className="task-icon" style={{ background: 'linear-gradient(135deg, rgba(59,130,246,0.14), rgba(59,130,246,0.05))', color: 'var(--sky)' }}>💧</div>
          <div className="task-body">
            <div className="task-title" style={{ textDecoration: doneTasks.t2 ? 'line-through' : 'none' }}>Aqlli sug'orish normasini hisoblang</div>
            <div className="task-meta">
              <span className="chip chip-sky">{weather?.current ? `${Math.round(weather.current.temperature_2m)}°C` : 'Jonli'}</span>
              <span>Real ob-havo asosida</span>
            </div>
          </div>
          <div style={{ color: '#bba898', fontSize: 18 }}>›</div>
        </div>

        <div className="task-card" onClick={() => router.push('/market')} style={{ opacity: doneTasks.t3 ? 0.55 : 1 }}>
          <button
            type="button"
            onClick={(e) => toggleTask('t3', e)}
            style={{ background: 'none', border: 'none', fontSize: 18, cursor: 'pointer' }}
            aria-label="Vazifani belgilash"
          >
            {doneTasks.t3 ? '✅' : '⬜'}
          </button>
          <div className="task-icon" style={{ background: 'linear-gradient(135deg, rgba(45,106,47,0.14), rgba(45,106,47,0.06))', color: 'var(--leaf)' }}>🚁</div>
          <div className="task-body">
            <div className="task-title" style={{ textDecoration: doneTasks.t3 ? 'line-through' : 'none' }}>Dron xizmati yoki Forward kontrakt</div>
            <div className="task-meta">
              <span className="chip chip-green">Bozor</span>
              <span>QR pasport + oldindan sotuv</span>
            </div>
          </div>
          <div style={{ color: '#bba898', fontSize: 18 }}>›</div>
        </div>
      </div>

      {/* Insight section */}
      <div className="editorial-rule" style={{ animation: 'fadeIn 0.6s 0.6s both' }}>
        <span className="editorial-rule-text">Bilim Markazi</span>
      </div>

      <div style={{
        background: 'linear-gradient(135deg, var(--soil) 0%, var(--earth) 100%)',
        borderRadius: 20,
        padding: 24,
        color: 'var(--cream)',
        marginBottom: 16,
        position: 'relative',
        overflow: 'hidden',
        animation: 'slideUpStrong 0.6s 0.7s both',
      }}>
        <div style={{
          position: 'absolute',
          top: -40, right: -40,
          width: 180, height: 180,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(134,239,172,0.3) 0%, transparent 60%)',
          filter: 'blur(20px)',
        }}></div>

        <div style={{
          fontFamily: 'var(--mono)',
          fontSize: 10,
          letterSpacing: 2,
          color: 'var(--sprout)',
          textTransform: 'uppercase',
          marginBottom: 8,
        }}>
          📖 Maslahat
        </div>

        <div style={{
          fontFamily: 'var(--serif)',
          fontSize: 20,
          fontWeight: 600,
          lineHeight: 1.3,
          marginBottom: 8,
          letterSpacing: '-0.3px',
          position: 'relative',
        }}>
          Sho'rlangan tuproqda hosildorlikni qanday saqlash mumkin?
        </div>

        <div style={{
          fontFamily: 'var(--serif)',
          fontStyle: 'italic',
          fontSize: 13.5,
          color: 'rgba(245,240,232,0.75)',
          lineHeight: 1.6,
          position: 'relative',
        }}>
          Kuzgi sho'r yuvish, tomchilatib sug'orish va kaliyli oziqlantirish hosilni 25–35% oshiradi. Batafsil "Xorazm" tugmasini bosing.
        </div>
      </div>

      {/* Modals */}
      {activeModal === 'irrigation' && <IrrigationModal onClose={() => setActiveModal(null)} weather={weather} />}
      {activeModal === 'fertilizer' && <FertilizerModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'xorazm' && <XorazmModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'rotation' && <RotationModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'carbon' && <CarbonModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'twin' && <TwinModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'sensor' && <SensorModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'yield' && (
        <YieldModal
          onClose={() => setActiveModal(null)}
          onAskAi={(q) => router.push(`/agronom?q=${encodeURIComponent(q)}`)}
        />
      )}
    </div>
  )
}
