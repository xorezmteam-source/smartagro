'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import GyroCard3D from '@/components/GyroCard3D'
import FieldParticles3D from '@/components/FieldParticles3D'
import VoiceDemoBar from '@/components/VoiceDemoBar'
import { calculateYieldBoostPlan } from '@/lib/agro-features'
import { useLanguage, LanguageSwitcher, Lang } from '@/lib/i18n'
import FermerchiLogo from '@/components/FermerchiLogo'

const HERO_VIDEOS = [
  {
    id: 'valley',
    label: { uz: '01 · Vodiy Dron', ru: '01 · Дрон в долине', en: '01 · Valley Drone' },
    video: '/videos/valley.mp4',
    poster: '/crops/drone.jpg',
    caption: {
      uz: 'Sun’iy yo‘ldosh va dron kuzatuvi (kosmik tahlil)',
      ru: 'Спутниковый и дрон-мониторинг (Sentinel-2 NDVI)',
      en: 'Satellite & drone field monitoring (Sentinel-2 NDVI)',
    },
    info: {
      uz: 'Kosmosdan turib dalangizdagi o‘simliklarning yashilligi va sog‘lomligini bepul aniqlaydigan tizim (ilmiy nomi: Sentinel-2 NDVI). Qayerda suv yoki o‘g‘it yetishmayotganini xaritada ko‘rsatadi.',
      ru: 'Sentinel-2 NDVI — бесплатный спутниковый индекс зелёности растений, показывающий участки стресса или нехватки влаги прямо на карте.',
      en: 'Sentinel-2 NDVI measures live crop greenness and plant stress directly from space for free.',
    },
  },
  {
    id: 'rice',
    label: { uz: '02 · Sholi Dalasi', ru: '02 · Рисовое поле', en: '02 · Rice Paddy' },
    video: '/videos/rice.mp4',
    poster: '/crops/sholi.jpg',
    caption: {
      uz: 'Xorazm sholichiligi va sho‘rlanish nazorati',
      ru: 'Рисоводство Хорезма и контроль засоления',
      en: 'Khorezm rice cultivation & salinity control',
    },
    info: {
      uz: 'Sho‘rlangan yerlarda sholi suv qatlamini 5–8 sm ushlash va kuzgi sho‘r yuvish suv normasini avtomatik hisoblash moduli.',
      ru: 'Модуль расчёта промывки засолённых почв и контроля уровня воды (5–8 см) для риса.',
      en: 'Automated winter soil leaching and water-depth control for saline rice paddies.',
    },
  },
  {
    id: 'wheat',
    label: { uz: '03 · Bug‘doy Mavsumi', ru: '03 · Сезон пшеницы', en: '03 · Wheat Season' },
    video: '/videos/wheat.mp4',
    poster: '/crops/bugdoy.jpg',
    caption: {
      uz: 'O‘g‘it va sug‘orish jadvali bilan +35% ko‘proq hosil',
      ru: 'График удобрений NPK и орошения: до +35% урожая',
      en: 'NPK & FAO-56 irrigation schedule for up to +35% yield',
    },
    info: {
      uz: 'Gektariga qancha karbamid, ammofos, kaliy va kunlik necha kub metr suv berish kerakligini ob-havoga qarab hisoblab beradi.',
      ru: 'Точный расчёт норм карбамида, аммофоса, калия и кубометров полива по погоде (FAO-56).',
      en: 'Weather-driven fertilizer and daily m³ irrigation calculations using FAO-56 evapotranspiration.',
    },
  },
]

