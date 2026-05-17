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
        <div className="tb-logo">Smart <span>Agro</span> AI</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{
            padding: '6px 10px',
            borderRadius: 8,
            background: 'rgba(255,255,255,0.06)',
            fontSize: 11,
            fontWeight: 500,
            color: 'rgba(245,240,232,0.8)',
            letterSpacing: '0.5px',
            textTransform: 'uppercase'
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
            background: 'rgba(0,0,0,0.3)',
          }}
          onClick={() => setMenuOpen(false)}
        >
          <div
            style={{
              position: 'absolute',
              top: 60,
              right: 16,
              background: 'var(--paper)',
              borderRadius: 14,
              boxShadow: '0 10px 40px rgba(0,0,0,0.2)',
              padding: 8,
              minWidth: 200,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {userName && (
              <div style={{ padding: '8px 12px', borderBottom: '1px solid rgba(0,0,0,0.06)' }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--soil)' }}>{userName}</div>
                <div style={{ fontSize: 11, color: '#7a6850' }}>Free tier</div>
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
