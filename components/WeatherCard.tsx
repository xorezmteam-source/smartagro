'use client'

import { useEffect, useState } from 'react'
import { L } from '@/lib/constants'
import { evaluateSprayWindow, WeatherSnapshot } from '@/lib/agro-features'
import { getBrowserLocation, getIPLocation, loadLocationCache, saveLocationCache, UserLocation } from '@/lib/geolocation'

export default function WeatherCard({
  defaultLocation = 'Toshkent viloyati',
  onWeatherLoaded,
}: {
  defaultLocation?: string
  onWeatherLoaded?: (weather: WeatherSnapshot) => void
}) {
  const [data, setData] = useState<WeatherSnapshot | null>(null)
  const [location, setLocation] = useState<UserLocation | null>(null)
  const [locStatus, setLocStatus] = useState<'loading' | 'gps' | 'ip' | 'fallback'>('loading')
  const [showAll16, setShowAll16] = useState(false)

  const fetchWeather = (lat: number, lng: number) => {
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,relative_humidity_2m&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,et0_fao_evapotranspiration,wind_speed_10m_max&forecast_days=16&timezone=auto`
    )
      .then((r) => r.json())
      .then((json: WeatherSnapshot) => {
        setData(json)
        onWeatherLoaded?.(json)
      })
      .catch(() => setData(null))
  }

  useEffect(() => {
    const cached = loadLocationCache()
    if (cached) {
      setLocation(cached)
      setLocStatus('gps')
      fetchWeather(cached.latitude, cached.longitude)
      return
    }

    getBrowserLocation()
      .then((loc) => {
        setLocation(loc)
        setLocStatus('gps')
        saveLocationCache(loc)
        fetchWeather(loc.latitude, loc.longitude)
      })
      .catch(async () => {
        try {
          const ipLoc = await getIPLocation()
          if (ipLoc) {
            setLocation(ipLoc)
            setLocStatus('ip')
            saveLocationCache(ipLoc)
            fetchWeather(ipLoc.latitude, ipLoc.longitude)
          } else {
            throw new Error('IP location failed')
          }
        } catch {
          setLocation({ latitude: 41.3111, longitude: 69.2401, region: defaultLocation || 'Toshkent shahar' })
          setLocStatus('fallback')
          fetchWeather(41.3111, 69.2401)
        }
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const displayRegion = location?.region || defaultLocation
  const sourceIcon = locStatus === 'gps' ? '📍' : locStatus === 'ip' ? '🌐' : '📍'

  if (!data?.current) {
    return (
      <div className="wcard">
        <div className="wcard-top">
          <div style={{ flex: 1 }}>
            <div className="wcard-loc">{sourceIcon} {displayRegion}</div>
            <div className="skeleton-line" style={{ width: 108, height: 52, margin: '8px 0 10px' }} />
            <div className="skeleton-line" style={{ width: 170, height: 14 }} />
          </div>
          <div className="wcard-icon" style={{ animation: 'floaty 3s ease-in-out infinite' }}>⛅</div>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          <div className="skeleton-line" style={{ flex: 1, height: 28 }} />
          <div className="skeleton-line" style={{ flex: 1, height: 28 }} />
          <div className="skeleton-line" style={{ flex: 1, height: 28 }} />
        </div>
      </div>
    )
  }

  const c = data.current
  const code = c.weather_code || 0
  const et0Today = data.daily?.et0_fao_evapotranspiration?.[0]
  const spray = evaluateSprayWindow(data)
  const sprayColor =
    spray.status === 'optimal'
      ? 'rgba(134, 239, 172, 0.2)'
      : spray.status === 'caution'
      ? 'rgba(251, 191, 36, 0.22)'
      : 'rgba(239, 68, 68, 0.25)'
  const sprayTextColor =
    spray.status === 'optimal' ? '#86efac' : spray.status === 'caution' ? '#fde68a' : '#fca5a5'

  const daysSlice = data.daily?.time?.slice(0, showAll16 ? 16 : 5) || []

  return (
    <div className="wcard">
      <div className="wcard-top">
        <div>
          <div className="wcard-loc">
            {sourceIcon} {displayRegion}
            {locStatus === 'ip' && (
              <span style={{ marginLeft: 6, fontSize: 9, padding: '1px 5px', background: 'rgba(245,158,11,0.25)', borderRadius: 4, color: '#fbbf24' }}>IP</span>
            )}
          </div>
          <div className="wcard-temp">{Math.round(c.temperature_2m)}°</div>
          <div className="wcard-cond">
            {L.weatherCodes[code] || '—'} · {L.feels} {Math.round(c.apparent_temperature)}°
          </div>
        </div>
        <div className="wcard-icon">{L.weatherIcon[code] || '⛅'}</div>
      </div>

      <div className="wcard-meta">
        <div className="wcm-item">{L.humidity}<b>{Math.round(c.relative_humidity_2m)}%</b></div>
        <div className="wcm-item">{L.wind}<b>{Math.round(c.wind_speed_10m)} km/s</b></div>
        <div className="wcm-item">ET₀<b>{typeof et0Today === 'number' ? `${et0Today.toFixed(1)}mm` : '—'}</b></div>
      </div>

      {/* Spray Window badge */}
      <div
        style={{
          marginTop: 10,
          padding: '8px 11px',
          borderRadius: 10,
          background: sprayColor,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          fontSize: 11.5,
        }}
      >
        <div>
          <div style={{ fontWeight: 700, color: sprayTextColor }}>💨 {spray.label}</div>
          <div style={{ color: 'rgba(245,240,232,0.8)', fontSize: 10.5, marginTop: 1 }}>{spray.bestHours}</div>
        </div>
      </div>

      {/* 5 / 16-day forecast */}
      {daysSlice.length > 0 && (
        <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid rgba(245,240,232,0.12)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 10, color: 'rgba(245,240,232,0.6)', textTransform: 'uppercase', letterSpacing: 0.6 }}>
              {showAll16 ? '16 kunlik prognoz' : '5 kunlik prognoz'}
            </span>
            <button
              type="button"
              onClick={() => setShowAll16(!showAll16)}
              style={{
                background: 'rgba(255,255,255,0.1)',
                border: 'none',
                borderRadius: 6,
                padding: '2px 8px',
                color: '#86efac',
                fontSize: 10,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {showAll16 ? 'Qisqa (5 kun)' : '16 kun →'}
            </button>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(5, 1fr)',
              gap: 6,
              textAlign: 'center',
              fontSize: 10.5,
            }}
          >
            {daysSlice.map((dayStr, idx) => {
              const d = new Date(dayStr)
              const dayName = idx === 0 ? 'Bugun' : d.toLocaleDateString('uz-UZ', { day: 'numeric', month: 'short' })
              const tMax = Math.round(data.daily?.temperature_2m_max?.[idx] ?? 0)
              const rain = data.daily?.precipitation_sum?.[idx] ?? 0
              return (
                <div key={dayStr} style={{ background: 'rgba(255,255,255,0.06)', borderRadius: 8, padding: '5px 2px' }}>
                  <div style={{ color: 'rgba(245,240,232,0.65)', fontSize: 9 }}>{dayName}</div>
                  <div style={{ fontWeight: 700, color: '#fff', marginTop: 2 }}>{tMax}°</div>
                  <div style={{ color: rain > 0.5 ? '#93c5fd' : 'rgba(245,240,232,0.5)', fontSize: 9.5 }}>
                    {rain > 0.5 ? `💧${rain.toFixed(0)}mm` : '☀️'}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
