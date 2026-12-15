import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { calculateSalinityLeaching } from '@/lib/agro-features'
import { checkRateLimit, constantTimeEqual, getClientIP, sanitizeText } from '@/lib/rate-limit'

export const runtime = 'nodejs'

interface SensorReading {
  device_id: string
  region: string
  soil_moisture: number
  soil_temp: number
  ec_salinity: number
  ph: number
  battery_pct: number
  created_at: string
}

const memoryReadings: SensorReading[] = [
  {
    device_id: 'esp32-xorazm-01',
    region: 'Xorazm',
    soil_moisture: 44.2,
    soil_temp: 21.4,
    ec_salinity: 3.4,
    ph: 7.3,
    battery_pct: 88,
    created_at: new Date().toISOString(),
  },
]

export async function GET() {
  try {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('sensor_readings')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(10)

    if (!error && data && data.length > 0) {
      return NextResponse.json({ readings: data, source: 'supabase' })
    }
  } catch {
    // Jadval hali yaratilmagan bo'lsa memory fallback ishlaydi
  }

  return NextResponse.json({ readings: memoryReadings, source: 'esp32-demo' })
}

export async function POST(req: NextRequest) {
  const ip = getClientIP(req)
  const rl = await checkRateLimit(`sensor:${ip}`, 'general')
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Sensor so‘rovlar limiti oshib ketdi' }, { status: 429 })
  }

  const sensorSecret = process.env.SENSOR_INGEST_KEY || ''
  const providedKey = req.headers.get('x-sensor-key') || ''
  const hasValidDeviceKey = Boolean(sensorSecret && providedKey && constantTimeEqual(providedKey, sensorSecret))

  const supabase = createClient()
  if (!hasValidDeviceKey) {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'ESP32 kaliti (x-sensor-key) yoki foydalanuvchi kirishi talab qilinadi' }, { status: 401 })
    }
  }

  const body = await req.json().catch(() => null)
  if (!body || typeof body.soil_moisture !== 'number') {
    return NextResponse.json({ error: 'soil_moisture talab qilinadi' }, { status: 400 })
  }

  const reading: SensorReading = {
    device_id: sanitizeText(body.device_id || 'esp32-xorazm-01', 64) || 'esp32-xorazm-01',
    region: sanitizeText(body.region || 'Xorazm', 64) || 'Xorazm',
    soil_moisture: Math.max(0, Math.min(100, Number(body.soil_moisture))),
    soil_temp: Number(body.soil_temp ?? 22),
    ec_salinity: Math.max(0, Math.min(20, Number(body.ec_salinity ?? 2.5))),
    ph: Math.max(3, Math.min(11, Number(body.ph ?? 7.1))),
    battery_pct: Math.max(0, Math.min(100, Math.round(Number(body.battery_pct ?? 90)))),
    created_at: new Date().toISOString(),
  }

  memoryReadings.unshift(reading)
  if (memoryReadings.length > 20) memoryReadings.pop()

  try {
    const supabase = createClient()
    await supabase.from('sensor_readings').insert(reading)
  } catch {
    // Graceful fallback
  }

  const leaching = calculateSalinityLeaching(reading.ec_salinity, 1, 'loamy')
  return NextResponse.json({
    reading,
    irrigation_needed: reading.soil_moisture < 40,
    salinity_status: leaching.level,
    advice:
      reading.soil_moisture < 35
        ? "Tuproq namligi past — tomchilatib sug'orishni yoqing."
        : leaching.advice,
  })
}
