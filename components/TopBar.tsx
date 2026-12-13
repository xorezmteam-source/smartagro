'use client'

import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useState } from 'react'

export default function TopBar({ userName }: { userName?: string }) {
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)

  const handleSignOut = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <>
      <header className="topbar">
        {/* Premium brand mark — leaf icon + wordmark */}
        <div className="tb-brand">
          <div className="tb-mark">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              {/* Stylized leaf with stem — premium brand mark */}
              <path
                d="M12 3C7.5 3 4 6.5 4 11c0 4.5 3.5 8 8 8 0-4.5 3.5-8 8-8 0-4.5-3.5-8-8-8z"
                fill="url(#leafGrad)"
                opacity="0.9"
              />
              <path
                d="M12 19V12"
                stroke="#86efac"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path
                d="M12 14L8 10M12 14L16 10"
                stroke="#86efac"
                strokeWidth="1.4"
                strokeLinecap="round"
                opacity="0.6"
              />
              <defs>
                <linearGradient id="leafGrad" x1="4" y1="3" x2="20" y2="19" gradientUnits="userSpaceOnUse">
                  <stop offset="0" stopColor="#86efac"/>
                  <stop offset="0.5" stopColor="#4caf50"/>
                  <stop offset="1" stopColor="#2d6a2f"/>
                </linearGradient>
              </defs>
            </svg>
          </div>
          <div className="tb-wordmark">
            <div className="tb-name">Smart<span>Agro</span></div>
            <div className="tb-tagline">FERMER · AI</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div className="live-pill">
            <span className="live-dot" />
            VISION AI
          </div>
          <div style={{
            padding: '7px 10px',
            borderRadius: 9,
            background: 'rgba(255,255,255,0.06)',
            fontSize: 10.5,
            fontWeight: 600,
            color: 'rgba(245,240,232,0.85)',
            letterSpacing: '0.8px',
            textTransform: 'uppercase',
            border: '1px solid rgba(255,255,255,0.04)',
            fontFamily: 'var(--mono)',
          }}>UZ</div>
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
            background: 'rgba(15,10,4,0.4)',
            backdropFilter: 'blur(4px)',
          }}
          onClick={() => setMenuOpen(false)}
        >
          <div
            style={{
              position: 'absolute',
              top: 68,
              right: 16,
              background: 'var(--paper)',
              borderRadius: 16,
              boxShadow: '0 20px 60px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.05)',
              padding: 8,
              minWidth: 220,
              animation: 'scaleIn 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)',
              transformOrigin: 'top right',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {userName && (
              <div style={{ 
                padding: '12px 14px', 
                borderBottom: '1px solid rgba(0,0,0,0.06)',
                marginBottom: 4,
              }}>
                <div style={{ 
                  fontFamily: 'var(--serif)',
                  fontSize: 15, 
                  fontWeight: 700, 
                  color: 'var(--soil)',
                  letterSpacing: '-0.2px',
                }}>{userName}</div>
                <div style={{ 
                  fontSize: 10.5, 
                  color: 'var(--leaf)',
                  fontFamily: 'var(--mono)',
                  letterSpacing: 0.8,
                  textTransform: 'uppercase',
                  fontWeight: 600,
                  marginTop: 2,
                }}>🌱 Bepul tier</div>
              </div>
            )}
            <button
              className="btn btn-ghost btn-block btn-sm"
              style={{ justifyContent: 'flex-start', marginTop: 4 }}
              onClick={() => { setMenuOpen(false); router.push('/profile') }}
            >
              ⚙️ Profil
            </button>
            <button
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
