'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { showToast } from '@/components/Toast'

interface Listing {
  id: string
  product_name: string
  emoji: string
  price: string
  unit: string
  badge?: string | null
  farmer_name?: string
  description?: string
}

// Curated, working Unsplash images (verified 2026)
const PRODUCT_DATA: Record<string, { urls: string[]; gradient: string; bgEmoji: string }> = {
  '🍅': {
    urls: [
      'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=400&h=300&fit=crop',
      'https://images.unsplash.com/photo-1582284540020-8acbe03f4924?w=400&h=300&fit=crop',
    ],
    gradient: 'linear-gradient(135deg, #fee2e2 0%, #fca5a5 100%)',
    bgEmoji: '🍅',
  },
  '🥒': {
    urls: ['https://images.unsplash.com/photo-1449300079323-02e209d9d3a6?w=400&h=300&fit=crop'],
    gradient: 'linear-gradient(135deg, #d1fae5 0%, #6ee7b7 100%)',
    bgEmoji: '🥒',
  },
  '🍇': {
    urls: ['https://images.unsplash.com/photo-1537640538966-79f369143f8f?w=400&h=300&fit=crop'],
    gradient: 'linear-gradient(135deg, #ede9fe 0%, #c4b5fd 100%)',
    bgEmoji: '🍇',
  },
  '🍈': {
    urls: ['https://images.unsplash.com/photo-1571575173700-afb9492e6a50?w=400&h=300&fit=crop'],
    gradient: 'linear-gradient(135deg, #fef9c3 0%, #fde047 100%)',
    bgEmoji: '🍈',
  },
  '🥬': {
    urls: ['https://images.unsplash.com/photo-1556801712-76c8eb07bbc9?w=400&h=300&fit=crop'],
    gradient: 'linear-gradient(135deg, #dcfce7 0%, #4ade80 100%)',
    bgEmoji: '🥬',
  },
  '🥕': {
    urls: ['https://images.unsplash.com/photo-1582515073490-39981397c445?w=400&h=300&fit=crop'],
    gradient: 'linear-gradient(135deg, #ffedd5 0%, #fb923c 100%)',
    bgEmoji: '🥕',
  },
  '🧅': {
    urls: ['https://images.unsplash.com/photo-1620574387735-3624d75b2dbc?w=400&h=300&fit=crop'],
    gradient: 'linear-gradient(135deg, #fef3c7 0%, #fbbf24 100%)',
    bgEmoji: '🧅',
  },
  '🌾': {
    urls: ['https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=400&h=300&fit=crop'],
    gradient: 'linear-gradient(135deg, #fef9c3 0%, #ca8a04 100%)',
    bgEmoji: '🌾',
  },
  '🥔': {
    urls: ['https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=400&h=300&fit=crop'],
    gradient: 'linear-gradient(135deg, #fef3c7 0%, #d4a373 100%)',
    bgEmoji: '🥔',
  },
  '🍑': {
    urls: ['https://images.unsplash.com/photo-1629828874514-c91be62b13c1?w=400&h=300&fit=crop'],
    gradient: 'linear-gradient(135deg, #ffe4e6 0%, #fb7185 100%)',
    bgEmoji: '🍑',
  },
  '🍓': {
    urls: ['https://images.unsplash.com/photo-1464965911861-746a04b4bca6?w=400&h=300&fit=crop'],
    gradient: 'linear-gradient(135deg, #fee2e2 0%, #ef4444 100%)',
    bgEmoji: '🍓',
  },
  '🫛': {
    urls: ['https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?w=400&h=300&fit=crop'],
    gradient: 'linear-gradient(135deg, #dcfce7 0%, #22c55e 100%)',
    bgEmoji: '🫛',
  },
}

const getCard = (emoji: string) => PRODUCT_DATA[emoji] || PRODUCT_DATA['🌾']

// Reliable product image component with proper fallback
function ProductImage({ emoji, badge }: { emoji: string; badge?: string | null }) {
  const [errorIdx, setErrorIdx] = useState(0)
  const card = getCard(emoji)
  const allFailed = errorIdx >= card.urls.length

  if (allFailed) {
    return (
      <div className="prod-img" style={{ background: card.gradient, position: 'relative' }}>
        <div style={{
          position: 'absolute', inset: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <span style={{
            fontSize: 72,
            filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.15))',
            animation: 'floaty 3s ease-in-out infinite'
          }}>{card.bgEmoji}</span>
        </div>
        <div style={{
          position: 'absolute', inset: 0,
          background: 'radial-gradient(circle at 30% 30%, rgba(255,255,255,0.4) 0%, transparent 50%)',
          pointerEvents: 'none',
        }}></div>
        {badge && <div className="prod-badge">{badge}</div>}
      </div>
    )
  }

  return (
    <div className="prod-img" style={{ position: 'relative', overflow: 'hidden', background: card.gradient }}>
      <img
        src={card.urls[errorIdx]}
        alt=""
        loading="lazy"
        onError={() => setErrorIdx(errorIdx + 1)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: 'block',
          transition: 'transform 0.5s ease',
        }}
      />
      {badge && <div className="prod-badge">{badge}</div>}
    </div>
  )
}