const REGIONS_SHOWCASE: {
  id: string
  tag: Record<Lang, string>
  title: Record<Lang, string>
  desc: Record<Lang, string>
  img: string
  stat: Record<Lang, string>
  tip?: Record<Lang, string>
}[] = [
  {
    id: 'salinity',
    tag: { uz: 'XORAZM · SHOLI VA QOVUN', ru: 'ХОРЕЗМ · РИС И ДЫНЯ', en: 'KHOREZM · RICE & MELON' },
    title: { uz: 'Sho‘rlangan tuproqni yuvish', ru: 'Промывка засолённых почв', en: 'Saline Soil Reclamation' },
    desc: {
      uz: 'Tuproq sho‘rligi darajasiga qarab kuzgi sho‘r yuvish normasi va sholi kasalliklaridan himoya.',
      ru: 'Расчёт осенней промывки по уровню засоления и защита риса от болезней.',
      en: 'Autumn salt-leaching volumes and rice blast protection tailored to soil salinity.',
    },
    img: '/crops/sholi.jpg',
    stat: { uz: '+32% Hosil', ru: '+32% Урожай', en: '+32% Yield' },
    tip: {
      uz: 'Tuproqdagi tuz darajasi (dS/m) yuqori bo‘lsa, ekishdan oldin dalani sho‘r yuvish kerak bo‘ladi. Pastdagi kalkulyatorda uni ko‘z bilan ham tanlash mumkin!',
      ru: 'При высоком уровне солей (EC > 4 дСм/м) обязательна промывка поля перед посевом.',
      en: 'High soil EC requires pre-planting leaching to protect seedling germination.',
    },
  },
  {
    id: 'tomato',
    tag: { uz: 'TOSHKENT · ISSIQXONA', ru: 'ТАШКЕНТ · ТЕПЛИЦА', en: 'TASHKENT · GREENHOUSE' },
    title: { uz: 'Pomidor Tasvir Skaneri', ru: 'Сканнер болезней томата', en: 'Tomato Vision Scanner' },
    desc: {
      uz: '1 soniyada fitoftora va zararkunandalarni aniqlash.',
      ru: 'Распознавание фитофтороза и вредителей за 1 секунду.',
      en: 'Detect late blight and greenhouse pests in 1 second from a photo.',
    },
    img: '/crops/pomidor.jpg',
    stat: { uz: '96% Aniqlik', ru: '96% Точность', en: '96% Accuracy' },
  },
  {
    id: 'drone',
    tag: { uz: 'VODIY · BOG‘DORCHILIK', ru: 'ДОЛИНА · САДОВОДСТВО', en: 'VALLEY · ORCHARDS' },
    title: { uz: 'Dron Xizmati va Purkash Vaqti', ru: 'Услуги дрона и время обработки', en: 'Drone Service & Spray Window' },
    desc: {
      uz: 'Shamol va haroratga qarab dori sepishning eng qulay soatlari hamda maxsus agro-dron buyurtmasi.',
      ru: 'Лучшие часы опрыскивания по ветру и температуре, а также заказ агродрона.',
      en: 'Optimal spraying hours by wind/temp plus on-demand agricultural drone booking.',
    },
    img: '/crops/drone.jpg',
    stat: { uz: '-40% Suv', ru: '-40% Воды', en: '-40% Water' },
    tip: {
      uz: 'Maxsus purkagich agro-dron (masalan, DJI Agras) — katta dalaga odam va traktorsiz havodan tez, tekis va 40% kam dori bilan ishlov beradigan aqlli uchuvchi qurilma.',
      ru: 'Агродрон (например, DJI Agras) — беспилотник для точного распыления, экономящий до 40% воды и препаратов.',
      en: 'Agri-drones (like DJI Agras) spray fields evenly from the air while cutting water and chemical waste.',
    },
  },
]

