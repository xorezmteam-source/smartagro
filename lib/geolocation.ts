// ============================================================
// LOKATSIYA UTILITIES
// User joylashuvini aniqlash, viloyatga moslashtirish
// ============================================================

export interface UserLocation {
  latitude: number
  longitude: number
  region?: string
  accuracy?: number
}

// O'zbekiston viloyatlari va ularning markaziy koordinatalari
export const UZ_REGIONS = [
  { name: 'Toshkent shahar', lat: 41.3111, lng: 69.2401, radius: 50 },
  { name: 'Toshkent viloyati', lat: 41.0, lng: 69.5, radius: 150 },
  { name: 'Samarqand', lat: 39.6542, lng: 66.9597, radius: 100 },
  { name: 'Buxoro', lat: 39.7681, lng: 64.4556, radius: 120 },
  { name: 'Andijon', lat: 40.7821, lng: 72.3442, radius: 80 },
  { name: "Farg'ona", lat: 40.3863, lng: 71.7868, radius: 80 },
  { name: 'Namangan', lat: 40.9983, lng: 71.6726, radius: 80 },
  { name: 'Qashqadaryo', lat: 38.8606, lng: 65.7886, radius: 130 },
  { name: 'Surxondaryo', lat: 37.9408, lng: 67.5708, radius: 130 },
  { name: 'Xorazm', lat: 41.5500, lng: 60.6333, radius: 100 },
  { name: 'Jizzax', lat: 40.1158, lng: 67.8422, radius: 100 },
  { name: 'Sirdaryo', lat: 40.3833, lng: 68.7000, radius: 80 },
  { name: 'Navoiy', lat: 40.0844, lng: 65.3792, radius: 150 },
  { name: "Qoraqalpog'iston", lat: 42.4531, lng: 59.6103, radius: 250 },
]

// Haversine formula — ikki nuqta orasidagi masofa (km)
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371 // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

// Eng yaqin O'zbekiston viloyatini topish
export function findNearestRegion(lat: number, lng: number): string {
  let nearest = UZ_REGIONS[0]
  let minDist = Infinity

  for (const region of UZ_REGIONS) {
    const d = distanceKm(lat, lng, region.lat, region.lng)
    if (d < minDist) {
      minDist = d
      nearest = region
    }
  }

  // Agar 300 km dan uzoq bo'lsa — O'zbekistondan tashqarida
  if (minDist > 300) return "Noma'lum hudud"
  return nearest.name
}

// Brauzer geolokatsiyasini olish (Promise wrapper)
export function getBrowserLocation(): Promise<UserLocation> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolokatsiya qo\'llab-quvvatlanmaydi'))
      return
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        resolve({
          latitude: lat,
          longitude: lng,
          accuracy: pos.coords.accuracy,
          region: findNearestRegion(lat, lng),
        })
      },
      (err) => {
        let msg = 'Joylashuv aniqlanmadi'
        if (err.code === 1) msg = 'Joylashuv ruxsati berilmadi'
        if (err.code === 2) msg = 'Joylashuv ma\'lumotlari yo\'q'
        if (err.code === 3) msg = 'Joylashuv aniqlash uzoq cho\'zildi'
        reject(new Error(msg))
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
    )
  })
}

// IP-asosida lokatsiya (fallback - geolokatsiya rad etilsa)
// Vercel avtomatik geo header'larini beradi
export async function getIPLocation(): Promise<UserLocation | null> {
  try {
    const r = await fetch('/api/location')
    if (!r.ok) return null
    return await r.json()
  } catch {
    return null
  }
}

// Joylashuvni localStorage'da saqlash
const LS_KEY = 'smartagro_location'

export function saveLocationCache(loc: UserLocation) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(LS_KEY, JSON.stringify({ ...loc, ts: Date.now() }))
  } catch {}
}

export function loadLocationCache(): UserLocation | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    // 24 soat eski cache
    if (Date.now() - data.ts > 86400000) return null
    return data
  } catch {
    return null
  }
}

export function clearLocationCache() {
  if (typeof localStorage === 'undefined') return
  try { localStorage.removeItem(LS_KEY) } catch {}
}
