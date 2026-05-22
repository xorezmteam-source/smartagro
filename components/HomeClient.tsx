'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import WeatherCard from '@/components/WeatherCard'
import { IrrigationModal, RotationModal, CarbonModal, TwinModal } from '@/components/modals'

interface HomeClientProps {
  userName: string
  location: string
}

const QUICK_ACTIONS = [
  { id: 'scan', icon: '🔬', label: 'Skanerla', color: 'qa-i-green', path: '/diagnose' },
  { id: 'water', icon: '💧', label: 'Suv', color: 'qa-i-sky', modal: 'irrigation' },
  { id: 'pest', icon: '🐛', label: 'Zararkunanda', color: 'qa-i-rust', path: '/community' },
  { id: 'market', icon: '🏷️', label: 'Sotish', color: 'qa-i-amber', path: '/market' },
  { id: 'field', icon: '🌾', label: 'Dala', color: 'qa-i-gold', modal: 'twin' },
  { id: 'rotation', icon: '🔄', label: 'Almashlab', color: 'qa-i-purple', modal: 'rotation' },
  { id: 'community', icon: '🤝', label: 'Birga ol', color: 'qa-i-pink', path: '/community' },
  { id: 'carbon', icon: '🌍', label: 'Carbon', color: 'qa-i-teal', modal: 'carbon' },
]

