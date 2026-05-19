'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { getBrowserLocation, loadLocationCache, saveLocationCache } from '@/lib/geolocation'
import { showToast } from '@/components/Toast'

export default function LocationDetector() {
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    // Agar cache bo'lsa — so'rama
    if (loadLocationCache()) return
    
    // 3 soniya kutib so'raymiz (UX uchun)
    const t = setTimeout(() => setShow(true), 3000)
    return () => clearTimeout(t)
  }, [])

  const enable = async () => {
    setLoading(true)
    try {
      const loc = await getBrowserLocation()
      saveLocationCache(loc)
      
      // Profilga ham saqlash
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        await supabase.from('profiles').update({
          lat: loc.latitude,
          lng: loc.longitude,
          location: loc.region || 'Noma\'lum hudud',
        }).eq('id', user.id)
      }

      showToast(`📍 ${loc.region} aniqlandi`)
      setShow(false)
      // Sahifa qayta yuklanadi — yangi joyga moslashish uchun
      setTimeout(() => window.location.reload(), 500)
    } catch (e: any) {
      showToast(e.message || 'Joylashuv aniqlanmadi')
      setShow(false)
    } finally {
      setLoading(false)
    }
  }

  const skip = () => {
    // Saqlab qo'yamiz — qayta so'ramaslik uchun
    saveLocationCache({ latitude: 41.3111, longitude: 69.2401, region: 'Toshkent shahar' })
    setShow(false)
  }

  if (!show) return null

  return (
    <div style={{
      position: 'fixed',
      bottom: 90,
      left: '50%',
      transform: 'translateX(-50%)',
      width: 'calc(100% - 36px)',
      maxWidth: 444,
      background: 'linear-gradient(135deg, var(--soil), var(--earth))',
      color: 'var(--cream)',
      borderRadius: 16,
      padding: '14px 16px',
      boxShadow: '0 8px 32px rgba(26,18,8,0.3)',
      zIndex: 60,
      animation: 'slideUp 0.4s cubic-bezier(0.2,0.7,0.2,1)',
      display: 'flex',
      alignItems: 'center',
      gap: 12,
    }}>
      <div style={{ fontSize: 28 }}>📍</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontFamily: 'var(--font-fraunces), serif',
          fontSize: 14,
          fontWeight: 600,
          lineHeight: 1.2,
          marginBottom: 2,
        }}>
          Joylashuvingizni aniqlaymizmi?
        </div>
        <div style={{ fontSize: 11.5, color: 'rgba(245,240,232,0.65)', lineHeight: 1.4 }}>
          Aniq ob-havo va viloyatdagi kasalliklar uchun
        </div>
      </div>
      <button
        onClick={skip}
        style={{
          background: 'rgba(255,255,255,0.08)',
          border: 'none',
          color: 'var(--cream)',
          padding: '8px 10px',
          borderRadius: 8,
          fontSize: 12,
          cursor: 'pointer',
        }}
      >Yo'q</button>
      <button
        onClick={enable}
        disabled={loading}
        style={{
          background: 'var(--sprout)',
          border: 'none',
          color: 'var(--soil)',
          padding: '8px 12px',
          borderRadius: 8,
          fontSize: 12,
          fontWeight: 600,
          cursor: loading ? 'wait' : 'pointer',
        }}
      >
        {loading ? '...' : 'Ha'}
      </button>
    </div>
  )
}
