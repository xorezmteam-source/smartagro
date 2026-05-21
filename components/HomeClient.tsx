'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import WeatherCard from '@/components/WeatherCard'
import { IrrigationModal, RotationModal, CarbonModal, TwinModal } from '@/components/modals'
import { createClient } from '@/lib/supabase/client'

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

const TIPS = [
  {
    title: "Pomidor barglari sariqarishi nima sababdan?",
    body: "Eng ko'p uchraydigan 5 ta sabab va ularni qanday hal qilish — qisqa qo'llanma.",
    icon: '🍅',
  },
  {
    title: "Paxta ko'sak qurtiga qarshi kurash",
    body: "Biologik va kimyoviy usullar. Feromon tutqichlar qachon qo'yiladi?",
    icon: '☁️',
  },
  {
    title: "Tomchilatib sug'orish — 40% suv tejash",
    body: "O'rnatish xarajati 2 yilda qoplanadi. Hisob-kitob va tavsiyalar.",
    icon: '💧',
  },
]

export default function HomeClient({ userName, location }: HomeClientProps) {
  const router = useRouter()
  const [activeModal, setActiveModal] = useState<string | null>(null)
  const [greeting, setGreeting] = useState('Assalomu alaykum')
  const [timeOfDay, setTimeOfDay] = useState('')
  const [stats, setStats] = useState({ diagnoses: 0, chats: 0, listings: 0 })
  const [tipIndex, setTipIndex] = useState(0)
  const [statsLoaded, setStatsLoaded] = useState(false)

  useEffect(() => {
    const hr = new Date().getHours()
    if (hr < 6) { setGreeting('Yaxshi tun'); setTimeOfDay('Tunda ham AI yoningizda') }
    else if (hr < 12) { setGreeting('Xayrli tong'); setTimeOfDay('Bugun nima qilamiz?') }
    else if (hr < 17) { setGreeting('Xayrli kun'); setTimeOfDay('Dala ishlari qanday?') }
    else if (hr < 21) { setGreeting('Xayrli kech'); setTimeOfDay('Erta tongga tayyormisiz?') }
    else { setGreeting("Xayrli oqshom"); setTimeOfDay('Ertangi reja tayyor') }

    // Tip rotation
    const interval = setInterval(() => {
      setTipIndex(i => (i + 1) % TIPS.length)
    }, 8000)

    // Load real stats
    const loadStats = async () => {
      try {
        const supabase = createClient()
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return

        const [diag, chats, listings] = await Promise.all([
          supabase.from('diagnoses').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
          supabase.from('chat_messages').select('*', { count: 'exact', head: true }).eq('user_id', user.id).eq('role', 'user'),
          supabase.from('marketplace_listings').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
        ])
        setStats({
          diagnoses: diag.count || 0,
          chats: chats.count || 0,
          listings: listings.count || 0,
        })
        setStatsLoaded(true)
      } catch {}
    }
    loadStats()

    return () => clearInterval(interval)
  }, [])

  const handleAction = (action: typeof QUICK_ACTIONS[0]) => {
    if (action.modal) setActiveModal(action.modal)
    else if (action.path) router.push(action.path)
  }

  const initials = userName.split(' ').map(s => s[0]).slice(0, 2).join('').toUpperCase() || 'F'
  const tip = TIPS[tipIndex]

  return (
    <div className="page">
      {/* Top row: avatar */}
      <div style={{
        display: 'flex',
        justifyContent: 'flex-end',
        paddingTop: 20,
        marginBottom: 4,
      }}>
        <div
          className="home-avatar"
          onClick={() => router.push('/profile')}
          role="button"
          aria-label="Profil"
        >
          {initials}
        </div>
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
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
          }}>
            <span className="live-dot"></span>
            <span style={{ fontSize: 10, color: 'var(--leaf)', fontWeight: 600 }}>JONLI</span>
          </span>
        </div>
      </div>

      {/* Stats row — real data */}
      {statsLoaded && (stats.diagnoses > 0 || stats.chats > 0 || stats.listings > 0) && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 8,
          marginBottom: 16,
          animation: 'fadeIn 0.5s 0.15s both',
        }}>
          {[
            { v: stats.diagnoses, l: 'Tashxis', icon: '🔬', color: 'var(--leaf)' },
            { v: stats.chats, l: 'Savol', icon: '💬', color: 'var(--sky)' },
            { v: stats.listings, l: "E'lon", icon: '🏷️', color: 'var(--amber)' },
          ].map((s, i) => (
            <div key={i} className="stat-card" style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 18, marginBottom: 4 }}>{s.icon}</div>
              <div className="stat-value" style={{ fontSize: 24, color: s.color }}>{s.v}</div>
              <div className="stat-label">{s.l}</div>
            </div>
          ))}
        </div>
      )}

      {/* Weather - 3D tilt */}
      <div style={{ animation: 'slideUpStrong 0.6s 0.1s both' }}>
        <WeatherCard defaultLocation={location} />
      </div>

      {/* Satellite info banner */}
      <div
        className="alert alert-info"
        style={{ animation: 'slideUpStrong 0.6s 0.2s both', cursor: 'pointer' }}
        onClick={() => setActiveModal('twin')}
      >
        <div className="alert-icon">🛰️</div>
        <div style={{ flex: 1 }}>
          <div className="alert-title">Sun'iy yo'ldosh tahlili</div>
          <div className="alert-text">Sentinel-2 dan haftalik NDVI ma'lumotlari yangilandi. Ko'rish uchun bosing →</div>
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
            className="qa-item ripple"
            onClick={() => handleAction(action)}
            aria-label={action.label}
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
        <button className="btn btn-ghost btn-sm" onClick={() => router.push('/diagnose')}>
          Hammasi →
        </button>
      </div>

      <div className="stagger">
        <div className="task-card glow-on-hover" onClick={() => router.push('/diagnose')}>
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

        <div className="task-card glow-on-hover" onClick={() => setActiveModal('irrigation')}>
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

        <div className="task-card glow-on-hover" onClick={() => router.push('/market')}>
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

      {/* Rotating tip section */}
      <div className="editorial-rule" style={{ animation: 'fadeIn 0.6s 0.6s both' }}>
        <span className="editorial-rule-text">Bilim Markazi</span>
      </div>

      <div
        key={tipIndex}
        style={{
          background: 'linear-gradient(135deg, var(--soil) 0%, var(--earth) 100%)',
          borderRadius: 20,
          padding: 24,
          color: 'var(--cream)',
          marginBottom: 16,
          position: 'relative',
          overflow: 'hidden',
          animation: 'fadeIn 0.5s ease-out',
          cursor: 'pointer',
        }}
        onClick={() => router.push('/agronom')}
      >
        <div style={{
          position: 'absolute',
          top: -40, right: -40,
          width: 180, height: 180,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(134,239,172,0.3) 0%, transparent 60%)',
          filter: 'blur(20px)',
          pointerEvents: 'none',
        }}></div>

        <div style={{
          fontFamily: 'var(--mono)',
          fontSize: 10,
          letterSpacing: 2,
          color: 'var(--sprout)',
          textTransform: 'uppercase',
          marginBottom: 8,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
        }}>
          <span>{tip.icon}</span>
          <span>📖 Maslahat</span>
          {/* Tip dots */}
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
            {TIPS.map((_, i) => (
              <div key={i} style={{
                width: i === tipIndex ? 16 : 5,
                height: 5,
                borderRadius: 3,
                background: i === tipIndex ? 'var(--sprout)' : 'rgba(134,239,172,0.3)',
                transition: 'all 0.3s',
              }}></div>
            ))}
          </div>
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
          {tip.title}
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
          {tip.body}
        </div>

        <button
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
            fontFamily: 'var(--sans)',
          }}
        >
          AI ga so'rang
          <span>→</span>
        </button>
      </div>

      {/* Premium upsell */}
      <div style={{
        background: 'linear-gradient(135deg, rgba(200,150,42,0.08), rgba(200,150,42,0.03))',
        border: '1px solid rgba(200,150,42,0.2)',
        borderRadius: 16,
        padding: '14px 16px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        marginBottom: 8,
        cursor: 'pointer',
      }}
        onClick={() => router.push('/profile')}
      >
        <div style={{ fontSize: 28 }}>⭐</div>
        <div style={{ flex: 1 }}>
          <div style={{
            fontFamily: 'var(--serif)',
            fontSize: 14,
            fontWeight: 600,
            color: 'var(--soil)',
            marginBottom: 2,
          }}>Premium tarif — tez kunda</div>
          <div style={{ fontSize: 12, color: '#7a6850' }}>
            Cheksiz tashxis · SMS hisobotlar · 49,000 so'm/oy
          </div>
        </div>
        <div style={{ color: '#bba898', fontSize: 16 }}>›</div>
      </div>

      {/* Modals */}
      {activeModal === 'irrigation' && <IrrigationModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'rotation' && <RotationModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'carbon' && <CarbonModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'twin' && <TwinModal onClose={() => setActiveModal(null)} />}
    </div>
  )
}
