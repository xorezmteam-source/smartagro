'use client'

import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useState } from 'react'
import { useLanguage, LanguageSwitcher } from '@/lib/i18n'

export default function TopBar({ userName }: { userName?: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const { t } = useLanguage()
  const [menuOpen, setMenuOpen] = useState(false)

  const navLinks = [
    { href: '/', label: t.nav.home, icon: '🏠' },
    { href: '/diagnose', label: t.nav.diagnose, icon: '🔬' },
    { href: '/agronom', label: t.nav.agronom, icon: '🌱' },
    { href: '/community', label: t.nav.community, icon: '👥' },
    { href: '/market', label: t.nav.market, icon: '🛒' },
  ]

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
            <div className="tb-name">Fermer<span>chi</span></div>
            <div className="tb-tagline">{t.nav.tagline}</div>
          </div>
        </div>

        {/* Desktop horizontal nav */}
        <nav className="tb-nav" aria-label="Asosiy menyu">
          {navLinks.map((item) => (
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
          <LanguageSwitcher dark />
          <div className="live-pill" style={{ display: 'none' }}>
            <span className="live-dot" />
            {t.nav.aiActive}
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
              top: 66,
              right: 20,
              background: '#fff',
              borderRadius: 16,
              boxShadow: '0 20px 60px rgba(4,13,10,0.22)',
              padding: 8,
              minWidth: 230,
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
                  {t.nav.aiActive}
                </div>
              </div>
            )}

            <button
              type="button"
              className="btn btn-ghost btn-block btn-sm"
              style={{ justifyContent: 'flex-start', marginBottom: 4 }}
              onClick={() => { setMenuOpen(false); router.push('/profile') }}
            >
              👤 {t.nav.profile}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-block btn-sm"
              style={{ justifyContent: 'flex-start', marginBottom: 4 }}
              onClick={() => { setMenuOpen(false); router.push('/admin') }}
            >
              🩺 {t.nav.admin}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-block btn-sm"
              style={{ justifyContent: 'flex-start', color: 'var(--danger)' }}
              onClick={handleSignOut}
            >
              🚪 {t.nav.logout}
            </button>
          </div>
        </div>
      )}
    </>
  )
}
