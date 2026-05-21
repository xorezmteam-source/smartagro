'use client'

import { useEffect, useState } from 'react'
import { L } from '@/lib/constants'
import { getBrowserLocation, getIPLocation, loadLocationCache, saveLocationCache, UserLocation } from '@/lib/geolocation'

interface WeatherData {
  current: {
    temperature_2m: number
    apparent_temperature: number
    weather_code: number
    wind_speed_10m: number
    relative_humidity_2m: number
    precipitation: number
  }
  daily?: {
    time: string[]
    weather_code: number[]
    temperature_2m_max: number[]
    temperature_2m_min: number[]
    precipitation_sum: number[]
  }
}

const DAY_NAMES = ['Yak', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh']

export default function WeatherCard({ defaultLocation = 'Toshkent viloyati' }: { defaultLocation?: string }) {
  const [data, setData] = useState<WeatherData | null>(null)
  const [location, setLocation] = useState<UserLocation | null>(null)
  const [locStatus, setLocStatus] = useState<'loading' | 'gps' | 'ip' | 'fallback'>('loading')
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    const cached = loadLocationCache()
    if (cached) {
      setLocation(cached)
      setLocStatus('gps')
      fetchWeather(cached.latitude, cached.longitude)
      return
    }

    getBrowserLocation()
      .then(loc => {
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
          setLocation({ latitude: 41.3111, longitude: 69.2401, region: 'Toshkent shahar' })
          setLocStatus('fallback')
          fetchWeather(41.3111, 69.2401)
        }
      })
  }, [])

  const fetchWeather = (lat: number, lng: number) => {
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
      `&current=temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,relative_humidity_2m` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum` +
      `&timezone=auto&forecast_days=7`
    )
      .then(r => r.json())
      .then(setData)
      .catch(() => setData(null))
  }

  const displayRegion = location?.region || defaultLocation
  const sourceIcon = locStatus === 'gps' ? '📍' : locStatus === 'ip' ? '🌐' : '📍'

  if (!data?.current) {
    return (
      <div className="wcard" style={{ minHeight: 160 }}>
        <div className="wcard-top">
          <div>
            <div className="wcard-loc">{sourceIcon} {displayRegion}</div>
            <div className="wcard-temp" style={{ opacity: 0.4 }}>--°</div>
            <div className="wcard-cond" style={{ opacity: 0.5 }}>Ob-havo yuklanmoqda...</div>
          </div>
          <div className="wcard-icon" style={{ opacity: 0.4 }}>⛅</div>
        </div>
        {/* Skeleton rows */}
        <div className="wcard-meta" style={{ opacity: 0.3 }}>
          <div className="wcm-item">Namlik<b>--%</b></div>
          <div className="wcm-item">Shamol<b>-- km/s</b></div>
          <div className="wcm-item">Yog'in<b>-- mm</b></div>
        </div>
      </div>
    )
  }

  const c = data.current
  const code = c.weather_code || 0
  const daily = data.daily

  // Agro advice based on weather
  const getAgroAdvice = () => {
    if (c.precipitation > 5) return { icon: '🌧️', text: "Bugun sug'orish shart emas — yomg'ir yetarli", color: 'rgba(59,130,246,0.15)', border: 'rgba(59,130,246,0.3)' }
    if (c.temperature_2m > 35) return { icon: '🌡️', text: "Issiq! Tongda 06-08 oralig'ida sug'oring", color: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.3)' }
    if (c.relative_humidity_2m > 85) return { icon: '💧', text: "Yuqori namlik — zamburug' kasalliklariga ehtiyot bo'ling", color: 'rgba(220,38,38,0.08)', border: 'rgba(220,38,38,0.2)' }
    if (c.wind_speed_10m > 30) return { icon: '💨', text: "Kuchli shamol — purkash ishlarini kechiktiring", color: 'rgba(139,92,246,0.1)', border: 'rgba(139,92,246,0.25)' }
    return { icon: '✅', text: "Ob-havo qulay — dala ishlari uchun yaxshi kun", color: 'rgba(45,106,47,0.08)', border: 'rgba(45,106,47,0.2)' }
  }

  const advice = getAgroAdvice()

  return (
    <div className="wcard" style={{ cursor: 'pointer' }} onClick={() => setExpanded(!expanded)}>
      <div className="wcard-top">
        <div>
          <div className="wcard-loc">
            {sourceIcon} {displayRegion}
            {locStatus === 'ip' && (
              <span style={{
                marginLeft: 6,
                fontSize: 9,
                padding: '1px 5px',
                background: 'rgba(245,158,11,0.25)',
                borderRadius: 4,
                color: '#fbbf24'
              }}>IP</span>
            )}
          </div>
          <div className="wcard-temp">{Math.round(c.temperature_2m)}°</div>
          <div className="wcard-cond">
            {L.weatherCodes[code] || '—'} · {L.feels} {Math.round(c.apparent_temperature)}°
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
          <div className="wcard-icon">{L.weatherIcon[code] || '⛅'}</div>
          <div style={{
            fontSize: 10,
            color: 'rgba(245,240,232,0.5)',
            fontFamily: 'var(--mono)',
            letterSpacing: 0.5,
          }}>
            {expanded ? '▲ Yig\'ish' : '▼ Ko\'proq'}
          </div>
        </div>
      </div>

      <div className="wcard-meta">
        <div className="wcm-item">{L.humidity}<b>{Math.round(c.relative_humidity_2m)}%</b></div>
        <div className="wcm-item">{L.wind}<b>{Math.round(c.wind_speed_10m)} km/s</b></div>
        <div className="wcm-item">{L.rain}<b>{(c.precipitation || 0).toFixed(1)} mm</b></div>
      </div>

      {/* Agro advice */}
      <div style={{
        marginTop: 14,
        padding: '10px 14px',
        background: advice.color,
        border: `1px solid ${advice.border}`,
        borderRadius: 12,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        fontSize: 12.5,
        color: 'rgba(245,240,232,0.9)',
        lineHeight: 1.4,
      }}>
        <span style={{ fontSize: 16, flexShrink: 0 }}>{advice.icon}</span>
        <span>{advice.text}</span>
      </div>

      {/* 7-day forecast */}
      {expanded && daily && (
        <div className="forecast-row" style={{ marginTop: 14 }}>
          {daily.time.map((dateStr, i) => {
            const date = new Date(dateStr)
            const dayName = i === 0 ? 'Bugun' : i === 1 ? 'Ertaga' : DAY_NAMES[date.getDay()]
            const wCode = daily.weather_code[i] || 0
            return (
              <div key={i} className="forecast-item">
                <div className="forecast-day">{dayName}</div>
                <div className="forecast-icon">{L.weatherIcon[wCode] || '⛅'}</div>
                <div className="forecast-temp">{Math.round(daily.temperature_2m_max[i])}°</div>
                <div style={{ fontSize: 10, color: 'rgba(245,240,232,0.45)', marginTop: 2, fontFamily: 'var(--mono)' }}>
                  {Math.round(daily.temperature_2m_min[i])}°
                </div>
                {daily.precipitation_sum[i] > 0.5 && (
                  <div style={{ fontSize: 9, color: '#7dd3fc', marginTop: 3, fontFamily: 'var(--mono)' }}>
                    {daily.precipitation_sum[i].toFixed(1)}mm
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
