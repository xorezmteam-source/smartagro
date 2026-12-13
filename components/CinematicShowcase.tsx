'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import GyroCard3D from '@/components/GyroCard3D'
import FieldParticles3D from '@/components/FieldParticles3D'
import VoiceDemoBar from '@/components/VoiceDemoBar'
import { calculateYieldBoostPlan } from '@/lib/agro-features'

const HERO_VIDEOS = [
  {
    id: 'valley',
    label: '01 · Vodiy Dron',
    video: 'https://upload.wikimedia.org/wikipedia/commons/8/84/Beaverhead-River-Drone-Shot.webm',
    poster: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=1600&q=85',
    caption: 'Sun’iy yo‘ldosh va dron monitoringi · Sentinel-2 NDVI',
  },
  {
    id: 'rice',
    label: '02 · Sholi Dalasi',
    video: 'https://upload.wikimedia.org/wikipedia/commons/5/56/20200724-NRCS-LSC-0029-Rice_Harvesting.webm',
    poster: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=1400&q=85',
    caption: 'Xorazm sholichiligi va sho‘rlanish nazorati (EC)',
  },
  {
    id: 'wheat',
    label: '03 · Bug‘doy Mavsumi',
    video: 'https://upload.wikimedia.org/wikipedia/commons/a/af/ASMR_field_of_wheat_-_nature.webm',
    poster: 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=1400&q=85',
    caption: 'NPK va FAO-56 jadvali bilan +35% hosildorlik',
  },
]

const REGIONS_SHOWCASE = [
  {
    tag: 'XORAZM · SHOLI & QOVUN',
    title: 'Sho‘rlangan tuproq melioratsiyasi',
    desc: 'EC ko‘rsatkichiga qarab kuzgi sho‘r yuvish normasi va sholi kasalliklaridan himoya.',
    img: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=900&q=80',
    stat: '+32% Hosil',
  },
  {
    tag: 'TOSHKENT · ISSIQXONA',
    title: 'Pomidor Vision AI skaneri',
    desc: '800px WebP siqish bilan 1 soniyada fitoftora va zararkunandalarni aniqlash.',
    img: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=900&q=80',
    stat: '96% Aniqlik',
  },
  {
    tag: 'VODIY · BOG‘DORCHILIK',
    title: 'Dron Uber & Spray Window',
    desc: 'Shamol va haroratga qarab dori sepishning ideal soatlari hamda DJI Agras buyurtmasi.',
    img: 'https://images.unsplash.com/photo-1530836369250-ef72a3f5cda8?w=900&q=80',
    stat: '-40% Suv',
  },
]

