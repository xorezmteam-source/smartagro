'use client'

import { useState, useEffect, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { showToast } from '@/components/Toast'
import { loadLocationCache, distanceKm } from '@/lib/geolocation'
import { generateQrMatrix, getConsumerProductTrace } from '@/lib/agro-features'
import { Modal, PaymentModal } from '@/components/modals'

interface Listing {
  id: string
  product_name: string
  emoji: string
  price: string
  unit: string
  category?: string | null
  badge?: string | null
  farmer_name?: string
  location?: string
  lat?: number
  lng?: number
  min_order?: number
  min_order_unit?: string
  phone?: string
  telegram_username?: string
  user_id?: string
  is_forward?: boolean
  harvest_month?: string | null
  qr_batch_id?: string | null
}

const PRODUCT_CATALOG = [
  { emoji: '🍅', name: 'Pomidor', category: 'Sabzavot' },
  { emoji: '🥒', name: 'Bodring', category: 'Sabzavot' },
  { emoji: '🥕', name: 'Sabzi', category: 'Sabzavot' },
  { emoji: '🧅', name: 'Piyoz', category: 'Sabzavot' },
  { emoji: '🧄', name: 'Sarimsoq', category: 'Sabzavot' },
  { emoji: '🥔', name: 'Kartoshka', category: 'Sabzavot' },
  { emoji: '🫑', name: 'Qalampir', category: 'Sabzavot' },
  { emoji: '🌶️', name: 'Achchiq qalampir', category: 'Sabzavot' },
  { emoji: '🍆', name: 'Baqlajon', category: 'Sabzavot' },
  { emoji: '🥬', name: 'Salat', category: 'Sabzavot' },
  { emoji: '🥦', name: 'Brokkoli', category: 'Sabzavot' },
  { emoji: '🫛', name: 'Mosh', category: 'Sabzavot' },
  { emoji: '🫘', name: 'Loviya', category: 'Sabzavot' },
  { emoji: '🌽', name: "Makkajo'xori", category: 'Sabzavot' },
  { emoji: '🥜', name: "Yeryong'oq", category: 'Sabzavot' },
  { emoji: '🥗', name: 'Ukrop (Shivit)', category: "Ko'kat" },
  { emoji: '🌿', name: 'Cilantro (Kashnich)', category: "Ko'kat" },
  { emoji: '🪴', name: 'Rayhon', category: "Ko'kat" },
  { emoji: '🍇', name: 'Uzum', category: 'Meva' },
  { emoji: '🍈', name: 'Qovun Mirzachuli', category: 'Meva' },
  { emoji: '🍉', name: 'Tarvuz', category: 'Meva' },
  { emoji: '🍑', name: 'Shaftoli', category: 'Meva' },
  { emoji: '🍒', name: 'Gilos', category: 'Meva' },
  { emoji: '🍓', name: 'Qulupnay', category: 'Meva' },
  { emoji: '🍎', name: 'Olma', category: 'Meva' },
  { emoji: '🍐', name: 'Nok', category: 'Meva' },
  { emoji: '🍋', name: 'Limon', category: 'Meva' },
  { emoji: '🥭', name: 'Anor', category: 'Meva' },
  { emoji: '🌾', name: "Bug'doy", category: 'Don' },
  { emoji: '🌾', name: 'Arpa', category: 'Don' },
  { emoji: '🍚', name: 'Sholi (Guruch)', category: 'Don' },
  { emoji: '☁️', name: 'Paxta', category: 'Texnik' },
  { emoji: '🌻', name: "Kungaboqar urug'i", category: 'Texnik' },
  { emoji: '🍄', name: "Qo'ziqorin", category: 'Boshqa' },
  { emoji: '🥚', name: 'Tuxum', category: 'Chorva' },
  { emoji: '🍯', name: 'Asal', category: 'Boshqa' },
  { emoji: '🥛', name: 'Sut', category: 'Chorva' },
  { emoji: '🧀', name: 'Pishloq', category: 'Chorva' },
]

const REGIONS = [
  'Xorazm', 'Toshkent shahar', 'Toshkent viloyati', 'Samarqand', 'Buxoro',
  'Andijon', "Farg'ona", 'Namangan', 'Qashqadaryo', 'Surxondaryo',
  'Jizzax', 'Sirdaryo', 'Navoiy', "Qoraqalpog'iston",
]

const REGION_COORDS: Record<string, [number, number]> = {
  'Toshkent shahar': [41.31, 69.24],
  'Toshkent viloyati': [41.0, 69.5],
  'Samarqand': [39.65, 66.96],
  'Buxoro': [39.77, 64.46],
  'Andijon': [40.78, 72.34],
  "Farg'ona": [40.39, 71.79],
  'Namangan': [41.0, 71.67],
  'Qashqadaryo': [38.86, 65.79],
  'Surxondaryo': [37.94, 67.57],
  'Xorazm': [41.55, 60.63],
  'Jizzax': [40.12, 67.84],
  'Sirdaryo': [40.38, 68.7],
  'Navoiy': [40.08, 65.38],
  "Qoraqalpog'iston": [42.45, 59.61],
}

const DRONE_OPERATORS = [
  { id: 'd1', name: 'Xorazm AgroDron', model: 'DJI Agras T40', region: 'Xorazm', rate: '120,000', unit: "so'm/ga", capacity: '18 ga/soat', rating: '4.9' },
  { id: 'd2', name: 'Vodiy SkySpray', model: 'DJI Agras T30', region: "Farg'ona", rate: '110,000', unit: "so'm/ga", capacity: '15 ga/soat', rating: '4.8' },
  { id: 'd3', name: 'Toshkent Dron Servis', model: 'XAG P100 Pro', region: 'Toshkent viloyati', rate: '130,000', unit: "so'm/ga", capacity: '20 ga/soat', rating: '4.9' },
]

const BOT_USERNAME = 'SmartAgroUzBot'

function openTelegramBot(listing: Listing) {
  const tgUrl = `https://t.me/${BOT_USERNAME}?start=buy_${listing.id}`
  window.open(tgUrl, '_blank')
}

function inferCategory(listing: Listing): string {
  if (listing.category) return listing.category
  const nameLow = listing.product_name.toLowerCase()
  const match = PRODUCT_CATALOG.find(
    (p) => nameLow.includes(p.name.toLowerCase().split(' ')[0]) || p.emoji === listing.emoji
  )
  return match?.category || 'Boshqa'
}

const PRODUCT_IMGS: Record<string, { url: string; fallback: string }> = {
  '🍅': { url: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=400&h=300&fit=crop', fallback: '#fee2e2' },
  '🥒': { url: 'https://images.unsplash.com/photo-1449300079323-02e209d9d3a6?w=400&h=300&fit=crop', fallback: '#d1fae5' },
  '🍇': { url: 'https://images.unsplash.com/photo-1537640538966-79f369143f8f?w=400&h=300&fit=crop', fallback: '#ede9fe' },
  '🍈': { url: 'https://images.unsplash.com/photo-1571575173700-afb9492e6a50?w=400&h=300&fit=crop', fallback: '#fef9c3' },
  '🍉': { url: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=400&h=300&fit=crop', fallback: '#fce7f3' },
  '🥬': { url: 'https://images.unsplash.com/photo-1556801712-76c8eb07bbc9?w=400&h=300&fit=crop', fallback: '#dcfce7' },
  '🥕': { url: 'https://images.unsplash.com/photo-1582515073490-39981397c445?w=400&h=300&fit=crop', fallback: '#ffedd5' },
  '🧅': { url: 'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?w=400&h=300&fit=crop', fallback: '#fef3c7' },
  '🧄': { url: 'https://images.unsplash.com/photo-1501420193594-5b8bd99e2e41?w=400&h=300&fit=crop', fallback: '#f5f5f4' },
  '🌾': { url: 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=400&h=300&fit=crop', fallback: '#fefce8' },
  '🍚': { url: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&h=300&fit=crop', fallback: '#f5f5f4' },
  '🥔': { url: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=400&h=300&fit=crop', fallback: '#fef3c7' },
  '🍑': { url: 'https://images.unsplash.com/photo-1629828874514-c91be62b13c1?w=400&h=300&fit=crop', fallback: '#ffe4e6' },
  '🍓': { url: 'https://images.unsplash.com/photo-1464965911861-746a04b4bca6?w=400&h=300&fit=crop', fallback: '#fee2e2' },
  '☁️': { url: 'https://images.unsplash.com/photo-1605000797499-95a51c5269ae?w=400&h=300&fit=crop', fallback: '#f0f9ff' },
  '🌽': { url: 'https://images.unsplash.com/photo-1551754655-cd27e38d2076?w=400&h=300&fit=crop', fallback: '#fefce8' },
  '🍎': { url: 'https://images.unsplash.com/photo-1568702846914-96b305d2aaeb?w=400&h=300&fit=crop', fallback: '#fee2e2' },
}

function ProductImage({ emoji, badge, isForward }: { emoji: string; badge?: string | null; isForward?: boolean }) {
  const [errored, setErrored] = useState(false)
  const img = PRODUCT_IMGS[emoji] || PRODUCT_IMGS['🌾']

  return (
    <div className="prod-img" style={{ position: 'relative', overflow: 'hidden', background: img.fallback }}>
      {!errored ? (
        <img
          src={img.url}
          alt={emoji}
          onError={() => setErrored(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontSize: 52 }}>{emoji}</span>
        </div>
      )}
      {badge && <div className="prod-badge">{badge}</div>}
      {isForward && (
        <div style={{
          position: 'absolute',
          bottom: 8,
          left: 8,
          background: 'rgba(26,18,8,0.82)',
          color: '#86efac',
          padding: '2px 7px',
          borderRadius: 6,
          fontSize: 9.5,
          fontWeight: 700,
          letterSpacing: 0.4,
        }}>
          📜 FORWARD
        </div>
      )}
    </div>
  )
}

function QrPassportModal({ listing, onClose }: { listing: Listing; onClose: () => void }) {
  const batchId = listing.qr_batch_id || `SA-${listing.id.slice(0, 8).toUpperCase()}`
  const matrix = useMemo(() => generateQrMatrix(`${batchId}|${listing.product_name}|${listing.location || 'UZ'}`), [batchId, listing])
  const trace = useMemo(() => getConsumerProductTrace(listing.product_name, listing.farmer_name, listing.location), [listing])

  return (
    <Modal onClose={onClose} title="📱 Iste'molchi QR & Blokcheyn Pasporti" sub="Fermadan dasturxongacha izlanuvchanlik, tarkib va AI retsept">
      <div style={{ textAlign: 'center', marginBottom: 14 }}>
        <svg viewBox="0 0 21 21" style={{ width: 140, height: 140, background: '#fff', padding: 10, borderRadius: 12, border: '1px solid rgba(26,18,8,0.1)' }}>
          {matrix.map((row, r) =>
            row.map((on, c) => (on ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#1a1208" /> : null))
          )}
        </svg>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--leaf)', fontWeight: 700, marginTop: 6 }}>
          {trace.batchId} · {trace.network}
        </div>
      </div>

      <div style={{ background: 'var(--mist)', borderRadius: 12, padding: 12, fontSize: 12.5, lineHeight: 1.7, marginBottom: 10 }}>
        <div><b>Mahsulot:</b> {listing.emoji} {listing.product_name} ({listing.location || "O'zbekiston"})</div>
        <div><b>Fermer:</b> 👤 {listing.farmer_name || 'Tasdiqlangan fermer'} · {listing.is_forward ? `📜 Forward (${listing.harvest_month || 'Yoz'})` : '✅ Tayyor'}</div>
        <div><b>Blokcheyn nazorat:</b> 🛡️ {trace.residueCheck}</div>
        <div><b>Karbon izi:</b> 🌿 {trace.carbonFootprintKg}</div>
      </div>

      <div style={{ background: 'rgba(245,158,11,0.09)', border: '1px solid rgba(245,158,11,0.25)', borderRadius: 12, padding: 12, fontSize: 12.5, lineHeight: 1.65 }}>
        <div><b>🥗 Tarkib (100g):</b> {trace.kcal} kkal · {trace.vitaminC} · Kletchatka {trace.fiber}</div>
        <div><b>⚠️ Allergiya filtri:</b> {trace.allergen}</div>
        <div style={{ marginTop: 4 }}><b>👨‍🍳 AI Retsept maslahati:</b> {trace.recipeUz}</div>
      </div>
    </Modal>
  )
}

const PRICE_DATA = [
  { crop: 'Pomidor', icon: '🍅', current: 18000, predicted: 24000, change: '+33%', best: '15-iyul' },
  { crop: "Bug'doy", icon: '🌾', current: 4500, predicted: 5200, change: '+15%', best: '20-iyul' },
  { crop: 'Paxta', icon: '☁️', current: 8200, predicted: 9100, change: '+11%', best: '5-avgust' },
  { crop: 'Qovun', icon: '🍈', current: 12000, predicted: 10500, change: '-12%', best: 'Hozir soting' },
  { crop: 'Uzum', icon: '🍇', current: 15000, predicted: 19000, change: '+27%', best: '10-avgust' },
  { crop: 'Kartoshka', icon: '🥔', current: 5500, predicted: 6200, change: '+13%', best: '25-iyun' },
]

export default function MarketPage() {
  const [tab, setTab] = useState<'buy' | 'sell' | 'dron' | 'prices'>('buy')
  const [listings, setListings] = useState<Listing[]>([])
  const [myListings, setMyListings] = useState<Listing[]>([])
  const [userId, setUserId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [selectedCrop, setSelectedCrop] = useState(0)
  const [userLat, setUserLat] = useState<number | null>(null)
  const [userLng, setUserLng] = useState<number | null>(null)
  const [categoryFilter, setCategoryFilter] = useState('Hammasi')
  const [forwardOnly, setForwardOnly] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [qrListing, setQrListing] = useState<Listing | null>(null)

  const [droneOrder, setDroneOrder] = useState({ operator: DRONE_OPERATORS[0].name, crop: 'Paxta', areaHa: '10', region: 'Xorazm', phone: '' })
  const [droneBooked, setDroneBooked] = useState(false)
  const [payDroneOpen, setPayDroneOpen] = useState(false)

  const [form, setForm] = useState({
    name: '',
    emoji: '🍅',
    category: 'Sabzavot',
    price: '',
    unit: "so'm/kg",
    location: 'Xorazm',
    minOrder: '50',
    minOrderUnit: 'kg',
    phone: '',
    tgUsername: '',
    badge: '',
    isForward: false,
    harvestMonth: 'Iyul 2026',
  })

  const supabase = createClient()

  useEffect(() => {
    const cache = loadLocationCache()
    if (cache) {
      setUserLat(cache.latitude)
      setUserLng(cache.longitude)
    }

    ;(async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) setUserId(user.id)

      const { data } = await supabase
        .from('marketplace_listings')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
      if (data) setListings(data)

      if (user) {
        const { data: mine } = await supabase
          .from('marketplace_listings')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
        if (mine) setMyListings(mine)
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const getDistance = (listing: Listing): number | null => {
    if (!userLat || !userLng || !listing.location) return null
    const coords = REGION_COORDS[listing.location]
    if (!coords) return null
    return Math.round(distanceKm(userLat, userLng, coords[0], coords[1]))
  }

  const categories = ['Hammasi', 'Sabzavot', 'Meva', 'Don', 'Texnik', "Ko'kat", 'Chorva', 'Boshqa']

  const filteredListings = listings.filter((l) => {
    const matchSearch = !searchQuery || l.product_name.toLowerCase().includes(searchQuery.toLowerCase())
    const cat = inferCategory(l)
    const matchCat = categoryFilter === 'Hammasi' || cat === categoryFilter
    const matchForward = !forwardOnly || Boolean(l.is_forward)
    return matchSearch && matchCat && matchForward
  })

  const addListing = async () => {
    if (!userId || !form.name.trim() || !form.price.trim()) return
    const coords = REGION_COORDS[form.location] || [41.31, 69.24]
    const batchId = `SA-${Math.random().toString(36).slice(2, 8).toUpperCase()}`

    const basePayload: Record<string, any> = {
      user_id: userId,
      product_name: form.name.trim(),
      emoji: form.emoji,
      price: form.price.trim(),
      unit: form.unit,
      location: form.location,
      lat: coords[0],
      lng: coords[1],
      min_order: parseInt(form.minOrder, 10) || 1,
      min_order_unit: form.minOrderUnit,
      farmer_name: 'Siz',
      phone: form.phone.trim() || null,
      telegram_username: form.tgUsername.trim() || null,
      badge: form.isForward ? 'FORWARD' : form.badge || null,
      is_active: true,
    }

    // Yangi ustunlar DB'da bor bo'lsa qo'shamiz; agar SQL hali run qilinmagan bo'lsa fallback
    let res = await supabase
      .from('marketplace_listings')
      .insert({
        ...basePayload,
        category: form.category,
        is_forward: form.isForward,
        harvest_month: form.isForward ? form.harvestMonth : null,
        qr_batch_id: batchId,
      })
      .select()
      .single()

    if (res.error) {
      res = await supabase.from('marketplace_listings').insert(basePayload).select().single()
    }

    if (res.error) {
      showToast('Xatolik: ' + res.error.message)
    } else if (res.data) {
      setMyListings([res.data, ...myListings])
      setListings([res.data, ...listings])
      setForm({
        name: '',
        emoji: '🍅',
        category: 'Sabzavot',
        price: '',
        unit: "so'm/kg",
        location: 'Xorazm',
        minOrder: '50',
        minOrderUnit: 'kg',
        phone: '',
        tgUsername: '',
        badge: '',
        isForward: false,
        harvestMonth: 'Iyul 2026',
      })
      setAdding(false)
      showToast("E'lon va QR pasport yaratildi! 🎉")
    }
  }

  const deleteListing = async (id: string) => {
    if (!confirm("O'chirishni xohlaysizmi?")) return
    await supabase.from('marketplace_listings').delete().eq('id', id)
    setMyListings(myListings.filter((l) => l.id !== id))
    setListings(listings.filter((l) => l.id !== id))
    showToast("O'chirildi")
  }

  const submitDroneBooking = async () => {
    if (!droneOrder.areaHa || !droneOrder.phone.trim()) {
      showToast('Maydon va telefon raqamini kiriting')
      return
    }
    setDroneBooked(true)
    showToast(`🚁 ${droneOrder.operator} ga ${droneOrder.areaHa} ga buyurtma yuborildi!`)
  }

  const crop = PRICE_DATA[selectedCrop]

  return (
    <div className="page">
      <div className="market-tabs" style={{ marginTop: 18 }}>
        <button className={'mt-tab' + (tab === 'buy' ? ' active' : '')} onClick={() => setTab('buy')}>🛒 Bozor</button>
        <button className={'mt-tab' + (tab === 'sell' ? ' active' : '')} onClick={() => setTab('sell')}>💰 Sotish</button>
        <button className={'mt-tab' + (tab === 'dron' ? ' active' : '')} onClick={() => setTab('dron')}>🚁 Dron</button>
        <button className={'mt-tab' + (tab === 'prices' ? ' active' : '')} onClick={() => setTab('prices')}>📊 Narx</button>
      </div>

      {tab === 'buy' && (
        <>
          <div style={{ position: 'relative', marginTop: 14, marginBottom: 10 }}>
            <input
              className="input"
              placeholder="🔍 Mahsulot qidirish... (pomidor, sholi, qovun...)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: 16 }}
            />
          </div>

          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '2px 0 8px', scrollbarWidth: 'none' }}>
            <button
              onClick={() => setForwardOnly(!forwardOnly)}
              style={{
                flexShrink: 0,
                padding: '7px 12px',
                borderRadius: 10,
                border: 'none',
                background: forwardOnly ? 'var(--leaf)' : 'rgba(45,106,47,0.1)',
                color: forwardOnly ? '#fff' : 'var(--leaf)',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              📜 Forward
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                style={{
                  flexShrink: 0,
                  padding: '7px 14px',
                  borderRadius: 10,
                  border: 'none',
                  background: categoryFilter === cat ? 'var(--soil)' : 'rgba(26,18,8,0.06)',
                  color: categoryFilter === cat ? 'var(--cream)' : 'var(--soil)',
                  fontSize: 12.5,
                  fontWeight: 500,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredListings.length === 0 && (
            <div style={{ padding: '40px 20px', textAlign: 'center', color: '#7a6850' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>🌾</div>
              <div style={{ fontFamily: 'var(--serif)', fontSize: 17, marginBottom: 6 }}>Mos mahsulotlar topilmadi</div>
              <div style={{ fontSize: 13 }}>Filtrni o'zgartiring yoki "Sotish" orqali e'lon qo'shing</div>
            </div>
          )}

          <div className="prod-grid stagger" style={{ marginTop: 4 }}>
            {filteredListings.map((l) => {
              const dist = getDistance(l)
              return (
                <div key={l.id} className="prod-card">
                  <ProductImage emoji={l.emoji || '🌾'} badge={l.badge} isForward={l.is_forward} />
                  <div className="prod-info">
                    <div className="prod-name">{l.product_name}</div>
                    {l.location && (
                      <div style={{ fontSize: 11, color: '#7a6850', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span>📍 {l.location}</span>
                        {dist !== null && (
                          <span style={{
                            background: dist < 100 ? 'rgba(45,106,47,0.1)' : 'rgba(26,18,8,0.06)',
                            color: dist < 100 ? 'var(--leaf)' : '#7a6850',
                            padding: '1px 6px',
                            borderRadius: 5,
                            fontSize: 10,
                            fontWeight: 600,
                            fontFamily: 'var(--mono)',
                          }}>~{dist} km</span>
                        )}
                      </div>
                    )}
                    <div className="prod-farmer" style={{ marginBottom: 4 }}>
                      {l.farmer_name || 'Fermer'}
                      {l.harvest_month ? ` · 🗓️ ${l.harvest_month}` : ''}
                    </div>
                    {l.min_order && (
                      <div style={{
                        fontSize: 10.5,
                        color: 'var(--leaf)',
                        fontFamily: 'var(--mono)',
                        fontWeight: 600,
                        background: 'rgba(45,106,47,0.08)',
                        padding: '3px 8px',
                        borderRadius: 6,
                        display: 'inline-block',
                        marginBottom: 6,
                      }}>
                        MIN: {l.min_order} {l.min_order_unit || 'kg'}
                      </div>
                    )}
                    <div className="prod-price">
                      <span className="prod-amount">{l.price}</span>
                      <span className="prod-unit">{l.unit}</span>
                    </div>

                    <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                      <button
                        onClick={() => openTelegramBot(l)}
                        style={{
                          flex: 1,
                          padding: '9px 0',
                          background: 'linear-gradient(135deg, #2AABEE, #229ED9)',
                          color: '#fff',
                          border: 'none',
                          borderRadius: 10,
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        ✈️ Sotib olish
                      </button>
                      <button
                        onClick={() => setQrListing(l)}
                        style={{
                          padding: '9px 10px',
                          background: 'rgba(26,18,8,0.07)',
                          color: 'var(--soil)',
                          border: 'none',
                          borderRadius: 10,
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                        title="QR Izlanuvchanlik Pasporti"
                      >
                        📱 QR
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {tab === 'sell' && (
        <>
          <div className="diag-hero" style={{ marginTop: 14 }}>
            <h2>Vositachisiz <em>soting</em></h2>
            <p>Oddiy e'lon yoki hosilni oldindan sotish (Forward kontrakt) + QR pasport.</p>
          </div>

          <div className="s-title">
            <h2>E'lonlarim</h2>
            <button className="btn btn-primary btn-sm" onClick={() => setAdding(!adding)}>
              {adding ? 'Bekor' : "+ Qo'shish"}
            </button>
          </div>

          {adding && (
            <div style={{ background: 'var(--paper)', border: '1px solid rgba(26,18,8,0.08)', borderRadius: 18, padding: 18, marginBottom: 16 }}>
              <label className="input-label">Mahsulot tanlang</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginBottom: 14, maxHeight: 190, overflowY: 'auto' }}>
                {PRODUCT_CATALOG.map((p, i) => (
                  <button
                    key={i}
                    onClick={() => setForm({ ...form, emoji: p.emoji, name: p.name, category: p.category })}
                    style={{
                      background: form.name === p.name ? 'var(--mist)' : 'transparent',
                      border: form.name === p.name ? '2px solid var(--leaf)' : '1px solid rgba(26,18,8,0.08)',
                      borderRadius: 10,
                      padding: '8px 4px',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 3,
                    }}
                  >
                    <span style={{ fontSize: 22 }}>{p.emoji}</span>
                    <span style={{ fontSize: 9.5, color: 'var(--soil)', fontWeight: 500, textAlign: 'center', lineHeight: 1.2 }}>{p.name}</span>
                  </button>
                ))}
              </div>

              <div style={{ marginBottom: 12 }}>
                <label className="input-label">Mahsulot nomi</label>
                <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="masalan: Sholi Alanga" />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
                <div>
                  <label className="input-label">Narx</label>
                  <input className="input" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="18,000" />
                </div>
                <div>
                  <label className="input-label">Birlik</label>
                  <select className="input" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
                    <option>so'm/kg</option>
                    <option>so'm/tonna</option>
                    <option>so'm/dasta</option>
                    <option>so'm/quti</option>
                    <option>so'm/dona</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
                <div>
                  <label className="input-label">Minimum buyurtma</label>
                  <input className="input" type="number" value={form.minOrder} onChange={(e) => setForm({ ...form, minOrder: e.target.value })} />
                </div>
                <div>
                  <label className="input-label">Birlik</label>
                  <select className="input" value={form.minOrderUnit} onChange={(e) => setForm({ ...form, minOrderUnit: e.target.value })}>
                    <option>kg</option>
                    <option>tonna</option>
                    <option>quti</option>
                  </select>
                </div>
              </div>

              <div style={{ marginBottom: 12 }}>
                <label className="input-label">Viloyat / Shahar</label>
                <select className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })}>
                  {REGIONS.map((r) => <option key={r}>{r}</option>)}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
                <div>
                  <label className="input-label">Telefon</label>
                  <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+998 90 ..." />
                </div>
                <div>
                  <label className="input-label">Telegram username</label>
                  <input className="input" value={form.tgUsername} onChange={(e) => setForm({ ...form, tgUsername: e.target.value })} placeholder="@username" />
                </div>
              </div>

              <div style={{ background: 'rgba(45,106,47,0.06)', padding: 12, borderRadius: 12, marginBottom: 12 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                  <input type="checkbox" checked={form.isForward} onChange={(e) => setForm({ ...form, isForward: e.target.checked })} />
                  📜 Hosilni oldindan sotish (Forward kontrakt)
                </label>
                {form.isForward && (
                  <input
                    className="input"
                    style={{ marginTop: 8 }}
                    value={form.harvestMonth}
                    onChange={(e) => setForm({ ...form, harvestMonth: e.target.value })}
                    placeholder="Hosil yig'ish oyi (masalan: Avg 2026)"
                  />
                )}
              </div>

              <button className="btn btn-primary btn-block" onClick={addListing} disabled={!form.name.trim() || !form.price.trim()}>
                E'lon qilish (+35 ball)
              </button>
            </div>
          )}

          <div className="prod-grid" style={{ marginTop: 10 }}>
            {myListings.map((l) => (
              <div key={l.id} className="prod-card">
                <ProductImage emoji={l.emoji || '🌾'} badge={l.badge} isForward={l.is_forward} />
                <div className="prod-info">
                  <div className="prod-name">{l.product_name}</div>
                  <div className="prod-price">
                    <span className="prod-amount">{l.price}</span>
                    <span className="prod-unit">{l.unit}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                    <button className="btn btn-ghost btn-sm" style={{ flex: 1 }} onClick={() => setQrListing(l)}>📱 QR</button>
                    <button className="btn btn-ghost btn-sm" style={{ flex: 1, color: 'var(--danger)' }} onClick={() => deleteListing(l.id)}>🗑️</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'dron' && (
        <>
          <div className="diag-hero" style={{ marginTop: 14 }}>
            <h2>Dron <em>Uber</em></h2>
            <p>Dron sotib olmasdan 10x tezroq purkash va dala skanerlash xizmatini chaqiring.</p>
          </div>

          <div className="s-title"><h2>Yaqin Dron Operatorlari</h2></div>
          {DRONE_OPERATORS.map((d) => (
            <div
              key={d.id}
              className="task-card"
              onClick={() => setDroneOrder({ ...droneOrder, operator: d.name, region: d.region })}
              style={{
                border: droneOrder.operator === d.name ? '1.5px solid var(--leaf)' : undefined,
                cursor: 'pointer',
              }}
            >
              <div className="task-icon" style={{ background: 'rgba(45,106,47,0.12)', fontSize: 22 }}>🚁</div>
              <div className="task-body">
                <div className="task-title">{d.name} · ⭐ {d.rating}</div>
                <div className="task-meta">
                  <span>{d.model} · 📍 {d.region}</span>
                  <span className="chip chip-green">{d.rate} {d.unit}</span>
                </div>
              </div>
            </div>
          ))}

          <div style={{ background: 'var(--paper)', border: '1px solid rgba(26,18,8,0.08)', borderRadius: 16, padding: 16, marginTop: 12 }}>
            <div style={{ fontWeight: 700, marginBottom: 10 }}>📋 Dron buyurtma berish ({droneOrder.operator})</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
              <div>
                <label className="input-label">Ekin</label>
                <input className="input" value={droneOrder.crop} onChange={(e) => setDroneOrder({ ...droneOrder, crop: e.target.value })} />
              </div>
              <div>
                <label className="input-label">Maydon (ga)</label>
                <input className="input" type="number" value={droneOrder.areaHa} onChange={(e) => setDroneOrder({ ...droneOrder, areaHa: e.target.value })} />
              </div>
            </div>
            <div style={{ marginBottom: 12 }}>
              <label className="input-label">Aloqa telefoni</label>
              <input className="input" value={droneOrder.phone} onChange={(e) => setDroneOrder({ ...droneOrder, phone: e.target.value })} placeholder="+998 90 123 45 67" />
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={submitDroneBooking}>
                {droneBooked ? '✅ Buyurtma qabul qilindi' : '🚁 Dron chaqirish'}
              </button>
              <button type="button" className="btn btn-soil" onClick={() => setPayDroneOpen(true)}>
                💳 Payme / Click
              </button>
            </div>
          </div>
          {payDroneOpen && (
            <PaymentModal
              onClose={() => setPayDroneOpen(false)}
              plan="drone_spray"
              title={`Dron Uber (${droneOrder.areaHa || 1} ga)`}
              amountUzs={Math.max(1, Number(droneOrder.areaHa) || 1) * 120000}
            />
          )}
        </>
      )}

      {tab === 'prices' && (
        <>
          <div className="alert alert-info" style={{ marginTop: 14 }}>
            <div className="alert-icon">📈</div>
            <div style={{ flex: 1 }}>
              <div className="alert-title">AI narx bashorati</div>
              <div className="alert-text">Bozor + ob-havo + mavsumiy trend asosida.</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '6px 0', marginBottom: 14, scrollbarWidth: 'none' }}>
            {PRICE_DATA.map((p, i) => (
              <button
                key={i}
                onClick={() => setSelectedCrop(i)}
                style={{
                  flexShrink: 0,
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: selectedCrop === i ? 'var(--soil)' : 'rgba(26,18,8,0.05)',
                  color: selectedCrop === i ? 'var(--cream)' : 'var(--soil)',
                  border: 'none',
                  fontSize: 13,
                  fontWeight: 500,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span style={{ fontSize: 18 }}>{p.icon}</span>{p.crop}
              </button>
            ))}
          </div>

          <div style={{ background: 'linear-gradient(135deg, var(--soil), var(--earth))', borderRadius: 18, padding: 20, color: 'var(--cream)', marginBottom: 14 }}>
            <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.6, color: 'rgba(245,240,232,0.6)' }}>{crop.icon} {crop.crop} narx bashorati</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 10 }}>
              <div>
                <div style={{ fontSize: 11, color: 'rgba(245,240,232,0.5)' }}>Hozir</div>
                <div style={{ fontFamily: 'var(--serif)', fontSize: 22, fontWeight: 700, color: '#fff' }}>{crop.current.toLocaleString()}</div>
                <div style={{ fontSize: 11, color: 'rgba(245,240,232,0.5)' }}>so'm/kg</div>
              </div>
              <div style={{ fontSize: 22, color: 'rgba(245,240,232,0.4)' }}>→</div>
              <div>
                <div style={{ fontSize: 11, color: 'rgba(245,240,232,0.5)' }}>Bashorat</div>
                <div style={{ fontFamily: 'var(--serif)', fontSize: 22, fontWeight: 700, color: 'var(--sprout)' }}>{crop.predicted.toLocaleString()}</div>
                <div style={{ fontSize: 11, color: crop.change.startsWith('+') ? 'var(--sprout)' : '#fca5a5' }}>{crop.change}</div>
              </div>
            </div>
          </div>

          <div className="alert alert-success">
            <div className="alert-icon">💡</div>
            <div style={{ flex: 1 }}>
              <div className="alert-title">Eng yaxshi sotuv kuni</div>
              <div className="alert-text">{crop.best} — bozor narxi maksimum darajada</div>
            </div>
          </div>
        </>
      )}

      {qrListing && <QrPassportModal listing={qrListing} onClose={() => setQrListing(null)} />}
    </div>
  )
}