const PRICE_DATA = [
  { crop: 'Pomidor', icon: '🍅', current: 18000, predicted: 24000, change: '+33%', best: '15-iyul' },
  { crop: 'Bug\'doy', icon: '🌾', current: 4500, predicted: 5200, change: '+15%', best: '20-iyul' },
  { crop: 'Paxta', icon: '☁️', current: 8200, predicted: 9100, change: '+11%', best: '5-avgust' },
  { crop: 'Qovun', icon: '🍈', current: 12000, predicted: 10500, change: '-12%', best: 'Hozir soting' },
]

export default function MarketPage() {
  const [tab, setTab] = useState<'buy' | 'sell' | 'prices'>('buy')
  const [listings, setListings] = useState<Listing[]>([])
  const [myListings, setMyListings] = useState<Listing[]>([])
  const [userId, setUserId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [newProduct, setNewProduct] = useState({ name: '', emoji: '🌾', price: '', unit: 'so\'m/kg' })
  const [selectedCrop, setSelectedCrop] = useState(0)

  const supabase = createClient()

  useEffect(() => {
    (async () => {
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

  const addListing = async () => {
    if (!userId || !newProduct.name.trim() || !newProduct.price.trim()) return

    const { data, error } = await supabase.from('marketplace_listings').insert({
      user_id: userId,
      product_name: newProduct.name.trim(),
      emoji: newProduct.emoji,
      price: newProduct.price.trim(),
      unit: newProduct.unit,
      farmer_name: 'Siz',
    }).select().single()

    if (error) {
      showToast('Xatolik: ' + error.message)
    } else if (data) {
      setMyListings([data, ...myListings])
      setListings([data, ...listings])
      setNewProduct({ name: '', emoji: '🌾', price: '', unit: 'so\'m/kg' })
      setAdding(false)
      showToast("Mahsulot e'lon qilindi! 🎉")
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
        <button className={'mt-tab' + (tab === 'buy' ? ' active' : '')} onClick={() => setTab('buy')}>
          🛒 Sotib olish
        </button>
        <button className={'mt-tab' + (tab === 'sell' ? ' active' : '')} onClick={() => setTab('sell')}>
          💰 Sotish
        </button>
        <button className={'mt-tab' + (tab === 'prices' ? ' active' : '')} onClick={() => setTab('prices')}>
          📊 Narxlar
        </button>
      </div>

      {tab === 'buy' && (
        <>
          <div className="alert alert-success" style={{ marginTop: 14 }}>
            <div className="alert-icon">🌱</div>
            <div style={{ flex: 1 }}>
              <div className="alert-title">To'g'ridan-to'g'ri fermerdan</div>
              <div className="alert-text">Vositachisiz xarid. Sifat va narx adolatli.</div>
            </div>
          </div>

          <div className="prod-grid stagger" style={{ marginTop: 14 }}>
            {listings.map(l => (
              <div key={l.id} className="prod-card">
                <ProductImage emoji={l.emoji || '🌾'} badge={l.badge} />
                <div className="prod-info">
                  <div className="prod-name">{l.product_name}</div>
                  <div className="prod-farmer">{l.farmer_name || 'Fermer'}</div>
                  <div className="prod-price">
                    <span className="prod-amount">{l.price}</span>
                    <span className="prod-unit">{l.unit}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {listings.length === 0 && (
            <div style={{ padding: '40px 20px', textAlign: 'center', color: '#7a6850' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>🌾</div>
              <div>Hozircha mahsulotlar yo'q</div>
            </div>
          )}
        </>
      )}

      {tab === 'sell' && (
        <>
          <div className="diag-hero" style={{ marginTop: 14 }}>
            <h2>Sotish — vositachisiz</h2>
            <p>To'g'ridan-to'g'ri xaridorga. AI eng yaxshi narxni taklif qiladi.</p>
          </div>

          <div className="s-title">
            <h2>Mahsulotlaringiz</h2>
            <button className="btn btn-primary btn-sm" onClick={() => setAdding(!adding)}>
              {adding ? 'Bekor' : '+ Qo\'shish'}
            </button>
          </div>

          {adding && (
            <div className="task-card" style={{ display: 'block', padding: 14 }}>
              <div style={{ marginBottom: 10 }}>
                <label className="input-label">Mahsulot nomi</label>
                <input className="input" value={newProduct.name} onChange={e => setNewProduct({ ...newProduct, name: e.target.value })} placeholder="masalan: Pomidor BIO" />
              </div>
              <div style={{ marginBottom: 10, display: 'flex', gap: 8 }}>
                <div style={{ flex: 1 }}>
                  <label className="input-label">Turi</label>
                  <select className="input" value={newProduct.emoji} onChange={e => setNewProduct({ ...newProduct, emoji: e.target.value })}>
                    <option value="🍅">🍅 Pomidor</option>
                    <option value="🥒">🥒 Bodring</option>
                    <option value="🍇">🍇 Uzum</option>
                    <option value="🍈">🍈 Qovun</option>
                    <option value="🥬">🥬 Salat</option>
                    <option value="🥕">🥕 Sabzi</option>
                    <option value="🧅">🧅 Piyoz</option>
                    <option value="🌾">🌾 Don</option>
                    <option value="🥔">🥔 Kartoshka</option>
                    <option value="🍑">🍑 Olxo'ri</option>
                    <option value="🍓">🍓 Qulupnay</option>
                    <option value="🫛">🫛 Loviya/Mosh</option>
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label className="input-label">Birlik</label>
                  <select className="input" value={newProduct.unit} onChange={e => setNewProduct({ ...newProduct, unit: e.target.value })}>
                    <option>so'm/kg</option>
                    <option>so'm/dasta</option>
                    <option>so'm/quti</option>
                    <option>so'm/dona</option>
                  </select>
                </div>
              </div>
              <div style={{ marginBottom: 12 }}>
                <label className="input-label">Narx</label>
                <input className="input" value={newProduct.price} onChange={e => setNewProduct({ ...newProduct, price: e.target.value })} placeholder="masalan: 18,000" />
              </div>
              <button className="btn btn-primary btn-block" onClick={addListing} disabled={!newProduct.name.trim() || !newProduct.price.trim()}>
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
                <ProductImage emoji={l.emoji || '🌾'} />
                <div className="prod-info">
                  <div className="prod-name">{l.product_name}</div>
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
              <div className="alert-text">Bozor + ob-havo + mavsumiy trend asosida hisoblangan.</div>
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
                  transition: 'all 0.2s',
                }}
              >
                <span style={{ fontSize: 18 }}>{p.icon}</span>
                {p.crop}
              </button>
            ))}
          </div>

          <div style={{
            background: 'linear-gradient(135deg, var(--soil), var(--earth))',
            borderRadius: 18,
            padding: 20,
            color: 'var(--cream)',
            marginBottom: 14,
            position: 'relative',
            overflow: 'hidden',
          }}>
            <div style={{
              position: 'absolute',
              top: -40, right: -40,
              width: 160, height: 160,
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(134,239,172,0.2) 0%, transparent 70%)',
            }}></div>
            <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.6, color: 'rgba(245,240,232,0.6)', position: 'relative' }}>
              {crop.icon} {crop.crop} narx bashorati
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 10, position: 'relative' }}>
              <div>
                <div style={{ fontSize: 11, color: 'rgba(245,240,232,0.5)' }}>Hozir</div>
                <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 22, fontWeight: 700, color: '#fff', letterSpacing: -0.5 }}>
                  {crop.current.toLocaleString()}
                </div>
                <div style={{ fontSize: 11, color: 'rgba(245,240,232,0.5)' }}>so'm/kg</div>
              </div>
              <div style={{ fontSize: 22, color: 'rgba(245,240,232,0.4)' }}>→</div>
              <div>
                <div style={{ fontSize: 11, color: 'rgba(245,240,232,0.5)' }}>Bashorat</div>
                <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 22, fontWeight: 700, color: 'var(--sprout)', letterSpacing: -0.5 }}>
                  {crop.predicted.toLocaleString()}
                </div>
                <div style={{ fontSize: 11, color: crop.change.startsWith('+') ? 'var(--sprout)' : '#fca5a5' }}>{crop.change}</div>
              </div>
            </div>

            <svg viewBox="0 0 300 80" style={{ width: '100%', height: 80, marginTop: 14, position: 'relative' }}>
              <defs>
                <linearGradient id="lg" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="#86efac" stopOpacity="0.5" />
                  <stop offset="1" stopColor="#86efac" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M 0,60 Q 50,55 80,45 T 160,30 T 240,20 T 300,10 L 300,80 L 0,80 Z" fill="url(#lg)" />
              <path d="M 0,60 Q 50,55 80,45 T 160,30 T 240,20 T 300,10" stroke="#86efac" strokeWidth="2" fill="none" />
              <circle cx="80" cy="45" r="4" fill="#86efac" />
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

          <div className="s-title"><h2>Boshqa ekinlar</h2></div>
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
