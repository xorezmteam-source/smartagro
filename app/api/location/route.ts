import { NextRequest, NextResponse } from 'next/server'
import { findNearestRegion } from '@/lib/geolocation'

export const runtime = 'edge'

export async function GET(req: NextRequest) {
  // Vercel avtomatik geo header'larini beradi:
  // - x-vercel-ip-country
  // - x-vercel-ip-city
  // - x-vercel-ip-latitude
  // - x-vercel-ip-longitude

  const lat = req.headers.get('x-vercel-ip-latitude')
  const lng = req.headers.get('x-vercel-ip-longitude')
  const country = req.headers.get('x-vercel-ip-country') || 'UZ'
  const city = req.headers.get('x-vercel-ip-city') || ''

  if (!lat || !lng) {
    // Default: Toshkent
    return NextResponse.json({
      latitude: 41.3111,
      longitude: 69.2401,
      region: 'Toshkent shahar',
      source: 'default',
    })
  }

  const latitude = parseFloat(lat)
  const longitude = parseFloat(lng)
  const region = findNearestRegion(latitude, longitude)

  return NextResponse.json({
    latitude,
    longitude,
    region,
    country,
    city: decodeURIComponent(city),
    source: 'ip',
  })
}
