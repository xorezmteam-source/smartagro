'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { showToast } from '@/components/Toast'
import { loadLocationCache, distanceKm } from '@/lib/geolocation'

interface Listing {
  id: string
  product_name: string
  emoji: string
  price: string
  unit: string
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
}

// 50+ mahsulot katalogi
const PRODUCT_CATALOG = [
  // Sabzavotlar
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
  { emoji: '🌽', name: 'Makkajo\'xori', category: 'Sabzavot' },
  { emoji: '🥜', name: 'Yeryong\'oq', category: 'Sabzavot' },
  { emoji: '🫚', name: 'Kungaboqar', category: 'Sabzavot' },
  { emoji: '🥗', name: 'Ukrop (Shivit)', category: 'Ko\'kat' },
  { emoji: '🌿', name: 'Cilantro (Kashnich)', category: 'Ko\'kat' },
  { emoji: '🪴', name: 'Rayhon', category: 'Ko\'kat' },
  { emoji: '🫚', name: 'Zira', category: 'Ko\'kat' },
  // Mevalar
  { emoji: '🍇', name: 'Uzum', category: 'Meva' },
  { emoji: '🍈', name: 'Qovun Mirzachuli', category: 'Meva' },
  { emoji: '🍉', name: 'Tarvuz', category: 'Meva' },
  { emoji: '🍑', name: 'Shaftoli', category: 'Meva' },
  { emoji: '🍒', name: 'Gilos', category: 'Meva' },
  { emoji: '🍓', name: 'Qulupnay', category: 'Meva' },
  { emoji: '🫐', name: 'Ko\'k smorodina', category: 'Meva' },
  { emoji: '🍎', name: 'Olma', category: 'Meva' },
  { emoji: '🍐', name: 'Nok', category: 'Meva' },
  { emoji: '🍊', name: 'Mandarin', category: 'Meva' },
  { emoji: '🍋', name: 'Limon', category: 'Meva' },
  { emoji: '🍌', name: 'Banan', category: 'Meva' },
  { emoji: '🥭', name: 'Anor', category: 'Meva' },
  { emoji: '🍑', name: 'O\'rik', category: 'Meva' },
  { emoji: '🫒', name: 'Zaytun', category: 'Meva' },
  { emoji: '🌰', name: 'Yong\'oq', category: 'Meva' },
  { emoji: '🥝', name: 'Kivi', category: 'Meva' },
  { emoji: '🍍', name: 'Anjir', category: 'Meva' },
  // Don va texnik ekinlar
  { emoji: '🌾', name: 'Bug\'doy', category: 'Don' },
  { emoji: '🌾', name: 'Arpa', category: 'Don' },
  { emoji: '🌾', name: 'Sholi (Guruch)', category: 'Don' },
  { emoji: '🌾', name: 'Jo\'xori', category: 'Don' },
  { emoji: '☁️', name: 'Paxta', category: 'Texnik' },
  { emoji: '🫚', name: 'Zigir', category: 'Texnik' },
  { emoji: '🌻', name: 'Kungaboqar urug\'i', category: 'Texnik' },
  // Boshqalar
  { emoji: '🍄', name: 'Qo\'ziqorin', category: 'Boshqa' },
  { emoji: '🥚', name: 'Tuxum', category: 'Chorva' },
  { emoji: '🍯', name: 'Asal', category: 'Boshqa' },
  { emoji: '🥛', name: 'Sut', category: 'Chorva' },
  { emoji: '🧀', name: 'Pishloq', category: 'Chorva' },
]

const REGIONS = [
  'Toshkent shahar', 'Toshkent viloyati', 'Samarqand', 'Buxoro',
  'Andijon', "Farg'ona", 'Namangan', 'Qashqadaryo', 'Surxondaryo',
  'Xorazm', 'Jizzax', 'Sirdaryo', 'Navoiy', "Qoraqalpog'iston"
]

const REGION_COORDS: Record<string, [number, number]> = {
  'Toshkent shahar': [41.31, 69.24],
  'Toshkent viloyati': [41.0, 69.5],
  'Samarqand': [39.65, 66.96],
  'Buxoro': [39.77, 64.46],
  'Andijon': [40.78, 72.34],
  "Farg'ona": [40.39, 71.79],
  'Namangan': [41.00, 71.67],
  'Qashqadaryo': [38.86, 65.79],
  'Surxondaryo': [37.94, 67.57],
  'Xorazm': [41.55, 60.63],
  'Jizzax': [40.12, 67.84],
  'Sirdaryo': [40.38, 68.70],
  'Navoiy': [40.08, 65.38],
  "Qoraqalpog'iston": [42.45, 59.61],
}

