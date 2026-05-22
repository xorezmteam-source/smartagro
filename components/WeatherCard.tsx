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
}

export default function WeatherCard({ defaultLocation = 'Toshkent viloyati' }: { defaultLocation?: string }) {
  const [data, setData] = useState<WeatherData | null>(null)
  const [location, setLocation] = useState<UserLocation | null>(null)
  const [locStatus, setLocStatus] = useState<'loading' | 'gps' | 'ip' | 'fallback'>('loading')

  useEffect(() => {
    // 1. Cache'ni tekshirish
    const cached = loadLocationCache()
    if (cached) {
      setLocation(cached)
      setLocStatus('gps')
      fetchWeather(cached.latitude, cached.longitude)
      return
    }

    // 2. Brauzer geolokatsiyasi
    getBrowserLocation()
      .then(loc => {
        setLocation(loc)
        setLocStatus('gps')
        saveLocationCache(loc)
        fetchWeather(loc.latitude, loc.longitude)
      })
      .catch(async () => {
        // 3. IP-asosida fallback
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
          // 4. Default: Toshkent
          setLocation({ latitude: 41.3111, longitude: 69.2401, region: 'Toshkent shahar' })
          setLocStatus('fallback')
          fetchWeather(41.3111, 69.2401)
        }
      })
  }, [])

  const fetchWeather = (lat: number, lng: number) => {
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,relative_humidity_2m&timezone=auto`)
      .then(r => r.json())
      .then(setData)
      .catch(() => setData(null))
  }

  const displayRegion = location?.region || defaultLocation
  const sourceIcon = locStatus === 'gps' ? '📍' : locStatus === 'ip' ? '🌐' : '📍'

  if (!data?.current) {
    return (
      <div className="wcard">
        <div className="wcard-top">
          <div>
            <div className="wcard-loc">{sourceIcon} {displayRegion}</div>
            <div className="wcard-temp">--°</div>
            <div className="wcard-cond">Ob-havo yuklanmoqda...</div>
          </div>
          <div className="wcard-icon">⛅</div>
        </div>
      </div>
    )
  }

  const c = data.current
  const code = c.weather_code || 0

  return (
    <div className="wcard">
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
        <div className="wcard-icon">{L.weatherIcon[code] || '⛅'}</div>
      </div>
      <div className="wcard-meta">
        <div className="wcm-item">{L.humidity}<b>{Math.round(c.relative_humidity_2m)}%</b></div>
        <div className="wcm-item">{L.wind}<b>{Math.round(c.wind_speed_10m)} km/s</b></div>
        <div className="wcm-item">{L.rain}<b>{(c.precipitation || 0).toFixed(1)} mm</b></div>
      </div>
    </div>
  )
}