export default function HomeClient({ userName, location }: HomeClientProps) {
  const router = useRouter()
  const [activeModal, setActiveModal] = useState<string | null>(null)
  const [greeting, setGreeting] = useState('Assalomu alaykum')
  const [timeOfDay, setTimeOfDay] = useState('')

  useEffect(() => {
    const hr = new Date().getHours()
    if (hr < 6) { setGreeting('Yaxshi tun'); setTimeOfDay('Tunda ham AI yoningizda') }
    else if (hr < 12) { setGreeting('Xayrli tong'); setTimeOfDay('Bugun nima qilamiz?') }
    else if (hr < 17) { setGreeting('Xayrli kun'); setTimeOfDay('Dala ishlari qanday?') }
    else if (hr < 21) { setGreeting('Xayrli kech'); setTimeOfDay('Erta tongga tayyormisiz?') }
    else { setGreeting("Xayrli oqshom"); setTimeOfDay('Ertangi reja tayyor') }
  }, [])

  const handleAction = (action: typeof QUICK_ACTIONS[0]) => {
    if (action.modal) setActiveModal(action.modal)
    else if (action.path) router.push(action.path)
  }

  const initials = userName.split(' ').map(s => s[0]).slice(0, 2).join('').toUpperCase() || 'F'

  return (
    <div className="page">
      {/* Top row: just avatar floats right */}
      <div style={{
        display: 'flex',
        justifyContent: 'flex-end',
        paddingTop: 20,
        marginBottom: 4,
      }}>
        <div className="home-avatar">{initials}</div>
      </div>

      {/* Editorial greeting — full width, stacked vertically */}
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
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          marginTop: 10,
          fontSize: 12.5,
          color: '#7a6850',
          fontFamily: 'var(--mono)',
          letterSpacing: 0.5,
        }}>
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
            letterSpacing: 0.8,
            textTransform: 'uppercase',
          }}>
            📍 {location}
          </span>
        </div>
      </div>

      {/* Weather - 3D tilt */}
      <div style={{ animation: 'slideUpStrong 0.6s 0.1s both' }}>
        <WeatherCard defaultLocation={location} />
      </div>

      {/* Satellite info banner */}
      <div className="alert alert-info" style={{ animation: 'slideUpStrong 0.6s 0.2s both' }}>
        <div className="alert-icon">🛰️</div>
        <div style={{ flex: 1 }}>
          <div className="alert-title">Sun'iy yo'ldosh tahlili</div>
          <div className="alert-text">Sentinel-2 dan haftalik NDVI ma'lumotlari yangilandi. Maydonni ko'rish uchun "Dala" tugmasini bosing.</div>
        </div>
      </div>

      {/* Quick actions */}
      <div className="editorial-rule" style={{ animation: 'fadeIn 0.6s 0.3s both' }}>
        <span className="editorial-rule-text">Tezkor harakatlar</span>
      </div>

      <div className="qa-grid stagger" style={{ animationDelay: '0.4s' }}>
        {QUICK_ACTIONS.map(action => (
          <button
            key={action.id}
            className="qa-item"
            onClick={() => handleAction(action)}
          >
            <div className={`qa-icon ${action.color}`}>{action.icon}</div>
            <div className="qa-label">{action.label}</div>
          </button>
        ))}
      </div>

      {/* Today's tasks section */}
      <div className="s-title">
        <div>
          <div className="s-eyebrow">Bugun</div>
          <h2>Vazifalar <em>3</em></h2>
        </div>
        <button className="btn btn-ghost btn-sm">Hammasi →</button>
      </div>

      <div className="stagger">
        <div className="task-card" onClick={() => router.push('/diagnose')}>
          <div className="task-icon" style={{ background: 'linear-gradient(135deg, rgba(245,158,11,0.16), rgba(245,158,11,0.06))', color: 'var(--amber)' }}>🔬</div>
          <div className="task-body">
            <div className="task-title">Pomidor barglarini tekshiring</div>
            <div className="task-meta">
              <span className="chip chip-amber">Bugun</span>
              <span>📷 Surat oling</span>
            </div>
          </div>
          <div style={{ color: '#bba898', fontSize: 18 }}>›</div>
        </div>

        <div className="task-card" onClick={() => setActiveModal('irrigation')}>
          <div className="task-icon" style={{ background: 'linear-gradient(135deg, rgba(59,130,246,0.14), rgba(59,130,246,0.05))', color: 'var(--sky)' }}>💧</div>
          <div className="task-body">
            <div className="task-title">Sug'orish vaqti yetdi</div>
            <div className="task-meta">
              <span className="chip chip-sky">Ertaga</span>
              <span>~ 3,500 litr</span>
            </div>
          </div>
          <div style={{ color: '#bba898', fontSize: 18 }}>›</div>
        </div>

        <div className="task-card" onClick={() => router.push('/market')}>
          <div className="task-icon" style={{ background: 'linear-gradient(135deg, rgba(45,106,47,0.14), rgba(45,106,47,0.06))', color: 'var(--leaf)' }}>📊</div>
          <div className="task-body">
            <div className="task-title">Bozor narxlari yangilandi</div>
            <div className="task-meta">
              <span className="chip chip-green">+12%</span>
              <span>Pomidor — yaxshi vaqt</span>
            </div>
          </div>
          <div style={{ color: '#bba898', fontSize: 18 }}>›</div>
        </div>
      </div>

      {/* Insight section - editorial style */}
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
          Pomidor barglari sariqarishi nima sababdan?
        </div>

        <div style={{
          fontFamily: 'var(--serif)',
          fontStyle: 'italic',
          fontSize: 13.5,
          color: 'rgba(245,240,232,0.7)',
          marginBottom: 16,
          lineHeight: 1.5,
          position: 'relative',
        }}>
          Eng ko'p uchraydigan 5 ta sabab va ularni qanday hal qilish — qisqa qo'llanma.
        </div>

        <button
          onClick={() => router.push('/agronom')}
          style={{
            background: 'rgba(134,239,172,0.15)',
            border: '1px solid rgba(134,239,172,0.3)',
            color: 'var(--sprout)',
            padding: '9px 16px',
            borderRadius: 10,
            fontSize: 12.5,
            fontWeight: 600,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            position: 'relative',
            transition: 'all 0.2s',
          }}
        >
          AI ga so'rang
          <span>→</span>
        </button>
      </div>

      {/* Modals */}
      {activeModal === 'irrigation' && <IrrigationModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'rotation' && <RotationModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'carbon' && <CarbonModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'twin' && <TwinModal onClose={() => setActiveModal(null)} />}
    </div>
  )
}
