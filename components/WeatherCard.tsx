'use client'

import { useEffect, useState } from 'react'
import { L } from '@/lib/constants'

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

export default function WeatherCard({ location = 'Toshkent viloyati' }: { location?: string }) {
  const [data, setData] = useState<WeatherData | null>(null)

  useEffect(() => {
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=41.31&longitude=69.24&current=temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,relative_humidity_2m&timezone=auto`)
      .then(r => r.json())
      .then(setData)
      .catch(() => setData(null))
  }, [])

  if (!data?.current) {
    return (
      <div className="wcard">
        <div className="wcard-top">
          <div>
            <div className="wcard-loc">📍 {location}</div>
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
          <div className="wcard-loc">📍 {location}</div>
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
