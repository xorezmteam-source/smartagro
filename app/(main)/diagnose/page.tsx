'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { DISEASES_BY_CROP } from '@/lib/diseases-db'
import { compressImageToWebP } from '@/lib/image-compress'
import { classifyWheatSeedKernel, evaluateAbaDroughtStress } from '@/lib/agro-features'
import { showToast } from '@/components/Toast'
import { useLanguage } from '@/lib/i18n'

interface DiagnosisResult {
  diagnosis_id?: string | null
  is_plant?: boolean
  is_uncertain?: boolean
  plant_type?: string
  is_healthy?: boolean
  disease_name?: string
  disease_sci?: string
  severity?: 'low' | 'moderate' | 'high'
  confidence?: number
  description?: string
  treatment?: { name: string; method: string }[]
  prevention?: string[]
  yield_impact?: string
  yield_boost?: string[]
  fallback_mode?: boolean
  outbreak_alert?: { region: string; count: number; disease: string } | null
  context_used?: {
    region: string
    weather: string
    soil: string
    rag_source: string
    rag_hits: number
    ai_engine?: string
  }
}

interface OfflineItem {
  id: string
  imageBase64: string
  mediaType: string
  cropHint: string
  createdAt: string
}

const SAMPLES = [
  { id: 'pomidor', emoji: '🍅', label: 'Pomidor' },
  { id: "bug'doy", emoji: '🌾', label: "Bug'doy" },
  { id: 'paxta', emoji: '☁️', label: 'Paxta' },
  { id: 'sholi', emoji: '🍚', label: 'Sholi' },
  { id: 'uzum', emoji: '🍇', label: 'Uzum' },
  { id: 'qovun', emoji: '🍈', label: 'Qovun' },
  { id: 'kartoshka', emoji: '🥔', label: 'Kartoshka' },
]