// Telegram bot orqali sotib olish
const BOT_USERNAME = 'SmartAgroUzBot'

function openTelegramBot(listing: Listing) {
  const productInfo = encodeURIComponent(
    `${listing.emoji} ${listing.product_name} | ${listing.price} ${listing.unit} | Min: ${listing.min_order || 1} ${listing.min_order_unit || 'kg'} | Sotuvchi: ${listing.farmer_name || 'Fermer'} | ${listing.location || ''}`
  )
  const startParam = `buy_${listing.id}`
  const tgUrl = `https://t.me/${BOT_USERNAME}?start=${startParam}`
  window.open(tgUrl, '_blank')
}

// Real Unsplash product images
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
  '🥔': { url: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=400&h=300&fit=crop', fallback: '#fef3c7' },
  '🍑': { url: 'https://images.unsplash.com/photo-1629828874514-c91be62b13c1?w=400&h=300&fit=crop', fallback: '#ffe4e6' },
  '🍓': { url: 'https://images.unsplash.com/photo-1464965911861-746a04b4bca6?w=400&h=300&fit=crop', fallback: '#fee2e2' },
  '☁️': { url: 'https://images.unsplash.com/photo-1605000797499-95a51c5269ae?w=400&h=300&fit=crop', fallback: '#f0f9ff' },
  '🌽': { url: 'https://images.unsplash.com/photo-1551754655-cd27e38d2076?w=400&h=300&fit=crop', fallback: '#fefce8' },
  '🍎': { url: 'https://images.unsplash.com/photo-1568702846914-96b305d2aaeb?w=400&h=300&fit=crop', fallback: '#fee2e2' },
  '🍐': { url: 'https://images.unsplash.com/photo-1514756331096-242fdeb70d4a?w=400&h=300&fit=crop', fallback: '#f7fee7' },
  '🍊': { url: 'https://images.unsplash.com/photo-1582979512210-99b6a53386f9?w=400&h=300&fit=crop', fallback: '#fff7ed' },
  '🍋': { url: 'https://images.unsplash.com/photo-1590502593747-42a996133562?w=400&h=300&fit=crop', fallback: '#fefce8' },
  '🍒': { url: 'https://images.unsplash.com/photo-1528821128474-27f963b062bf?w=400&h=300&fit=crop', fallback: '#fee2e2' },
  '🫐': { url: 'https://images.unsplash.com/photo-1498557850523-fd3d118b962e?w=400&h=300&fit=crop', fallback: '#ede9fe' },
  '🥝': { url: 'https://images.unsplash.com/photo-1618897996318-5a901fa696ca?w=400&h=300&fit=crop', fallback: '#dcfce7' },
  '🥭': { url: 'https://images.unsplash.com/photo-1553279768-865429fa0078?w=400&h=300&fit=crop', fallback: '#fff7ed' },
  '🫛': { url: 'https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?w=400&h=300&fit=crop', fallback: '#dcfce7' },
  '🫘': { url: 'https://images.unsplash.com/photo-1515543904379-3d757afe72e4?w=400&h=300&fit=crop', fallback: '#fef3c7' },
  '🥦': { url: 'https://images.unsplash.com/photo-1459411621453-7b03977f4bfc?w=400&h=300&fit=crop', fallback: '#dcfce7' },
  '🍆': { url: 'https://images.unsplash.com/photo-1590868309235-ea34bed7bd7f?w=400&h=300&fit=crop', fallback: '#f5f3ff' },
  '🫑': { url: 'https://images.unsplash.com/photo-1563565375-f3fdfdbefa83?w=400&h=300&fit=crop', fallback: '#dcfce7' },
  '🌶️': { url: 'https://images.unsplash.com/photo-1583119022894-919a68a3d0e3?w=400&h=300&fit=crop', fallback: '#fee2e2' },
  '🥜': { url: 'https://images.unsplash.com/photo-1567892737950-30c4db37cd89?w=400&h=300&fit=crop', fallback: '#fef3c7' },
  '🍄': { url: 'https://images.unsplash.com/photo-1504545102780-26774c1bb073?w=400&h=300&fit=crop', fallback: '#fef3c7' },
  '🥚': { url: 'https://images.unsplash.com/photo-1518569656558-1f25e69d2049?w=400&h=300&fit=crop', fallback: '#fef9c3' },
  '🍯': { url: 'https://images.unsplash.com/photo-1558642452-9d2a7deb7f62?w=400&h=300&fit=crop', fallback: '#fef3c7' },
  '🥛': { url: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&h=300&fit=crop', fallback: '#f0f9ff' },
  '🌻': { url: 'https://images.unsplash.com/photo-1566842600175-97dca489844f?w=400&h=300&fit=crop', fallback: '#fefce8' },
  '🫚': { url: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400&h=300&fit=crop', fallback: '#fef9c3' },
}

function ProductImage({ emoji, badge }: { emoji: string; badge?: string | null }) {
  const [errored, setErrored] = useState(false)
  const img = PRODUCT_IMGS[emoji] || PRODUCT_IMGS['🌾']

  return (
    <div
      className="prod-img"
      style={{
        position: 'relative',
        overflow: 'hidden',
        background: errored
          ? `linear-gradient(135deg, ${img.fallback}, ${img.fallback}dd)`
          : undefined,
      }}
    >
      {!errored ? (
        <img
          src={img.url}
          alt={emoji}
          onError={() => setErrored(true)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
            transition: 'transform 0.5s ease',
          }}
        />
      ) : (
        <div style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: `linear-gradient(135deg, ${img.fallback}, ${img.fallback}99)`,
        }}>
          <span style={{ fontSize: 52, filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.12))' }}>{emoji}</span>
        </div>
      )}
      {badge && <div className="prod-badge">{badge}</div>}
    </div>
  )
}