export default function CinematicShowcase() {
  const [sceneIdx, setSceneIdx] = useState(0)
  const [gyroEnabled, setGyroEnabled] = useState(false)
  const [simCrop, setSimCrop] = useState('pomidor')
  const [simArea, setSimArea] = useState(3)
  const [simEc, setSimEc] = useState(3.5)
  const [liveTemp, setLiveTemp] = useState<number | null>(null)

  const currentScene = HERO_VIDEOS[sceneIdx]
  const yieldPlan = calculateYieldBoostPlan({
    crop: simCrop,
    areaHa: simArea,
    soilEc: simEc,
    irrigationType: 'flood',
    hasDiseaseRisk: true,
  })

  useEffect(() => {
    fetch('https://api.open-meteo.com/v1/forecast?latitude=41.55&longitude=60.63&current=temperature_2m&timezone=auto')
      .then((r) => r.json())
      .then((j) => {
        if (typeof j?.current?.temperature_2m === 'number') {
          setLiveTemp(Math.round(j.current.temperature_2m))
        }
      })
      .catch(() => {})
  }, [])

  const enableGyroscope = async () => {
    try {
      const devOrient = (window as any).DeviceOrientationEvent
      if (devOrient && typeof devOrient.requestPermission === 'function') {
        const perm = await devOrient.requestPermission()
        setGyroEnabled(perm === 'granted')
      } else {
        setGyroEnabled((g) => !g)
      }
    } catch {
      setGyroEnabled(true)
    }
  }

  return (
    <div className="bali-root">
      {/* Floating Visit-Bali Style Glass Header */}
      <header className="bali-nav">
        <div className="tb-brand">
          <div className="tb-mark">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M12 3C7.2 3 4 6.7 4 11.2c0 4.4 3.5 7.8 8 9.8 4.5-2 8-5.4 8-9.8C20 6.7 16.8 3 12 3z" fill="url(#baliLeaf)" />
              <path d="M12 19V9M12 13l-3.5-3M12 15l3.5-3" stroke="#ecfdf5" strokeWidth="1.7" strokeLinecap="round" />
              <defs>
                <linearGradient id="baliLeaf" x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#6ee7b7" />
                  <stop offset="1" stopColor="#059669" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <div>
            <div className="tb-name">Smart<span>Agro</span></div>
            <div className="tb-tagline">UZBEKISTAN · AI</div>
          </div>
        </div>

        <nav className="bali-nav-links">
          <a href="#vision-3d">Vision AI</a>
          <a href="#yield-sim">Hosildorlik</a>
          <a href="#regions">Hududlar</a>
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={enableGyroscope} style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', border: '1px solid rgba(110,231,183,0.3)' }}>
            🧭 {gyroEnabled ? '3D Faol' : 'Giraskop'}
          </button>
          <Link href="/login" className="btn btn-sm" style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', textDecoration: 'none' }}>
            Kirish
          </Link>
          <Link href="/signup" className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>
            Boshlash →
          </Link>
        </div>
      </header>

      {/* FULL-BLEED CINEMATIC VIDEO HERO (Visit Bali Inspired) */}
      <section className="bali-hero">
        <video
          key={currentScene.video}
          className="bali-hero-video"
          src={currentScene.video}
          poster={currentScene.poster}
          autoPlay
          muted
          loop
          playsInline
        />
        <div className="bali-hero-overlay" />
        <FieldParticles3D opacity={0.7} />

        <div className="bali-hero-inner">
          <div className="bali-hero-left">
            <div className="live-pill" style={{ marginBottom: 18 }}>
              <span className="live-dot" />
              EXPLORE SMARTAGRO · {liveTemp !== null ? `XORAZM ${liveTemp}°C` : 'JONLI SUN’IY INTELLEKT'}
            </div>

            <h1 className="bali-h1">
              O&apos;zbekiston Dalalari <br />
              <span>Yangi Avlod</span> AI Qo&apos;lida
            </h1>

            <p className="bali-lead">
              Barg rasmini yuklang — lokal <b>SmartAgro Vision</b> kasallikni aniqlaydi, aniq dori dozasini beradi, sun&apos;iy yo‘ldosh dalangizni skanerlaydi va hosildorlikni <b>+35%</b> gacha oshiradi.
            </p>

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 26 }}>
              <Link href="/signup" className="btn btn-primary btn-lg" style={{ textDecoration: 'none', padding: '15px 26px', fontSize: 15 }}>
                🚀 Bepul Boshlash
              </Link>
              <Link href="/login" className="btn btn-lg" style={{ background: 'rgba(255,255,255,0.12)', backdropFilter: 'blur(12px)', color: '#fff', border: '1px solid rgba(255,255,255,0.2)', textDecoration: 'none' }}>
                🔑 Tizimga kirish
              </Link>
            </div>

            {/* 3-Scene Cinematic Video Selector */}
            <div className="bali-scene-pills">
              {HERO_VIDEOS.map((v, i) => (
                <button
                  key={v.id}
                  type="button"
                  className={'bali-scene-pill' + (sceneIdx === i ? ' active' : '')}
                  onClick={() => setSceneIdx(i)}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <div style={{ fontSize: 11.5, color: 'rgba(248,250,252,0.68)', marginTop: 8, fontFamily: 'var(--mono)' }}>
              🎬 {currentScene.caption}
            </div>
          </div>

          {/* Right: 6DoF Gyroscope 3D Holographic Card */}
          <div className="bali-hero-right" id="vision-3d">
            <GyroCard3D intensity={16} enableAutoFloat={true} className="bali-holo-card">
              <div className="bali-holo-inner">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <span className="live-pill">👁️ VISION SCANNER · 6D</span>
                  <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: '#6ee7b7' }}>WebP · 68 KB</span>
                </div>

                <div className="scanning-stage" style={{ height: 175, marginBottom: 14, border: '1px solid rgba(110,231,183,0.3)' }}>
                  <img
                    src="https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=800&q=80"
                    alt="SmartAgro Vision AI Leaf Demo"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <div className="scan-beam" />
                  <div className="hud-corner hud-tl" />
                  <div className="hud-corner hud-tr" />
                  <div className="hud-corner hud-bl" />
                  <div className="hud-corner hud-br" />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <div>
                    <div style={{ fontSize: 11, color: '#94a3b8', fontFamily: 'var(--mono)' }}>ANIQLANGAN TASHXIS</div>
                    <div style={{ fontSize: 18, fontWeight: 700, color: '#fff', fontFamily: 'var(--serif)' }}>
                      Pomidor kech dog&apos;lanishi
                    </div>
                  </div>
                  <div style={{ background: 'rgba(16,185,129,0.2)', border: '1px solid #34d399', borderRadius: 12, padding: '6px 10px', textAlign: 'center' }}>
                    <div style={{ fontFamily: 'var(--mono)', fontSize: 15, fontWeight: 700, color: '#6ee7b7' }}>96%</div>
                  </div>
                </div>

                <div style={{ background: 'rgba(255,255,255,0.06)', borderRadius: 12, padding: '10px 12px', fontSize: 12.5, color: '#e2e8f0', lineHeight: 1.5 }}>
                  💊 <b>Ridomil Gold MZ 68 WG:</b> 2.5 g/L suv, 7–10 kun oraliq.<br />
                  📈 <b>Hosil himoyasi:</b> +28% hosil saqlab qolinadi.
                </div>
              </div>
            </GyroCard3D>
          </div>
        </div>
      </section>

      {/* VOICE DEMONSTRATION SECTION */}
      <section className="bali-container" style={{ marginTop: -36, position: 'relative', zIndex: 10 }}>
        <VoiceDemoBar />
      </section>

      {/* INTERACTIVE YIELD +35% SIMULATOR (Bento Story Block) */}
      <section id="yield-sim" className="bali-container" style={{ paddingTop: 56 }}>
        <div className="bali-section-head">
          <div className="s-eyebrow">INTELLIGENT YIELD ENGINE</div>
          <h2 className="bali-h2">Dalangiz uchun <span>hosildorlikni</span> hisoblang</h2>
        </div>

        <div className="bali-bento-2">
          <GyroCard3D intensity={10} className="bali-glass-light">
            <div style={{ padding: 26 }}>
              <div style={{ fontFamily: 'var(--serif)', fontSize: 20, fontWeight: 700, color: 'var(--soil)', marginBottom: 14 }}>
                🌾 Dala parametrlarini tanlang
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
                <div>
                  <label className="input-label">Ekin turi</label>
                  <select className="input" value={simCrop} onChange={(e) => setSimCrop(e.target.value)}>
                    <option value="pomidor">🍅 Pomidor</option>
                    <option value="paxta">☁️ Paxta</option>
                    <option value="sholi">🍚 Sholi (Xorazm)</option>
                    <option value="bug'doy">🌾 Bug&apos;doy</option>
                    <option value="qovun">🍈 Qovun</option>
                  </select>
                </div>
                <div>
                  <label className="input-label">Maydon (gektar)</label>
                  <input type="number" className="input" min="0.5" step="0.5" value={simArea} onChange={(e) => setSimArea(parseFloat(e.target.value) || 1)} />
                </div>
              </div>

              <label className="input-label">Tuproq sho&apos;rlanishi EC: {simEc.toFixed(1)} dS/m</label>
              <input type="range" min="0.5" max="10" step="0.1" value={simEc} onChange={(e) => setSimEc(parseFloat(e.target.value))} style={{ width: '100%', marginBottom: 16 }} />

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {yieldPlan.steps.slice(0, 2).map((st) => (
                  <div key={st.phase} style={{ background: '#f0fdf7', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 12, padding: 12 }}>
                    <div style={{ fontSize: 10.5, fontFamily: 'var(--mono)', fontWeight: 700, color: 'var(--leaf)' }}>{st.impactPct}</div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--soil)', marginTop: 2 }}>{st.title}</div>
                  </div>
                ))}
              </div>
            </div>
          </GyroCard3D>

          <GyroCard3D intensity={12} className="bali-yield-dark">
            <div style={{ padding: 28, color: '#fff', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div className="live-pill" style={{ marginBottom: 12 }}>AI PROGNOZ NATIJASI</div>
                <div style={{ fontFamily: 'var(--serif)', fontSize: 52, fontWeight: 700, lineHeight: 1, color: '#6ee7b7' }}>
                  +{yieldPlan.boostPct}%
                </div>
                <div style={{ fontSize: 15, color: 'rgba(248,250,252,0.85)', marginTop: 8 }}>
                  {yieldPlan.cropLabel}: {yieldPlan.baseYieldTonHa} → <b>{yieldPlan.potentialYieldTonHa} t/ga</b>
                </div>
              </div>

              <div style={{ marginTop: 20, paddingTop: 18, borderTop: '1px solid rgba(255,255,255,0.14)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 11, color: '#94a3b8', fontFamily: 'var(--mono)' }}>QO&apos;SHIMCHA DAROMAD</div>
                  <div style={{ fontFamily: 'var(--serif)', fontSize: 26, fontWeight: 700, color: '#fde68a' }}>
                    +{yieldPlan.extraProfitMlnUzs} mln so&apos;m
                  </div>
                </div>
                <Link href="/signup" className="btn btn-primary" style={{ textDecoration: 'none' }}>
                  To&apos;liq rejani ochish →
                </Link>
              </div>
            </div>
          </GyroCard3D>
        </div>
      </section>

      {/* VISIT BALI STYLE IMMERSIVE 3D GALLERY CARDS */}
      <section id="regions" className="bali-container" style={{ paddingTop: 64, paddingBottom: 72 }}>
        <div className="bali-section-head">
          <div className="s-eyebrow">O&apos;ZBEKISTON BO&apos;YLAB</div>
          <h2 className="bali-h2">Har bir hudud uchun <span>maxsus</span> agronomiya</h2>
        </div>

        <div className="bali-gallery-grid">
          {REGIONS_SHOWCASE.map((item) => (
            <GyroCard3D key={item.title} intensity={14} className="bali-photo-card">
              <div className="bali-photo-inner">
                <img src={item.img} alt={item.title} className="bali-photo-img" />
                <div className="bali-photo-grad" />
                <div className="bali-photo-content">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span className="live-pill">{item.tag}</span>
                    <span style={{ background: '#fff', color: '#064e3b', padding: '3px 9px', borderRadius: 8, fontSize: 11, fontWeight: 700 }}>
                      {item.stat}
                    </span>
                  </div>
                  <div style={{ fontFamily: 'var(--serif)', fontSize: 20, fontWeight: 700, color: '#fff', marginBottom: 4 }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: 13, color: 'rgba(248,250,252,0.8)', lineHeight: 1.5 }}>
                    {item.desc}
                  </div>
                </div>
              </div>
            </GyroCard3D>
          ))}
        </div>

        {/* Final Luxury CTA Footer */}
        <div className="bali-cta-footer">
          <div>
            <div className="live-pill" style={{ marginBottom: 10 }}>100% O&apos;ZIMIZNING AI + COPERNICUS + PAYME/CLICK</div>
            <h2 style={{ fontFamily: 'var(--serif)', fontSize: 28, fontWeight: 700, color: '#fff', marginBottom: 6 }}>
              Bugun hosildorligingizni oshirishni boshlang
            </h2>
            <p style={{ fontSize: 14, color: 'rgba(248,250,252,0.75)' }}>
              Email, SMS (Eskiz) yoki Telegram orqali 1 daqiqada hisob oching.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link href="/signup" className="btn btn-primary btn-lg" style={{ textDecoration: 'none' }}>
              🚀 Bepul Ro&apos;yxatdan O&apos;tish
            </Link>
            <Link href="/login" className="btn btn-lg" style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', textDecoration: 'none' }}>
              Tizimga kirish
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