const HERO_VISION_SAMPLES = [
  {
    id: 'pomidor',
    icon: '🍅',
    label: { uz: 'Pomidor', ru: 'Томат', en: 'Tomato' },
    img: '/crops/pomidor.jpg',
    disease: { uz: "Pomidor kech dog'lanishi", ru: 'Фитофтороз томата', en: 'Tomato Late Blight' },
    rx: {
      uz: 'Ridomil Gold MZ 68 WG: 2.5 g/L suv, 7–10 kun oraliq.',
      ru: 'Ридомил Голд МЦ: 2.5 г/л воды, каждые 7–10 дней.',
      en: 'Ridomil Gold MZ 68 WG: 2.5 g/L water, 7–10 day interval.',
    },
    yield: {
      uz: 'Hosil himoyasi: +28% hosil saqlab qolinadi.',
      ru: 'Защита урожая: сохраняет +28% урожая.',
      en: 'Yield protection: saves +28% harvest.',
    },
    conf: '96%',
  },
  {
    id: 'paxta',
    icon: '☁️',
    label: { uz: 'Paxta', ru: 'Хлопок', en: 'Cotton' },
    img: '/crops/paxta.jpg',
    disease: { uz: "Paxta ko'sak qurti va shira", ru: 'Хлопковая совка и тля', en: 'Cotton Bollworm & Aphids' },
    rx: {
      uz: 'Vertimek 1.8% (10 ml/10L) + trixogramma biohimoyasi.',
      ru: 'Вертимек 1.8% (10 мл/10л) + биозащита трихограммой.',
      en: 'Vertimek 1.8% (10 ml/10L) + Trichogramma biocontrol.',
    },
    yield: {
      uz: 'Hosil himoyasi: +32% g‘o‘za hosili saqlanadi.',
      ru: 'Защита урожая: сохраняет +32% хлопка.',
      en: 'Yield protection: saves +32% cotton yield.',
    },
    conf: '94%',
  },
  {
    id: 'sholi',
    icon: '🍚',
    label: { uz: 'Sholi', ru: 'Рис', en: 'Rice' },
    img: '/crops/sholi.jpg',
    disease: { uz: 'Sholi pirikulariozi (Xorazm)', ru: 'Пирикуляриоз риса (Хорезм)', en: 'Rice Blast Disease' },
    rx: {
      uz: 'Amistar Extra 0.7 L/ga + suv qatlamini 5–8 sm saqlash.',
      ru: 'Амистар Экстра 0.7 л/га + уровень воды 5–8 см.',
      en: 'Amistar Extra 0.7 L/ha + maintain 5–8 cm paddy water.',
    },
    yield: {
      uz: 'Hosil himoyasi: +35% gektariga ko‘proq sholi.',
      ru: 'Защита урожая: +35% к сбору риса с га.',
      en: 'Yield protection: +35% higher rice output.',
    },
    conf: '95%',
  },
  {
    id: 'bugdoy',
    icon: '🌾',
    label: { uz: "Bug'doy", ru: 'Пшеница', en: 'Wheat' },
    img: '/crops/bugdoy.jpg',
    disease: { uz: "Bug'doy sariq zang kasalligi", ru: 'Жёлтая ржавчина пшеницы', en: 'Wheat Yellow Stripe Rust' },
    rx: {
      uz: 'Tilt 250 EC (0.5 L/ga) + karbamid bilan barg oziqlantirish.',
      ru: 'Тилт 250 EC (0.5 л/га) + листовая подкормка карбамидом.',
      en: 'Tilt 250 EC (0.5 L/ha) + foliar urea nutrition.',
    },
    yield: {
      uz: 'Hosil himoyasi: +30% don vazni saqlanadi.',
      ru: 'Защита урожая: сохраняет +30% веса зерна.',
      en: 'Yield protection: preserves +30% grain weight.',
    },
    conf: '97%',
  },
  {
    id: 'qovun',
    icon: '🍈',
    label: { uz: 'Qovun', ru: 'Дыня', en: 'Melon' },
    img: '/crops/qovun.jpg',
    disease: { uz: 'Poliz un-shudring kasalligi', ru: 'Мучнистая роса бахчевых', en: 'Melon Powdery Mildew' },
    rx: {
      uz: 'Tiovit Jet (30 g/10L suv) — faqat tonggi salqinda purkang.',
      ru: 'Тиовит Джет (30 г/10л воды) — опрыскивание утром.',
      en: 'Tiovit Jet (30 g/10L water) — spray during cool morning hours.',
    },
    yield: {
      uz: 'Hosil himoyasi: +26% qandlilik va eksport sifati.',
      ru: 'Защита урожая: +26% сахаристости и товарности.',
      en: 'Yield protection: +26% brix sugar & export grade.',
    },
    conf: '93%',
  },
]

function InfoTipButton({ onClick, active }: { onClick: () => void; active: boolean }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      title="Batafsil ma'lumot"
      style={{
        width: 19,
        height: 19,
        borderRadius: '50%',
        border: '1px solid rgba(110,231,183,0.55)',
        background: active ? '#10b981' : 'rgba(16,185,129,0.2)',
        color: '#fff',
        fontSize: 11,
        fontWeight: 800,
        lineHeight: '17px',
        textAlign: 'center',
        cursor: 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      !
    </button>
  )
}

async function compressImageForDemo(file: File): Promise<{ dataUrl: string; mediaType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const maxSide = 800
        let w = img.width
        let h = img.height
        if (w > maxSide || h > maxSide) {
          if (w > h) {
            h = Math.round((h * maxSide) / w)
            w = maxSide
          } else {
            w = Math.round((w * maxSide) / h)
            h = maxSide
          }
        }
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve({ dataUrl: String(reader.result || ''), mediaType: file.type || 'image/jpeg' })
          return
        }
        ctx.drawImage(img, 0, 0, w, h)
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8)
        resolve({ dataUrl, mediaType: 'image/jpeg' })
      }
      img.onerror = () => reject(new Error("Rasmni o'qib bo'lmadi"))
      img.src = String(reader.result || '')
    }
    reader.onerror = () => reject(new Error("Faylni o'qib bo'lmadi"))
    reader.readAsDataURL(file)
  })
}