const PRICE_DATA = [
  { crop: 'Pomidor', icon: '🍅', current: 18000, predicted: 24000, change: '+33%', best: '15-iyul' },
  { crop: 'Bug\'doy', icon: '🌾', current: 4500, predicted: 5200, change: '+15%', best: '20-iyul' },
  { crop: 'Paxta', icon: '☁️', current: 8200, predicted: 9100, change: '+11%', best: '5-avgust' },
  { crop: 'Qovun', icon: '🍈', current: 12000, predicted: 10500, change: '-12%', best: 'Hozir soting' },
  { crop: 'Uzum', icon: '🍇', current: 15000, predicted: 19000, change: '+27%', best: '10-avgust' },
  { crop: 'Kartoshka', icon: '🥔', current: 5500, predicted: 6200, change: '+13%', best: '25-iyun' },
]

export default function MarketPage() {
  const [tab, setTab] = useState<'buy' | 'sell' | 'prices'>('buy')
  const [listings, setListings] = useState<Listing[]>([])
  const [myListings, setMyListings] = useState<Listing[]>([])
  const [userId, setUserId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [selectedCrop, setSelectedCrop] = useState(0)
  const [userLat, setUserLat] = useState<number | null>(null)
  const [userLng, setUserLng] = useState<number | null>(null)
  const [categoryFilter, setCategoryFilter] = useState('Hammasi')
  const [searchQuery, setSearchQuery] = useState('')

  // Form state
  const [form, setForm] = useState({
    name: '', emoji: '🍅', price: '', unit: "so'm/kg",
    location: 'Toshkent viloyati', minOrder: '50', minOrderUnit: 'kg',
    phone: '', tgUsername: '', badge: ''
  })

  const supabase = createClient()

  useEffect(() => {
    const cache = loadLocationCache()
    if (cache) { setUserLat(cache.latitude); setUserLng(cache.longitude) }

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
  }, [])

  // Distance calculation
  const getDistance = (listing: Listing): number | null => {
    if (!userLat || !userLng || !listing.location) return null
    const coords = REGION_COORDS[listing.location]
    if (!coords) return null
    return Math.round(distanceKm(userLat, userLng, coords[0], coords[1]))
  }

  const categories = ['Hammasi', 'Sabzavot', 'Meva', 'Don', 'Texnik', 'Ko\'kat', 'Chorva', 'Boshqa']

  const filteredListings = listings.filter(l => {
    const matchSearch = !searchQuery || l.product_name.toLowerCase().includes(searchQuery.toLowerCase())
    return matchSearch
  })

  const addListing = async () => {
    if (!userId || !form.name.trim() || !form.price.trim()) return
    const coords = REGION_COORDS[form.location] || [41.31, 69.24]

    const { data, error } = await supabase.from('marketplace_listings').insert({
      user_id: userId,
      product_name: form.name.trim(),
      emoji: form.emoji,
      price: form.price.trim(),
      unit: form.unit,
      location: form.location,
      lat: coords[0],
      lng: coords[1],
      min_order: parseInt(form.minOrder) || 1,
      min_order_unit: form.minOrderUnit,
      farmer_name: 'Siz',
      phone: form.phone.trim() || null,
      telegram_username: form.tgUsername.trim() || null,
      badge: form.badge || null,
      is_active: true,
    }).select().single()

    if (error) { showToast('Xatolik: ' + error.message) }
    else if (data) {
      setMyListings([data, ...myListings])
      setListings([data, ...listings])
      setForm({ name: '', emoji: '🍅', price: '', unit: "so'm/kg", location: 'Toshkent viloyati', minOrder: '50', minOrderUnit: 'kg', phone: '', tgUsername: '', badge: '' })
      setAdding(false)
      showToast("E'lon qilindi! 🎉")
    }
  }

  const deleteListing = async (id: string) => {
    if (!confirm("O'chirishni xohlaysizmi?")) return
    await supabase.from('marketplace_listings').delete().eq('id', id)
    setMyListings(myListings.filter(l => l.id !== id))
    setListings(listings.filter(l => l.id !== id))
    showToast("O'chirildi")
  }

  const crop = PRICE_DATA[selectedCrop]

  return (
    <div className="page">
      <div className="market-tabs" style={{ marginTop: 18 }}>
        <button className={'mt-tab' + (tab === 'buy' ? ' active' : '')} onClick={() => setTab('buy')}>🛒 Bozor</button>
        <button className={'mt-tab' + (tab === 'sell' ? ' active' : '')} onClick={() => setTab('sell')}>💰 Sotish</button>
        <button className={'mt-tab' + (tab === 'prices' ? ' active' : '')} onClick={() => setTab('prices')}>📊 Narxlar</button>
      </div>

      {tab === 'buy' && (
        <>
          {/* Search */}
          <div style={{ position: 'relative', marginTop: 14, marginBottom: 10 }}>
            <input
              className="input"
              placeholder="🔍 Mahsulot qidirish... (pomidor, uzum, paxta...)"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{ paddingLeft: 16 }}
            />
          </div>

          {/* Category filter */}
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '2px 0 10px', scrollbarWidth: 'none' }}>
            {categories.map(cat => (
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
                  transition: 'all 0.2s',
                  whiteSpace: 'nowrap',
                }}
              >{cat}</button>
            ))}
          </div>

          {filteredListings.length === 0 && (
            <div style={{ padding: '40px 20px', textAlign: 'center', color: '#7a6850' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>🌾</div>
              <div style={{ fontFamily: 'var(--serif)', fontSize: 17, marginBottom: 6 }}>Hozircha mahsulotlar yo'q</div>
              <div style={{ fontSize: 13 }}>Sotuvchilar tez orada qo'shadi</div>
            </div>
          )}

          <div className="prod-grid stagger" style={{ marginTop: 4 }}>
            {filteredListings.map(l => {
              const dist = getDistance(l)
              return (
                <div key={l.id} className="prod-card">
                  <ProductImage emoji={l.emoji || '🌾'} badge={l.badge} />
                  <div className="prod-info">
                    <div className="prod-name">{l.product_name}</div>

                    {/* Location + distance */}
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

                    <div className="prod-farmer" style={{ marginBottom: 4 }}>{l.farmer_name || 'Fermer'}</div>

                    {/* Min order */}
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

                    {/* Telegram buy button */}
                    <button
                      onClick={() => openTelegramBot(l)}
                      style={{
                        width: '100%',
                        marginTop: 10,
                        padding: '9px 0',
                        background: 'linear-gradient(135deg, #2AABEE, #229ED9)',
                        color: '#fff',
                        border: 'none',
                        borderRadius: 10,
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        transition: 'all 0.2s',
                        boxShadow: '0 3px 10px rgba(42,171,238,0.3)',
                        fontFamily: 'var(--sans)',
                        letterSpacing: '-0.1px',
                      }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                        <path d="M12 0C5.37 0 0 5.37 0 12s5.37 12 12 12 12-5.37 12-12S18.63 0 12 0zm5.94 8.19l-2.03 9.56c-.15.68-.55.85-1.11.53l-3.07-2.26-1.48 1.43c-.16.16-.3.3-.62.3l.22-3.13 5.72-5.16c.25-.22-.05-.34-.38-.12L6.29 14.53l-3.02-.94c-.66-.2-.67-.66.14-.98l11.81-4.55c.55-.2 1.03.13.72.97v.16z" fill="white"/>
                      </svg>
                      Sotib olish
                    </button>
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
            <p>To'g'ridan-to'g'ri xaridorga. Telegram orqali bog'lanish.</p>
          </div>

          <div className="s-title">
            <h2>E'lonlarim</h2>
            <button className="btn btn-primary btn-sm" onClick={() => setAdding(!adding)}>
              {adding ? 'Bekor' : '+ Qo\'shish'}
            </button>
          </div>

          {adding && (
            <div style={{ background: 'var(--paper)', border: '1px solid rgba(26,18,8,0.08)', borderRadius: 18, padding: 18, marginBottom: 16 }}>
              {/* Product selector */}
              <label className="input-label">Mahsulot tanlang</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginBottom: 14, maxHeight: 200, overflowY: 'auto' }}>
                {PRODUCT_CATALOG.map((p, i) => (
                  <button
                    key={i}
                    onClick={() => setForm({ ...form, emoji: p.emoji, name: p.name })}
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
                      transition: 'all 0.2s',
                    }}
                  >
                    <span style={{ fontSize: 22 }}>{p.emoji}</span>
                    <span style={{ fontSize: 9.5, color: 'var(--soil)', fontWeight: 500, textAlign: 'center', lineHeight: 1.2 }}>{p.name}</span>
                  </button>
                ))}
              </div>

              {/* Custom name override */}
              <div style={{ marginBottom: 12 }}>
                <label className="input-label">Mahsulot nomi (o'zgartirsa bo'ladi)</label>
                <input className="input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="masalan: Pomidor BIO" />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
                <div>
                  <label className="input-label">Narx</label>
                  <input className="input" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} placeholder="18,000" />
                </div>
                <div>
                  <label className="input-label">Birlik</label>
                  <select className="input" value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })}>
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
                  <input className="input" type="number" value={form.minOrder} onChange={e => setForm({ ...form, minOrder: e.target.value })} placeholder="50" />
                </div>
                <div>
                  <label className="input-label">Birlik</label>
                  <select className="input" value={form.minOrderUnit} onChange={e => setForm({ ...form, minOrderUnit: e.target.value })}>
                    <option>kg</option>
                    <option>tonna</option>
                    <option>dasta</option>
                    <option>quti</option>
                    <option>dona</option>
                  </select>
                </div>
              </div>

              <div style={{ marginBottom: 12 }}>
                <label className="input-label">Viloyat / Shahar</label>
                <select className="input" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })}>
                  {REGIONS.map(r => <option key={r}>{r}</option>)}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
                <div>
                  <label className="input-label">Telegram username</label>
                  <input className="input" value={form.tgUsername} onChange={e => setForm({ ...form, tgUsername: e.target.value })} placeholder="@username" />
                </div>
                <div>
                  <label className="input-label">Belgi (ixtiyoriy)</label>
                  <select className="input" value={form.badge} onChange={e => setForm({ ...form, badge: e.target.value })}>
                    <option value="">Yo'q</option>
                    <option>BIO</option>
                    <option>EKO</option>
                    <option>YANGI</option>
                    <option>TOZA</option>
                  </select>
                </div>
              </div>

              <button
                className="btn btn-primary btn-block"
                onClick={addListing}
                disabled={!form.name.trim() || !form.price.trim()}
              >
                E'lon qilish
              </button>
            </div>
          )}

          {myListings.length === 0 && !adding && (
            <div style={{ padding: '30px 20px', textAlign: 'center', color: '#7a6850' }}>
              <div style={{ fontSize: 40, marginBottom: 10 }}>📦</div>
              <div style={{ fontSize: 14 }}>Hali e'lonlaringiz yo'q</div>
            </div>
          )}

          <div className="prod-grid" style={{ marginTop: 10 }}>
            {myListings.map(l => (
              <div key={l.id} className="prod-card">
                <ProductImage emoji={l.emoji || '🌾'} badge={l.badge} />
                <div className="prod-info">
                  <div className="prod-name">{l.product_name}</div>
                  {l.location && <div style={{ fontSize: 11, color: '#7a6850', marginBottom: 4 }}>📍 {l.location}</div>}
                  {l.min_order && (
                    <div style={{ fontSize: 10.5, color: 'var(--leaf)', fontFamily: 'var(--mono)', fontWeight: 600, marginBottom: 6 }}>
                      MIN: {l.min_order} {l.min_order_unit}
                    </div>
                  )}
                  <div className="prod-price">
                    <span className="prod-amount">{l.price}</span>
                    <span className="prod-unit">{l.unit}</span>
                  </div>
                  <button className="btn btn-ghost btn-sm" style={{ marginTop: 8, width: '100%', color: 'var(--danger)' }} onClick={() => deleteListing(l.id)}>
                    🗑️ O'chirish
                  </button>
                </div>
              </div>
            ))}
          </div>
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
              <button key={i} onClick={() => setSelectedCrop(i)} style={{
                flexShrink: 0, padding: '10px 14px', borderRadius: 12,
                background: selectedCrop === i ? 'var(--soil)' : 'rgba(26,18,8,0.05)',
                color: selectedCrop === i ? 'var(--cream)' : 'var(--soil)',
                border: 'none', fontSize: 13, fontWeight: 500, cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: 6, transition: 'all 0.2s',
              }}>
                <span style={{ fontSize: 18 }}>{p.icon}</span>{p.crop}
              </button>
            ))}
          </div>

          <div style={{ background: 'linear-gradient(135deg, var(--soil), var(--earth))', borderRadius: 18, padding: 20, color: 'var(--cream)', marginBottom: 14, position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: -40, right: -40, width: 160, height: 160, borderRadius: '50%', background: 'radial-gradient(circle, rgba(134,239,172,0.2) 0%, transparent 70%)' }}></div>
            <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.6, color: 'rgba(245,240,232,0.6)', position: 'relative' }}>{crop.icon} {crop.crop} narx bashorati</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 10, position: 'relative' }}>
              <div>
                <div style={{ fontSize: 11, color: 'rgba(245,240,232,0.5)' }}>Hozir</div>
                <div style={{ fontFamily: 'var(--serif)', fontSize: 22, fontWeight: 700, color: '#fff', letterSpacing: -0.5 }}>{crop.current.toLocaleString()}</div>
                <div style={{ fontSize: 11, color: 'rgba(245,240,232,0.5)' }}>so'm/kg</div>
              </div>
              <div style={{ fontSize: 22, color: 'rgba(245,240,232,0.4)' }}>→</div>
              <div>
                <div style={{ fontSize: 11, color: 'rgba(245,240,232,0.5)' }}>Bashorat</div>
                <div style={{ fontFamily: 'var(--serif)', fontSize: 22, fontWeight: 700, color: 'var(--sprout)', letterSpacing: -0.5 }}>{crop.predicted.toLocaleString()}</div>
                <div style={{ fontSize: 11, color: crop.change.startsWith('+') ? 'var(--sprout)' : '#fca5a5' }}>{crop.change}</div>
              </div>
            </div>
            <svg viewBox="0 0 300 80" style={{ width: '100%', height: 80, marginTop: 14, position: 'relative' }}>
              <defs>
                <linearGradient id="lg2" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="#86efac" stopOpacity="0.5" />
                  <stop offset="1" stopColor="#86efac" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M 0,60 Q 50,55 80,45 T 160,30 T 240,20 T 300,10 L 300,80 L 0,80 Z" fill="url(#lg2)" />
              <path d="M 0,60 Q 50,55 80,45 T 160,30 T 240,20 T 300,10" stroke="#86efac" strokeWidth="2" fill="none" />
              <circle cx="300" cy="10" r="4" fill="#fff" />
            </svg>
          </div>

          <div className="alert alert-success">
            <div className="alert-icon">💡</div>
            <div style={{ flex: 1 }}>
              <div className="alert-title">Eng yaxshi sotuv kuni</div>
              <div className="alert-text">{crop.best} — bozor narxi maksimum darajada</div>
            </div>
          </div>

          <div className="s-title"><h2>Barcha ekinlar</h2></div>
          {PRICE_DATA.map((p, i) => (
            <div key={i} className="task-card" onClick={() => setSelectedCrop(i)} style={{ cursor: 'pointer' }}>
              <div className="task-icon" style={{ background: 'rgba(26,18,8,0.06)', fontSize: 22 }}>{p.icon}</div>
              <div className="task-body">
                <div className="task-title">{p.crop}</div>
                <div className="task-meta">
                  <span>{p.current.toLocaleString()} → {p.predicted.toLocaleString()} so'm</span>
                  <span className={'chip ' + (p.change.startsWith('+') ? 'chip-green' : 'chip-rust')}>{p.change}</span>
                </div>
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  )
}
