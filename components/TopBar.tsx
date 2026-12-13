'use client'

import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useState } from 'react'

const NAV_LINKS = [
  { href: '/', label: 'Bosh sahifa', icon: '🏠' },
  { href: '/diagnose', label: 'Vision Tashxis', icon: '🔬' },
  { href: '/agronom', label: 'AI Agronom', icon: '🌱' },
  { href: '/community', label: 'Hamjamiyat', icon: '👥' },
  { href: '/market', label: 'Bozor', icon: '🛒' },
]

export default function TopBar({ userName }: { userName?: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)

  const handleSignOut = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href))

  return (
    <>
      <header className="topbar">
        <div className="tb-brand" onClick={() => router.push('/')}>
          <div className="tb-mark">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 3C7.2 3 4 6.7 4 11.2c0 4.4 3.5 7.8 8 9.8 4.5-2 8-5.4 8-9.8C20 6.7 16.8 3 12 3z"
                fill="url(#leafGradTop)"
              />
              <path d="M12 19V9M12 13l-3.5-3M12 15l3.5-3" stroke="#ecfdf5" strokeWidth="1.7" strokeLinecap="round" />
              <defs>
                <linearGradient id="leafGradTop" x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#6ee7b7" />
                  <stop offset="1" stopColor="#059669" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <div>
            <div className="tb-name">Smart<span>Agro</span></div>
            <div className="tb-tagline">VISION · AI</div>
          </div>
        </div>

        {/* Desktop horizontal nav */}
        <nav className="tb-nav" aria-label="Asosiy menyu">
          {NAV_LINKS.map((item) => (
            <button
              key={item.href}
              type="button"
              className={'tb-nav-link' + (isActive(item.href) ? ' active' : '')}
              onClick={() => router.push(item.href)}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div className="live-pill">
            <span className="live-dot" />
            AI FAOL
          </div>
          <button className="tb-btn" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menyu">
            👤
          </button>
        </div>
      </header>

      {menuOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99,
            background: 'rgba(4,13,10,0.45)',
            backdropFilter: 'blur(4px)',
          }}
          onClick={() => setMenuOpen(false)}
        >
          <div
            style={{
              position: 'absolute',
              top: 72,
              right: 20,
              background: '#fff',
              borderRadius: 16,
              boxShadow: '0 20px 60px rgba(4,13,10,0.22)',
              padding: 8,
              minWidth: 220,
              animation: 'scaleIn 0.2s ease-out',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {userName && (
              <div style={{ padding: '10px 12px', borderBottom: '1px solid #f1f5f9', marginBottom: 4 }}>
                <div style={{ fontFamily: 'var(--serif)', fontSize: 15, fontWeight: 700, color: 'var(--soil)' }}>
                  {userName}
                </div>
                <div style={{ fontSize: 10.5, color: 'var(--leaf)', fontFamily: 'var(--mono)', fontWeight: 700, marginTop: 2 }}>
                  FAOL HISOB
                </div>
              </div>
            )}

            <button
              type="button"
              className="btn btn-ghost btn-block btn-sm"
              style={{ justifyContent: 'flex-start', marginBottom: 4 }}
              onClick={() => { setMenuOpen(false); router.push('/profile') }}
            >
              👤 Profil va Kredit Skoring
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-block btn-sm"
              style={{ justifyContent: 'flex-start', marginBottom: 4 }}
              onClick={() => { setMenuOpen(false); router.push('/admin') }}
            >
              🩺 Agronom Tasdiqlash (/admin)
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-block btn-sm"
              style={{ justifyContent: 'flex-start', color: 'var(--danger)' }}
              onClick={handleSignOut}
            >
              🚪 Chiqish
            </button>
          </div>
        </div>
      )}
    </>
  )
}