export default function CinematicShowcase() {
  const { lang, t } = useLanguage()
  const [sceneIdx, setSceneIdx] = useState(0)
  const [visionCropIdx, setVisionCropIdx] = useState(0)
  const [gyroEnabled, setGyroEnabled] = useState(false)
  const [simCrop, setSimCrop] = useState('pomidor')
  const [simArea, setSimArea] = useState(3)
  const [simEc, setSimEc] = useState(3.5)
  const [liveTemp, setLiveTemp] = useState<number | null>(null)
  const [openTip, setOpenTip] = useState<string | null>(null)
  const [showSaltHelp, setShowSaltHelp] = useState(false)
  const [videoReady, setVideoReady] = useState(false)
  const [demoPreviewUrl, setDemoPreviewUrl] = useState<string | null>(null)
  const [demoLoading, setDemoLoading] = useState(false)
  const [demoError, setDemoError] = useState<string | null>(null)
  const [demoResult, setDemoResult] = useState<any | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const demoInputRef = useRef<HTMLInputElement>(null)

  const currentScene = HERO_VIDEOS[sceneIdx]
  const activeSample = HERO_VISION_SAMPLES[visionCropIdx]

  useEffect(() => {
    setVideoReady(false)
    const v = videoRef.current
    if (v) {
      v.load()
      v.play().catch(() => {})
    }
  }, [sceneIdx])

  useEffect(() => {
    if (demoPreviewUrl || demoLoading) return
    const id = setInterval(() => {
      setVisionCropIdx((prev) => (prev + 1) % HERO_VISION_SAMPLES.length)
    }, 4500)
    return () => clearInterval(id)
  }, [demoPreviewUrl, demoLoading])

  const handleDemoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    setDemoError(null)
    setDemoLoading(true)
    try {
      const { dataUrl, mediaType } = await compressImageForDemo(file)
      setDemoPreviewUrl(dataUrl)
      setDemoResult(null)
      const res = await fetch('/api/demo-diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          imageMediaType: mediaType,
          cropHint: activeSample.label.uz,
          region: 'Xorazm',
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        setDemoError(json?.error || "Tahlilda xatolik yuz berdi.")
      } else {
        setDemoResult(json)
      }
    } catch (err: any) {
      setDemoError(err?.message || "Rasmni yuklab bo'lmadi.")
    } finally {
      setDemoLoading(false)
    }
  }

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
        const res = await devOrient.requestPermission()
        setGyroEnabled(res === 'granted')
      } else {
        setGyroEnabled((prev) => !prev)
      }
    } catch {
      setGyroEnabled((prev) => !prev)
    }
  }

  return (
    <div className="bali-root">
      {/* Floating Glass Header */}
      <header className="bali-nav">
        <div className="tb-brand">
          <div className="tb-mark">
            <FermerchiLogo size={24} />
          </div>
          <div>
            <div className="tb-name">Fermer<span>chi</span></div>
            <div className="tb-tagline">{t.nav.tagline}</div>
          </div>
        </div>

        <nav className="bali-nav-links">
          <a href="#vision-3d">{t.showcase.navVision}</a>
          <a href="#yield-sim">{t.showcase.navYield}</a>
          <a href="#regions">{t.showcase.navRegions}</a>
          <Link href="/pitch" style={{ color: '#86efac', fontWeight: 700 }}>
            {lang === 'ru' ? 'План 2026' : lang === 'en' ? 'Roadmap 2026' : 'Loyiha 2026'}
          </Link>
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <LanguageSwitcher dark />
          <button type="button" className="btn btn-sm" onClick={enableGyroscope} style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', border: '1px solid rgba(110,231,183,0.3)' }}>
            🧭 {gyroEnabled ? t.showcase.gyroActive : t.showcase.gyroBtn}
          </button>
          <Link href="/login" className="btn btn-sm" style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', textDecoration: 'none' }}>
            {t.showcase.signIn}
          </Link>
          <Link href="/signup" className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>
            {t.showcase.startFree} →
          </Link>
        </div>
      </header>

      {/* FULL-BLEED CINEMATIC VIDEO HERO */}
      <section className="bali-hero">
        <img
          src={currentScene.poster}
          alt={currentScene.caption[lang]}
          className="bali-hero-backdrop"
        />
        <video
          ref={videoRef}
          key={currentScene.video}
          className="bali-hero-video"
          src={currentScene.video}
          poster={currentScene.poster}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          style={{ opacity: videoReady ? 1 : 0 }}
          onCanPlay={() => {
            setVideoReady(true)
            videoRef.current?.play().catch(() => {})
          }}
        />
        <div className="bali-hero-overlay" />
        <FieldParticles3D opacity={0.7} />

        <div className="bali-hero-inner">
          <div className="bali-hero-left">
            <div className="live-pill" style={{ marginBottom: 18 }}>
              <span className="live-dot" />
              {t.showcase.badge} · {liveTemp !== null ? `XORAZM ${liveTemp}°C` : 'JONLI AI'}
            </div>

            <h1 className="bali-h1">
              {t.showcase.heroTitle1} <br />
              <span>{t.showcase.heroTitleAccent}</span>
            </h1>

            <p className="bali-lead">
              {t.showcase.heroLead}
            </p>

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 26 }}>
              <Link href="/signup" className="btn btn-primary btn-lg" style={{ textDecoration: 'none', padding: '15px 26px', fontSize: 15 }}>
                🚀 {t.showcase.startFree}
              </Link>
              <Link href="/pitch" className="btn btn-lg" style={{ background: 'rgba(134,239,172,0.16)', backdropFilter: 'blur(12px)', color: '#86efac', border: '1px solid rgba(134,239,172,0.35)', textDecoration: 'none' }}>
                📊 {lang === 'ru' ? 'Стратегия 2026' : lang === 'en' ? '2026 Strategy' : 'Loyiha va Reja 2026'}
              </Link>
              <Link href="/login" className="btn btn-lg" style={{ background: 'rgba(255,255,255,0.12)', backdropFilter: 'blur(12px)', color: '#fff', border: '1px solid rgba(255,255,255,0.2)', textDecoration: 'none' }}>
                🔑 {t.showcase.signIn}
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
                  {v.label[lang]}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'rgba(248,250,252,0.82)', marginTop: 8 }}>
              <span>🎬 {currentScene.caption[lang]}</span>
              <InfoTipButton
                active={openTip === `video-${currentScene.id}`}
                onClick={() => setOpenTip(openTip === `video-${currentScene.id}` ? null : `video-${currentScene.id}`)}
              />
            </div>
            {openTip === `video-${currentScene.id}` && (
              <div style={{ marginTop: 8, background: 'rgba(5,46,22,0.9)', border: '1px solid rgba(110,231,183,0.45)', borderRadius: 12, padding: '10px 12px', fontSize: 12.5, color: '#ecfdf5', lineHeight: 1.5, maxWidth: 460 }}>
                💡 {currentScene.info[lang]}
              </div>
            )}
          </div>

          {/* Right: 6DoF Gyroscope 3D Holographic Card */}
          <div className="bali-hero-right" id="vision-3d">
            <GyroCard3D intensity={16} enableAutoFloat={true} className="bali-holo-card">
              <div className="bali-holo-inner">
                <input
                  ref={demoInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={handleDemoUpload}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span className="live-pill">👁️ {t.showcase.scanHeader}</span>
                  {demoResult ? (
                    <button
                      type="button"
                      onClick={() => {
                        setDemoPreviewUrl(null)
                        setDemoResult(null)
                        setDemoError(null)
                      }}
                      style={{
                        background: 'rgba(255,255,255,0.1)',
                        border: '1px solid rgba(110,231,183,0.3)',
                        color: '#6ee7b7',
                        borderRadius: 999,
                        padding: '3px 9px',
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      🔄 {lang === 'ru' ? 'Примеры' : lang === 'en' ? 'Samples' : 'Namuna'}
                    </button>
                  ) : (
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: '#6ee7b7' }}>🤖 Fermerchi AI</span>
                  )}
                </div>

                {/* Multi-crop quick switcher */}
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 10 }}>
                  {HERO_VISION_SAMPLES.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setVisionCropIdx(idx)
                        setDemoPreviewUrl(null)
                        setDemoResult(null)
                        setDemoError(null)
                      }}
                      style={{
                        padding: '4px 9px',
                        borderRadius: 999,
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: 'pointer',
                        border: idx === visionCropIdx && !demoPreviewUrl ? '1px solid #34d399' : '1px solid rgba(255,255,255,0.14)',
                        background: idx === visionCropIdx && !demoPreviewUrl ? 'rgba(16,185,129,0.28)' : 'rgba(255,255,255,0.06)',
                        color: idx === visionCropIdx && !demoPreviewUrl ? '#ecfdf5' : 'rgba(248,250,252,0.72)',
                      }}
                    >
                      {item.icon} {item.label[lang]}
                    </button>
                  ))}
                </div>

                <div className="scanning-stage" style={{ height: 164, marginBottom: 12, border: '1px solid rgba(110,231,183,0.3)', position: 'relative' }}>
                  <img
                    src={demoPreviewUrl || activeSample.img}
                    alt={`Fermerchi Tasvir AI — ${activeSample.label[lang]}`}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <div className="scan-beam" />
                  <div className="hud-corner hud-tl" />
                  <div className="hud-corner hud-tr" />
                  <div className="hud-corner hud-bl" />
                  <div className="hud-corner hud-br" />
                  {demoLoading && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'rgba(4,15,10,0.68)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#6ee7b7',
                        fontWeight: 700,
                        fontSize: 13,
                      }}
                    >
                      ⏳ {lang === 'ru' ? 'Анализ AI...' : lang === 'en' ? 'Analyzing leaf...' : 'AI rasmni tekshirmoqda...'}
                    </div>
                  )}
                </div>

                {demoError && (
                  <div style={{ background: 'rgba(239,68,68,0.16)', border: '1px solid rgba(248,113,113,0.45)', borderRadius: 10, padding: '8px 10px', fontSize: 12, color: '#fecaca', marginBottom: 10 }}>
                    ⚠️ {demoError}
                  </div>
                )}

                {demoResult ? (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <div>
                        <div style={{ fontSize: 11, color: '#94a3b8', fontFamily: 'var(--mono)' }}>
                          {demoResult.is_plant === false ? 'DIQQAT' : t.showcase.detectedLabel}
                        </div>
                        <div style={{ fontSize: 17, fontWeight: 700, color: '#fff', fontFamily: 'var(--serif)' }}>
                          {demoResult.is_plant === false
                            ? "O'simlik aniqlanmadi"
                            : demoResult.is_healthy
                              ? `✅ Sog'lom (${demoResult.plant_type || activeSample.label[lang]})`
                              : demoResult.disease_name || activeSample.disease[lang]}
                        </div>
                      </div>
                      {typeof demoResult.confidence === 'number' && (
                        <div style={{ background: 'rgba(16,185,129,0.2)', border: '1px solid #34d399', borderRadius: 12, padding: '6px 10px', textAlign: 'center' }}>
                          <div style={{ fontFamily: 'var(--mono)', fontSize: 15, fontWeight: 700, color: '#6ee7b7' }}>
                            {Math.round(demoResult.confidence * 100)}%
                          </div>
                        </div>
                      )}
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.06)', borderRadius: 12, padding: '9px 12px', fontSize: 12, color: '#e2e8f0', lineHeight: 1.48, marginBottom: 10 }}>
                      {demoResult.treatment?.[0] ? (
                        <>
                          💊 <b>{demoResult.treatment[0].name}:</b> {demoResult.treatment[0].method}
                        </>
                      ) : (
                        demoResult.description
                      )}
                      {demoResult.context_used?.weather && (
                        <div style={{ marginTop: 5, fontSize: 11, color: '#86efac' }}>
                          🌤️ {demoResult.context_used.region}: {demoResult.context_used.weather}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <div>
                        <div style={{ fontSize: 11, color: '#94a3b8', fontFamily: 'var(--mono)' }}>{t.showcase.detectedLabel}</div>
                        <div style={{ fontSize: 18, fontWeight: 700, color: '#fff', fontFamily: 'var(--serif)' }}>
                          {activeSample.disease[lang]}
                        </div>
                      </div>
                      <div style={{ background: 'rgba(16,185,129,0.2)', border: '1px solid #34d399', borderRadius: 12, padding: '6px 10px', textAlign: 'center' }}>
                        <div style={{ fontFamily: 'var(--mono)', fontSize: 15, fontWeight: 700, color: '#6ee7b7' }}>{activeSample.conf}</div>
                      </div>
                    </div>

                    <div style={{ background: 'rgba(255,255,255,0.06)', borderRadius: 12, padding: '10px 12px', fontSize: 12.5, color: '#e2e8f0', lineHeight: 1.5, marginBottom: 10 }}>
                      💊 <b>{activeSample.rx[lang]}</b><br />
                      📈 {activeSample.yield[lang]}
                    </div>
                  </>
                )}

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    disabled={demoLoading}
                    onClick={() => demoInputRef.current?.click()}
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1, justifyContent: 'center', fontWeight: 700 }}
                  >
                    📸 {lang === 'ru' ? 'Проверить своё фото' : lang === 'en' ? 'Try Your Leaf Photo' : 'O‘z rasmingizni sinash (Bepul)'}
                  </button>
                  {demoResult && (
                    <Link href="/signup" className="btn btn-sm" style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', textDecoration: 'none' }}>
                      Saqlash →
                    </Link>
                  )}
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

      {/* INTERACTIVE YIELD +35% SIMULATOR (Oddiy foydalanuvchilar uchun sho'r yordamchisi bilan!) */}
      <section id="yield-sim" className="bali-container" style={{ paddingTop: 56 }}>
        <div className="bali-section-head">
          <div className="s-eyebrow">{t.showcase.yieldEyebrow}</div>
          <h2 className="bali-h2">{t.showcase.yieldTitle1} <span>{t.showcase.yieldTitleSpan}</span> {t.showcase.yieldTitle2}</h2>
        </div>

        <div className="bali-bento-2">
          <GyroCard3D intensity={10} className="bali-glass-light">
            <div style={{ padding: 26 }}>
              <div style={{ fontFamily: 'var(--serif)', fontSize: 20, fontWeight: 700, color: 'var(--soil)', marginBottom: 14 }}>
                🌾 {t.showcase.selectParams}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
                <div>
                  <label className="input-label">{t.showcase.cropLabel}</label>
                  <select className="input" value={simCrop} onChange={(e) => setSimCrop(e.target.value)}>
                    <option value="pomidor">🍅 Pomidor</option>
                    <option value="paxta">☁️ Paxta</option>
                    <option value="sholi">🍚 Sholi (Xorazm)</option>
                    <option value="bug'doy">🌾 Bug&apos;doy</option>
                    <option value="qovun">🍈 Qovun</option>
                  </select>
                </div>
                <div>
                  <label className="input-label">{t.showcase.areaLabel}</label>
                  <input type="number" className="input" min="0.5" step="0.5" value={simArea} onChange={(e) => setSimArea(parseFloat(e.target.value) || 1)} />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <label className="input-label" style={{ margin: 0 }}>
                  🧂 {t.showcase.salinityLabel}: <b>{simEc.toFixed(1)} dS/m</b>
                </label>
                <button
                  type="button"
                  onClick={() => setShowSaltHelp(!showSaltHelp)}
                  style={{
                    border: '1px solid rgba(5,150,105,0.35)',
                    background: showSaltHelp ? '#059669' : '#ecfdf5',
                    color: showSaltHelp ? '#fff' : '#065f46',
                    borderRadius: 999,
                    padding: '3px 9px',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  ! {lang === 'ru' ? 'Как определить?' : lang === 'en' ? 'How to check?' : 'Sho‘rni qanday bilaman?'}
                </button>
              </div>

              {showSaltHelp && (
                <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 12, padding: 12, fontSize: 12, color: '#064e3b', lineHeight: 1.55, marginBottom: 10 }}>
                  <b>🧂 Oddiy odam sho‘rlikni bilishning 3 ta oson yo‘li:</b><br />
                  1. <b>Ko‘z bilan (bepul):</b> Sug‘orishdan keyin yer betida oq tuz dog‘i yo‘q bo‘lsa → <b>1.5</b>, yengil oqish hoshiya ko‘rinsa → <b>3.5</b>, qalin oq qatlam bo‘lsa → <b>6.0</b> tugmasini bosing.<br />
                  2. <b>Formula (1:5 uy usuli):</b> 1 stakan quruq tuproq + 5 stakan toza suv aralashtirib 30 daqiqa tindiring. Agar oddiy suv o‘lchagich (EC/TDS metr) bilan o‘lchasangiz: <b>Asl sho‘rlik ≈ Chiqqan son × 5</b>.<br />
                  3. <b>Rasmga olib:</b> Dala tuprog‘i yoki bargni suratga olib <Link href="/diagnose" style={{ color: '#059669', fontWeight: 700 }}>Tasvir AI</Link> ga yuklang — AI oq tuz qatlamini o‘zi tahlil qilib maslahat beradi!
                </div>
              )}

              {/* 1-bosishda ko'z bilan tanlash tugmalari */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, marginBottom: 8 }}>
                {[
                  { ec: 1.5, uz: '🟢 Oq dog‘ yo‘q', ru: '🟢 Без соли', en: '🟢 Low (1.5)' },
                  { ec: 3.5, uz: '🟡 Yengil oqish', ru: '🟡 Средняя', en: '🟡 Medium (3.5)' },
                  { ec: 6.0, uz: '🔴 Qalin oq tuz', ru: '🔴 Сильная', en: '🔴 High (6.0)' },
                ].map((preset) => (
                  <button
                    key={preset.ec}
                    type="button"
                    onClick={() => setSimEc(preset.ec)}
                    style={{
                      padding: '6px 4px',
                      borderRadius: 9,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: Math.abs(simEc - preset.ec) < 0.6 ? '1.5px solid #059669' : '1px solid #cbd5e1',
                      background: Math.abs(simEc - preset.ec) < 0.6 ? '#d1fae5' : '#fff',
                      color: '#1e293b',
                    }}
                  >
                    {preset[lang]}
                  </button>
                ))}
              </div>

              <input type="range" min="0.5" max="10" step="0.1" value={simEc} onChange={(e) => setSimEc(parseFloat(e.target.value))} style={{ width: '100%', marginBottom: 14 }} />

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
                <div className="live-pill" style={{ marginBottom: 12 }}>{t.showcase.aiForecast}</div>
                <div style={{ fontFamily: 'var(--serif)', fontSize: 52, fontWeight: 700, lineHeight: 1, color: '#6ee7b7' }}>
                  +{yieldPlan.boostPct}%
                </div>
                <div style={{ fontSize: 15, color: 'rgba(248,250,252,0.85)', marginTop: 8 }}>
                  {yieldPlan.cropLabel}: {yieldPlan.baseYieldTonHa} → <b>{yieldPlan.potentialYieldTonHa} t/ga</b>
                </div>
              </div>

              <div style={{ marginTop: 20, paddingTop: 18, borderTop: '1px solid rgba(255,255,255,0.14)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 11, color: '#94a3b8', fontFamily: 'var(--mono)' }}>{t.showcase.extraIncome}</div>
                  <div style={{ fontFamily: 'var(--serif)', fontSize: 26, fontWeight: 700, color: '#fde68a' }}>
                    +{yieldPlan.extraProfitMlnUzs} mln
                  </div>
                </div>
                <Link href="/signup" className="btn btn-primary" style={{ textDecoration: 'none' }}>
                  {t.showcase.openFullPlan}
                </Link>
              </div>
            </div>
          </GyroCard3D>
        </div>
      </section>

      {/* IMMERSIVE 3D GALLERY CARDS (Toza lokal rasmlar + o'zbekcha + ! info) */}
      <section id="regions" className="bali-container" style={{ paddingTop: 64, paddingBottom: 72 }}>
        <div className="bali-section-head">
          <div className="s-eyebrow">{t.showcase.regionsEyebrow}</div>
          <h2 className="bali-h2">{t.showcase.regionsTitle1} <span>{t.showcase.regionsTitleSpan}</span> {t.showcase.regionsTitle2}</h2>
        </div>

        <div className="bali-gallery-grid">
          {REGIONS_SHOWCASE.map((item) => (
            <GyroCard3D key={item.id} intensity={14} className="bali-photo-card">
              <div className="bali-photo-inner">
                <img src={item.img} alt={item.title[lang]} className="bali-photo-img" />
                <div className="bali-photo-grad" />
                <div className="bali-photo-content">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span className="live-pill">{item.tag[lang]}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ background: '#fff', color: '#064e3b', padding: '3px 9px', borderRadius: 8, fontSize: 11, fontWeight: 700 }}>
                        {item.stat[lang]}
                      </span>
                      {item.tip && (
                        <InfoTipButton
                          active={openTip === `reg-${item.id}`}
                          onClick={() => setOpenTip(openTip === `reg-${item.id}` ? null : `reg-${item.id}`)}
                        />
                      )}
                    </div>
                  </div>
                  <div style={{ fontFamily: 'var(--serif)', fontSize: 20, fontWeight: 700, color: '#fff', marginBottom: 4 }}>
                    {item.title[lang]}
                  </div>
                  <div style={{ fontSize: 13, color: 'rgba(248,250,252,0.88)', lineHeight: 1.5 }}>
                    {openTip === `reg-${item.id}` && item.tip ? `💡 ${item.tip[lang]}` : item.desc[lang]}
                  </div>
                </div>
              </div>
            </GyroCard3D>
          ))}
        </div>

        {/* Final Luxury CTA Footer */}
        <div className="bali-cta-footer">
          <div>
            <div className="live-pill" style={{ marginBottom: 10 }}>{t.showcase.footerBadge}</div>
            <h2 style={{ fontFamily: 'var(--serif)', fontSize: 28, fontWeight: 700, color: '#fff', marginBottom: 6 }}>
              {t.showcase.footerTitle}
            </h2>
            <p style={{ fontSize: 14, color: 'rgba(248,250,252,0.75)' }}>
              {t.showcase.footerSub}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <Link href="/signup" className="btn btn-primary btn-lg" style={{ textDecoration: 'none' }}>
              🚀 {t.showcase.footerBtn}
            </Link>
            <Link href="/login" className="btn btn-lg" style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', textDecoration: 'none' }}>
              {t.showcase.signIn}
            </Link>
            <Link href="/privacy" style={{ fontSize: 12, color: 'rgba(248,250,252,0.7)', textDecoration: 'underline' }}>
              Maxfiylik
            </Link>
            <Link href="/terms" style={{ fontSize: 12, color: 'rgba(248,250,252,0.7)', textDecoration: 'underline' }}>
              Shartlar
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