export default function DiagnosePage() {
  const router = useRouter()
  const { t } = useLanguage()
  const supabase = createClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const dropZoneRef = useRef<HTMLDivElement>(null)

  const [image, setImage] = useState<string | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [result, setResult] = useState<DiagnosisResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [showConfetti, setShowConfetti] = useState(false)
  const [selectedCrop, setSelectedCrop] = useState<string>('')
  const [recentHistory, setRecentHistory] = useState<any[]>([])
  const [offlineQueue, setOfflineQueue] = useState<OfflineItem[]>([])
  const [feedbackSent, setFeedbackSent] = useState<'yes' | 'no' | null>(null)
  const [showCorrection, setShowCorrection] = useState(false)
  const [correctName, setCorrectName] = useState('')
  const [compressStats, setCompressStats] = useState<{ before: number; after: number } | null>(null)
  const [labTab, setLabTab] = useState<'leaf' | 'seeds' | 'aba'>('leaf')
  const [seedLen, setSeedLen] = useState(5.7)
  const [seedWid, setSeedWid] = useState(3.3)
  const [seedComp, setSeedComp] = useState(0.885)
  const [abaTemp, setAbaTemp] = useState(34)
  const [abaEc, setAbaEc] = useState(3.5)
  const [abaMoist, setAbaMoist] = useState(42)
  const [abaWilt, setAbaWilt] = useState<'normal' | 'slight' | 'curled'>('slight')

  const seedPred = classifyWheatSeedKernel({ lengthMm: seedLen, widthMm: seedWid, compactness: seedComp })
  const abaPred = evaluateAbaDroughtStress({ tempC: abaTemp, soilEc: abaEc, soilMoisturePct: abaMoist, leafWilt: abaWilt })

  useEffect(() => {
    ;(async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data } = await supabase
          .from('diagnoses')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(5)
        if (data) setRecentHistory(data)
      }
    })()

    try {
      const saved = localStorage.getItem('smartagro_offline_diagnoses')
      if (saved) setOfflineQueue(JSON.parse(saved))
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const saveOfflineQueue = (items: OfflineItem[]) => {
    setOfflineQueue(items)
    try {
      localStorage.setItem('smartagro_offline_diagnoses', JSON.stringify(items))
    } catch {
      // ignore
    }
  }

  const cleanText = (s: string): string => {
    if (!s) return ''
    return s
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/^\s*\|.*\|\s*$/gm, '')
      .replace(/^\s*-{3,}\s*$/gm, '')
      .replace(/^\s*[-*+]\s+/gm, '')
      .replace(/`{1,3}([^`]+)`{1,3}/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  }

  const reset = () => {
    setImage(null)
    setResult(null)
    setError(null)
    setShowConfetti(false)
    setFeedbackSent(null)
    setShowCorrection(false)
    setCorrectName('')
    setCompressStats(null)
  }

  const sendFeedback = async (isCorrect: boolean, overrideDisease = '') => {
    try {
      await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          diagnosis_id: result?.diagnosis_id || null,
          source: 'web',
          crop: result?.plant_type || selectedCrop || null,
          predicted_disease: result?.disease_name || null,
          is_correct: isCorrect,
          correct_disease: overrideDisease || null,
          region: result?.context_used?.region || null,
        }),
      })
      setFeedbackSent(isCorrect ? 'yes' : 'no')
      setShowCorrection(false)
      showToast(isCorrect ? "Rahmat! Test datasetiga qo'shildi ✅" : "Rahmat! Agronom tekshiruviga yuborildi 🙏")
    } catch {
      showToast('Fikr yuborishda xatolik')
    }
  }

  const handleFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      showToast('Faqat rasm fayllarini yuklang')
      return
    }
    if (file.size > 15 * 1024 * 1024) {
      showToast('Rasm juda katta (maks 15MB)')
      return
    }
    try {
      const compressed = await compressImageToWebP(file, 800, 0.8)
      setCompressStats({ before: compressed.originalKb, after: compressed.compressedKb })
      setImage(compressed.dataUrl)

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const item: OfflineItem = {
          id: String(Date.now()),
          imageBase64: compressed.dataUrl,
          mediaType: compressed.mediaType,
          cropHint: selectedCrop,
          createdAt: new Date().toISOString(),
        }
        saveOfflineQueue([item, ...offlineQueue].slice(0, 5))
        setError("Internet yo'q! Siqilgan WebP surat offline navbatga saqlandi — tarmoq qaytganda yuborishingiz mumkin.")
        showToast(`Siqildi (${compressed.originalKb}→${compressed.compressedKb} KB) & saqlandi 📴`)
        return
      }
      analyzeImage(compressed.dataUrl, compressed.mediaType, selectedCrop)
    } catch {
      showToast("Rasmni qayta ishlashda xatolik")
    }
  }

  const analyzeImage = async (base64: string, mediaType: string, cropHint = '') => {
    setAnalyzing(true)
    setError(null)
    setResult(null)
    try {
      const response = await fetch('/api/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64, imageMediaType: mediaType, cropHint }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Tashxis qo'yishda xatolik")
      setResult(data)
      if (data.is_healthy || (data.confidence && data.confidence > 0.85)) {
        setShowConfetti(true)
        setTimeout(() => setShowConfetti(false), 3000)
      }
    } catch (err: any) {
      setError(err.message || "Tashxis qo'yishda xatolik")
    } finally {
      setAnalyzing(false)
    }
  }

  const syncOfflineItem = (item: OfflineItem) => {
    setImage(item.imageBase64)
    saveOfflineQueue(offlineQueue.filter((q) => q.id !== item.id))
    analyzeImage(item.imageBase64, item.mediaType, item.cropHint)
  }

  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setDragging(true) }
  const handleDragLeave = (e: React.DragEvent) => { e.preventDefault(); setDragging(false) }
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }

  const confidence = result?.confidence ? Math.round(result.confidence * 100) : 0
  const cropDiseases = selectedCrop ? DISEASES_BY_CROP[selectedCrop] || [] : []

  const askAgronom = () => {
    const prompt = result?.disease_name
      ? `${result.plant_type || selectedCrop || "O'simlik"} da "${result.disease_name}" aniqlandi. Qanday davolash va oldini olish tavsiya qilasiz?`
      : `${selectedCrop || "O'simlik"} kasalliklari bo'yicha maslahat bering.`
    router.push(`/agronom?q=${encodeURIComponent(prompt)}`)
  }

  return (
    <div className="page">
      {showConfetti && (
        <div className="confetti-container">
          {Array.from({ length: 50 }).map((_, i) => {
            const colors = ['#86efac', '#fbbf24', '#3d8c40', '#f59e0b', '#4caf50']
            return (
              <div
                key={i}
                className="confetti-piece"
                style={{
                  left: `${(i * 19) % 100}%`,
                  background: colors[i % colors.length],
                  animationDelay: `${(i % 5) * 0.1}s`,
                  animationDuration: `${2 + (i % 4) * 0.35}s`,
                  transform: `rotate(${(i * 37) % 360}deg)`,
                }}
              />
            )
          })}
        </div>
      )}

      {!image && (
        <>
          {/* 3-Rejimli Agro Laboratoriya */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
            {[
              { id: 'leaf', label: '🔬 Barg & Kasallik AI' },
              { id: 'seeds', label: '🌾 Don Sifati (ML 93%)' },
              { id: 'aba', label: '🏜️ ABA Qurg‘oqchilik Stressi' },
            ].map((tb) => (
              <button
                key={tb.id}
                type="button"
                onClick={() => setLabTab(tb.id as 'leaf' | 'seeds' | 'aba')}
                className={labTab === tb.id ? 'btn btn-primary btn-sm' : 'btn btn-ghost btn-sm'}
                style={{ fontWeight: 700 }}
              >
                {tb.label}
              </button>
            ))}
          </div>

          {labTab === 'seeds' && (
            <div className="card" style={{ padding: 20, marginBottom: 16 }}>
              <div style={{ fontFamily: 'var(--serif)', fontSize: 19, fontWeight: 700, color: 'var(--soil)', marginBottom: 4 }}>
                🌾 Bug‘doy Don & Urug‘lik Sifati Laboratoriyasi
              </div>
              <div style={{ fontSize: 12.5, color: '#64748b', marginBottom: 14 }}>
                210 ta haqiqiy bug‘doy donasi geometriyasi asosida o‘qitilgan ML modeli (`93.3%` aniqlik): nav, oqsil va ekish me’yorini aniqlaydi.
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setSeedLen(6.2); setSeedWid(3.7); setSeedComp(0.895) }}>
                  🌟 Yirik eksport (Rosa)
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setSeedLen(5.55); setSeedWid(3.3); setSeedComp(0.88) }}>
                  🌾 Qattiq 1-nav (Kama)
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setSeedLen(5.15); setSeedWid(2.85); setSeedComp(0.845) }}>
                  🌱 Bahorgi mayda (Canadian)
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 16 }}>
                <div>
                  <label className="input-label">Uzunligi: {seedLen.toFixed(2)} mm</label>
                  <input type="range" min="4.8" max="6.8" step="0.05" value={seedLen} onChange={(e) => setSeedLen(Number(e.target.value))} style={{ width: '100%' }} />
                </div>
                <div>
                  <label className="input-label">Eni: {seedWid.toFixed(2)} mm</label>
                  <input type="range" min="2.6" max="4.1" step="0.05" value={seedWid} onChange={(e) => setSeedWid(Number(e.target.value))} style={{ width: '100%' }} />
                </div>
                <div>
                  <label className="input-label">Zichligi: {seedComp.toFixed(3)}</label>
                  <input type="range" min="0.80" max="0.93" step="0.005" value={seedComp} onChange={(e) => setSeedComp(Number(e.target.value))} style={{ width: '100%' }} />
                </div>
              </div>

              <div style={{ background: '#052e16', color: '#f8fafc', borderRadius: 14, padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div style={{ fontSize: 16, fontWeight: 700 }}>{seedPred.varietyName}</div>
                  <span style={{ background: 'rgba(16,185,129,0.24)', border: '1px solid #34d399', borderRadius: 999, padding: '3px 10px', fontSize: 12, fontWeight: 700, color: '#6ee7b7' }}>
                    {seedPred.confidencePct}% ishonch
                  </span>
                </div>
                <div style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.55 }}>
                  🏅 <b>Sinf:</b> {seedPred.seedGrade} · <b>Oqsil:</b> {seedPred.proteinEst}<br />
                  📋 {seedPred.usageUz}<br />
                  🌱 <b>Ekish tavsiyasi:</b> {seedPred.sowingAdvice}
                </div>
              </div>
            </div>
          )}

          {labTab === 'aba' && (
            <div className="card" style={{ padding: 20, marginBottom: 16 }}>
              <div style={{ fontFamily: 'var(--serif)', fontSize: 19, fontWeight: 700, color: 'var(--soil)', marginBottom: 4 }}>
                🏜️ ABA Qurg‘oqchilik & Barg Og‘izchasi (Stomata) Stressi
              </div>
              <div style={{ fontSize: 12.5, color: '#64748b', marginBottom: 14 }}>
                Abscisic Acid (ABA, 300 simulyatsiya) biologik signal tarmog‘i bo‘yicha barglarda nafas olish yopilishi va sug‘orish shoshilinchligini hisoblaydi.
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 14 }}>
                <div>
                  <label className="input-label">Harorat: {abaTemp}°C</label>
                  <input type="range" min="15" max="45" step="1" value={abaTemp} onChange={(e) => setAbaTemp(Number(e.target.value))} style={{ width: '100%' }} />
                </div>
                <div>
                  <label className="input-label">Tuproq sho‘rligi: {abaEc.toFixed(1)}</label>
                  <input type="range" min="0.5" max="9.0" step="0.5" value={abaEc} onChange={(e) => setAbaEc(Number(e.target.value))} style={{ width: '100%' }} />
                </div>
                <div>
                  <label className="input-label">Tuproq namligi: {abaMoist}%</label>
                  <input type="range" min="15" max="85" step="5" value={abaMoist} onChange={(e) => setAbaMoist(Number(e.target.value))} style={{ width: '100%' }} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
                {[
                  { k: 'normal', l: '🌿 Barg tik va tetik' },
                  { k: 'slight', l: '🌤 Tushda biroz so‘ligan' },
                  { k: 'curled', l: '🔥 Barg cheti buralgan' },
                ].map((opt) => (
                  <button
                    key={opt.k}
                    type="button"
                    onClick={() => setAbaWilt(opt.k as 'normal' | 'slight' | 'curled')}
                    className={abaWilt === opt.k ? 'btn btn-primary btn-sm' : 'btn btn-ghost btn-sm'}
                  >
                    {opt.l}
                  </button>
                ))}
              </div>

              <div style={{ background: '#052e16', color: '#f8fafc', borderRadius: 14, padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>{abaPred.status}</div>
                  <span style={{ background: 'rgba(16,185,129,0.24)', border: '1px solid #34d399', borderRadius: 999, padding: '3px 10px', fontSize: 12, fontWeight: 700, color: '#6ee7b7' }}>
                    ABA signal: {abaPred.abaClosurePct}%
                  </span>
                </div>
                <div style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.55 }}>
                  💧 <b>Amaliy chora:</b> {abaPred.actionUz}
                </div>
              </div>
            </div>
          )}

          {labTab === 'leaf' && (
          <>
          <div className="diag-hero">
            <h2>{t.diagnose.heroTitle1} <em>{t.diagnose.heroTitleEm}</em></h2>
            <p>{t.diagnose.heroDesc}</p>
            <div style={{ display: 'flex', gap: 14, marginTop: 18, position: 'relative' }}>
              {[
                { val: 'AI', sub: 'TASVIR + RADAR' },
                { val: '20+', sub: 'KASALLIK BAZASI' },
                { val: "O'Z", sub: 'OFLAYN REJIM' },
              ].map((item, i) => (
                <div key={i}>
                  <div style={{ fontFamily: 'var(--serif)', fontSize: 28, fontWeight: 700, color: 'var(--sprout)', lineHeight: 1, letterSpacing: '-0.5px' }}>{item.val}</div>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 9.5, letterSpacing: 1, color: 'rgba(245,240,232,0.5)', marginTop: 4, textTransform: 'uppercase' }}>{item.sub}</div>
                </div>
              ))}
            </div>
          </div>

          {offlineQueue.length > 0 && (
            <div className="alert alert-warning" style={{ marginBottom: 14 }}>
              <div className="alert-icon">📴</div>
              <div style={{ flex: 1 }}>
                <div className="alert-title">Offline navbatda {offlineQueue.length} ta surat bor</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  {offlineQueue.map((item) => (
                    <button key={item.id} className="btn btn-primary btn-sm" onClick={() => syncOfflineItem(item)}>
                      📤 Yuborish ({item.cropHint || 'surat'})
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div
            ref={dropZoneRef}
            className={'upload-zone' + (dragging ? ' dragging' : '')}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="uz-icon">📸</div>
            <div style={{ fontFamily: 'var(--serif)', fontSize: 19, fontWeight: 600, color: 'var(--soil)', marginBottom: 4 }}>
              {dragging ? "Suratni qo'yib yuboring" : t.diagnose.uploadTitle}
            </div>
            <div style={{ fontSize: 13, color: '#64748b', marginBottom: 18 }}>
              {selectedCrop ? `Tanlangan ekin: ${selectedCrop}` : t.diagnose.uploadSub}
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button className="btn btn-primary" onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click() }}>
                {t.diagnose.galleryBtn}
              </button>
              <button className="btn btn-soil" onClick={(e) => { e.stopPropagation(); cameraInputRef.current?.click() }}>
                {t.diagnose.cameraBtn}
              </button>
            </div>
            <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
            <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
          </div>

          <div className="editorial-rule">
            <span className="editorial-rule-text">Ekin bo'yicha kasallik bazasi</span>
          </div>

          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 8, marginBottom: 12, scrollbarWidth: 'none' }}>
            {SAMPLES.map((s) => {
              const active = selectedCrop === s.id
              return (
                <button
                  key={s.id}
                  onClick={() => setSelectedCrop(active ? '' : s.id)}
                  style={{
                    flexShrink: 0,
                    background: active ? 'var(--soil)' : 'var(--paper)',
                    color: active ? 'var(--cream)' : 'var(--soil)',
                    border: active ? '1px solid var(--soil)' : '1px solid rgba(26,18,8,0.09)',
                    borderRadius: 14,
                    padding: '10px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    cursor: 'pointer',
                    fontSize: 12.5,
                    fontWeight: 600,
                  }}
                >
                  <span>{s.emoji}</span>
                  <span>{s.label}</span>
                </button>
              )
            })}
          </div>

          {cropDiseases.length > 0 && (
            <div style={{ marginBottom: 18 }}>
              {cropDiseases.map((d) => (
                <div key={d.id} className="task-card" style={{ display: 'block', padding: 14, marginBottom: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <div style={{ fontWeight: 700, fontSize: 14.5, color: 'var(--soil)' }}>{d.name_uz}</div>
                    <span className={'chip ' + (d.severity === 'high' ? 'chip-rust' : 'chip-amber')}>
                      {d.severity === 'high' ? 'Yuqori xavf' : "O'rta xavf"}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: '#7a6850', marginBottom: 6 }}>
                    <i>{d.name_lat}</i> · {d.symptoms[0]}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--leaf)', fontWeight: 600 }}>
                    💊 {d.treatments[0]?.name}: {d.treatments[0]?.dose}
                  </div>
                </div>
              ))}
            </div>
          )}

          {recentHistory.length > 0 && (
            <>
              <div className="s-title"><h2>So'nggi tashxislar</h2></div>
              {recentHistory.map((d) => (
                <div key={d.id} className="task-card" onClick={() => router.push(`/agronom?q=${encodeURIComponent(`${d.crop || ''} ${d.disease_name} bo'yicha maslahat bering`)}`)}>
                  <div className="task-icon qa-i-green">🔬</div>
                  <div className="task-body">
                    <div className="task-title">{d.disease_name}</div>
                    <div className="task-meta">
                      <span className={'chip ' + (d.severity === 'high' ? 'chip-rust' : d.severity === 'moderate' ? 'chip-amber' : 'chip-green')}>
                        {Math.round((d.confidence || 0.85) * 100)}%
                      </span>
                      <span>{d.crop || 'Ekin'} · {new Date(d.created_at).toLocaleDateString('uz-UZ')}</span>
                    </div>
                  </div>
                  <div style={{ color: '#bba898', fontSize: 18 }}>›</div>
                </div>
              ))}
            </>
          )}
          </>
          )}
        </>
      )}

      {image && (
        <>
          <div className="diag-result" style={{ marginBottom: 14 }}>
            <div className={analyzing ? 'scanning-stage' : ''}>
              <img src={image} alt="Tahlil uchun" className="dr-img" />
              {analyzing && (
                <>
                  <div className="scan-beam" />
                  <div className="hud-corner hud-tl" />
                  <div className="hud-corner hud-tr" />
                  <div className="hud-corner hud-bl" />
                  <div className="hud-corner hud-br" />
                </>
              )}
              {compressStats && (
                <div style={{
                  position: 'absolute', bottom: 10, right: 10, zIndex: 5,
                  background: 'rgba(4,13,10,0.82)', backdropFilter: 'blur(8px)',
                  color: '#6ee7b7', fontFamily: 'var(--mono)', fontSize: 10, fontWeight: 700,
                  padding: '4px 9px', borderRadius: 8, border: '1px solid rgba(110,231,183,0.3)',
                }}>
                  ⚡ WebP: {compressStats.before}KB → {compressStats.after}KB
                </div>
              )}
            </div>
          </div>

          {analyzing && (
            <div style={{
              textAlign: 'center',
              padding: '26px 20px',
              background: 'linear-gradient(135deg, var(--soil), #1d351f)',
              borderRadius: 20,
              color: 'var(--cream)',
              marginBottom: 14,
              position: 'relative',
              overflow: 'hidden',
              border: '1px solid rgba(134, 239, 172, 0.2)',
            }}>
              <div className="spinner-lg" style={{ margin: '0 auto 12px', borderTopColor: 'var(--sprout)' }}></div>
              <div style={{ fontFamily: 'var(--serif)', fontSize: 18, fontWeight: 600, marginBottom: 4 }}>{t.diagnose.scanningTitle}</div>
              <div style={{ fontSize: 12.5, color: 'rgba(248,250,252,0.75)', marginBottom: 12 }}>
                {t.diagnose.scanningSub}
              </div>
              <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
                {['1. Vision Scan', '2. Tuproq & Ob-havo', '3. Davo + Hosil'].map((step) => (
                  <span key={step} className="live-pill" style={{ fontSize: 9 }}>
                    {step}
                  </span>
                ))}
              </div>
            </div>
          )}

          {result && !analyzing && (
            <div className="diag-result">
              {result.outbreak_alert && (
                <div className="alert alert-danger" style={{ marginBottom: 12 }}>
                  <div className="alert-icon">🚨</div>
                  <div style={{ flex: 1 }}>
                    <div className="alert-title">Epidemiya Radari Ogohlantirishi!</div>
                    <div className="alert-text">
                      {result.outbreak_alert.region} hududida so'nggi 7 kunda {result.outbreak_alert.count} ta kasallik hisoboti qayd etildi. Qo'shni dalalarni tekshiring!
                    </div>
                  </div>
                </div>
              )}

              {result.is_plant === false ? (
                <div className="dr-body" style={{ textAlign: 'center', padding: 30 }}>
                  <div style={{ fontSize: 56, marginBottom: 14 }}>🌿</div>
                  <div style={{ fontFamily: 'var(--serif)', fontSize: 19, fontWeight: 600, color: 'var(--soil)', marginBottom: 8 }}>O'simlik topilmadi</div>
                  <div style={{ fontSize: 13.5, color: '#7a6850', marginBottom: 18, lineHeight: 1.5 }}>
                    {cleanText(result.description || '') || "Iltimos, barg yoki o'simlik suratini yuklang"}
                  </div>
                  <button className="btn btn-primary" onClick={reset}>🔄 Boshqa surat yuklash</button>
                </div>
              ) : (
                <div className="dr-body">
                  {(result.is_uncertain || (typeof result.confidence === 'number' && result.confidence < 0.7)) && (
                    <div className="alert alert-warning" style={{ marginBottom: 14, background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.35)' }}>
                      <div className="alert-icon">⚠️</div>
                      <div style={{ flex: 1 }}>
                        <div className="alert-title">Ishonch past ({Math.round((result.confidence || 0.65) * 100)}% &lt; 70%) — Aniq emas</div>
                        <div className="alert-text">
                          Noto'g'ri dori tavsiya qilmaslik uchun iltimos, bargni kunduzgi yorug'likda va yaqinroqdan qayta suratga oling yoki /agronom dan so'rang.
                        </div>
                      </div>
                    </div>
                  )}
                  {result.is_healthy ? (
                    <div style={{ background: 'linear-gradient(135deg, rgba(45,106,47,0.1), rgba(45,106,47,0.03))', border: '1px solid rgba(45,106,47,0.2)', borderRadius: 14, padding: 16, textAlign: 'center', marginBottom: 16 }}>
                      <div style={{ fontSize: 40, marginBottom: 8 }}>✅</div>
                      <div className="dr-name" style={{ color: 'var(--leaf)' }}>O'simlik sog'lom!</div>
                      <div style={{ fontSize: 13, color: '#5a4a35', marginTop: 6 }}>
                        {result.plant_type && `${result.plant_type} — `}belgilangan kasallik aniqlanmadi
                      </div>
                    </div>
                  ) : (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                        <div style={{ flex: 1 }}>
                          {result.context_used?.ai_engine && (
                            <span className="chip chip-green" style={{ marginBottom: 6, display: 'inline-block' }}>
                              {result.context_used.ai_engine.includes('vision') || result.context_used.ai_engine.includes('vl')
                                ? `👁️ ${result.context_used.ai_engine}`
                                : `🤖 ${result.context_used.ai_engine}`}
                            </span>
                          )}
                          <div className="dr-name" style={{ marginBottom: 2 }}>{result.disease_name}</div>
                          {result.disease_sci && <div className="dr-sci">{result.disease_sci}</div>}
                        </div>
                        {result.confidence !== undefined && (
                          <div className="gauge-wrap" title={`Ishonch: ${confidence}%`}>
                            <svg width="68" height="68" viewBox="0 0 68 68" className="gauge-ring">
                              <circle cx="34" cy="34" r="30" fill="none" stroke="rgba(26,18,8,0.08)" strokeWidth="6" />
                              <circle
                                cx="34"
                                cy="34"
                                r="30"
                                fill="none"
                                stroke={confidence >= 80 ? '#2d6a2f' : '#d97706'}
                                strokeWidth="6"
                                strokeLinecap="round"
                                strokeDasharray="188.5"
                                strokeDashoffset={188.5 - (188.5 * confidence) / 100}
                                className="gauge-progress"
                              />
                            </svg>
                            <div style={{ position: 'absolute', fontFamily: 'var(--mono)', fontSize: 12.5, fontWeight: 700, color: 'var(--soil)' }}>
                              {confidence}%
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {result.description && (
                    <div className="dr-section">
                      <div className="dr-section-title">{t.diagnose.descTitle}</div>
                      <div className="dr-section-body">{cleanText(result.description)}</div>
                    </div>
                  )}

                  {result.treatment && result.treatment.length > 0 && (
                    <div className="dr-section">
                      <div className="dr-section-title">{t.diagnose.treatTitle}</div>
                      {result.treatment.map((t, i) => (
                        <div key={i} className="dr-treat-item">
                          <b>{cleanText(t.name)}</b> {cleanText(t.method)}
                        </div>
                      ))}
                    </div>
                  )}

                  {result.prevention && result.prevention.length > 0 && (
                    <div className="dr-section">
                      <div className="dr-section-title">🛡️ Oldini olish</div>
                      <div className="dr-section-body">
                        <ul style={{ paddingLeft: 18, margin: 0 }}>
                          {result.prevention.map((p, i) => (
                            <li key={i} style={{ marginBottom: 4 }}>{cleanText(p)}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  {(result.yield_impact || (result.yield_boost && result.yield_boost.length > 0)) && (
                    <div className="yield-box">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--leaf)', textTransform: 'uppercase', letterSpacing: 0.6 }}>
                          📈 Hosildorlikni Saqlash va Oshirish
                        </div>
                        <span className="chip chip-green">+20–35%</span>
                      </div>
                      {result.yield_impact && (
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--soil)', marginBottom: 6 }}>
                          {cleanText(result.yield_impact)}
                        </div>
                      )}
                      {result.yield_boost && result.yield_boost.length > 0 && (
                        <ul style={{ paddingLeft: 18, margin: 0, fontSize: 12.5, color: '#3d2d1a' }}>
                          {result.yield_boost.map((yb, i) => (
                            <li key={i} style={{ marginBottom: 3 }}>{cleanText(yb)}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {result.context_used && (
                    <div style={{ fontSize: 11, color: '#5a4a35', background: 'rgba(45,106,47,0.06)', borderRadius: 10, padding: '8px 10px', marginTop: 12 }}>
                      📍 <b>Dala konteksti:</b> {result.context_used.region} · {result.context_used.weather} · {result.context_used.soil} ({result.context_used.rag_source}, {result.context_used.rag_hits} RAG hujjat)
                    </div>
                  )}

                  {/* "Tashxis to'g'rimi?" feedback tugmasi */}
                  <div style={{ marginTop: 14, padding: 12, borderRadius: 12, background: 'rgba(26,18,8,0.04)' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--soil)', marginBottom: 8 }}>
                      {t.diagnose.feedbackTitle}
                    </div>
                    {feedbackSent ? (
                      <div style={{ fontSize: 12, color: 'var(--leaf)', fontWeight: 600 }}>
                        {feedbackSent === 'yes'
                          ? "✅ Tasdiqlandi! Sizning fikringiz bilan AI aniqligi oshadi."
                          : "🙏 Xato belgilandi — Tohir (agronom) tekshiruviga yuborildi."}
                      </div>
                    ) : (
                      <>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button type="button" className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={() => sendFeedback(true)}>
                            {t.diagnose.yesRight}
                          </button>
                          <button type="button" className="btn btn-ghost btn-sm" style={{ flex: 1 }} onClick={() => setShowCorrection(true)}>
                            {t.diagnose.noWrong}
                          </button>
                        </div>
                        {showCorrection && (
                          <div style={{ marginTop: 8, display: 'flex', gap: 6 }}>
                            <input
                              className="input"
                              placeholder="To'g'ri kasallik nomi (ixtiyoriy)"
                              value={correctName}
                              onChange={(e) => setCorrectName(e.target.value)}
                            />
                            <button type="button" className="btn btn-soil btn-sm" onClick={() => sendFeedback(false, correctName)}>
                              Yuborish
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                    <button className="btn btn-ghost" style={{ flex: 1 }} onClick={reset}>{t.diagnose.newScan}</button>
                    <button className="btn btn-primary" style={{ flex: 1 }} onClick={askAgronom}>{t.diagnose.askAi}</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <>
              <div className="alert alert-danger">
                <div className="alert-icon">⚠️</div>
                <div style={{ flex: 1 }}>
                  <div className="alert-title">Xatolik</div>
                  <div className="alert-text">{error}</div>
                </div>
              </div>
              <button className="btn btn-soil btn-block" onClick={reset}>🔄 Qaytadan urinish</button>
            </>
          )}
        </>
      )}
    </div>
  )
}
