'use client'

import { useState, useRef, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { showToast } from '@/components/Toast'

interface DiagnosisResult {
  is_plant?: boolean
  plant_type?: string
  is_healthy?: boolean
  disease_name?: string
  disease_sci?: string
  severity?: string
  confidence?: number
  description?: string
  treatment?: { name: string; method: string }[]
  prevention?: string[]
  img?: string
}

export default function DiagnosePage() {
  const [img, setImg] = useState<string | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [result, setResult] = useState<DiagnosisResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [history, setHistory] = useState<any[]>([])
  const fileRef = useRef<HTMLInputElement>(null)
  const camRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase
      .from('diagnoses')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5)
      .then(({ data }) => {
        if (data) setHistory(data)
      })
  }, [])

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    if (f.size > 5 * 1024 * 1024) {
      showToast("Rasm juda katta (maks 5MB)")
      return
    }
    const reader = new FileReader()
    reader.onload = ev => {
      const dataUrl = ev.target?.result as string
      setImg(dataUrl)
      runDiagnosis(dataUrl)
    }
    reader.readAsDataURL(f)
  }

  const runDiagnosis = async (imgData: string) => {
    setAnalyzing(true)
    setResult(null)
    setError(null)

    try {
      const res = await fetch('/api/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: imgData }),
      })

      const data = await res.json()
      
      if (!res.ok) {
        setError(data.error || 'Xatolik yuz berdi')
        setAnalyzing(false)
        return
      }

      if (data.is_plant === false) {
        setError(data.description || 'Suratda o\'simlik topilmadi')
        setAnalyzing(false)
        return
      }

      setResult({ ...data, img: imgData })
      showToast('Tashxis tayyor ✓')
    } catch (e: any) {
      setError("Internetga ulanish xatoligi")
    } finally {
      setAnalyzing(false)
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
    setImg(null)
    setResult(null)
    setError(null)
    setAnalyzing(false)
    if (fileRef.current) fileRef.current.value = ''
    if (camRef.current) camRef.current.value = ''
  }

  const readResult = () => {
    if (!result || !('speechSynthesis' in window)) return
    const text = `${result.disease_name}. ${result.description}`
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'uz-UZ'
    u.rate = 0.92
    window.speechSynthesis.speak(u)
  }

  return (
    <div className="page">
      {!result && !analyzing && !error && (
        <>
          <div className="diag-hero">
            <h2>Bargni surat oling</h2>
            <p>AI 50+ kasallikni o'zbek tilida aniqlaydi</p>
            <div style={{ display: 'flex', gap: 16, marginTop: 14, position: 'relative' }}>
              <div>
                <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 22, color: 'var(--sprout)', fontWeight: 700 }}>AI</div>
                <div style={{ fontSize: 10, color: 'rgba(245,240,232,0.5)', letterSpacing: 0.4, textTransform: 'uppercase' }}>Claude Vision</div>
              </div>
              <div>
                <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 22, color: 'var(--sprout)', fontWeight: 700 }}>50+</div>
                <div style={{ fontSize: 10, color: 'rgba(245,240,232,0.5)', letterSpacing: 0.4, textTransform: 'uppercase' }}>Kasalliklar</div>
              </div>
              <div>
                <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 22, color: 'var(--sprout)', fontWeight: 700 }}>O'Z</div>
                <div style={{ fontSize: 10, color: 'rgba(245,240,232,0.5)', letterSpacing: 0.4, textTransform: 'uppercase' }}>Til</div>
              </div>
            </div>
          </div>

          <div className="upload-zone" onClick={() => fileRef.current?.click()}>
            <div className="uz-icon">📸</div>
            <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 17, fontWeight: 600, marginBottom: 4, color: 'var(--soil)' }}>
              Suratni yuklang
            </div>
            <div style={{ fontSize: 12, color: '#7a6850', marginBottom: 14 }}>
              yoki kameradan oling
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                className="btn btn-primary btn-sm"
                onClick={(e) => { e.stopPropagation(); fileRef.current?.click() }}
              >📁 Galereyadan</button>
              <button
                className="btn btn-ghost btn-sm"
                onClick={(e) => { e.stopPropagation(); camRef.current?.click() }}
              >📷 Kameradan</button>
            </div>
            <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} style={{ display: 'none' }} />
            <input ref={camRef} type="file" accept="image/*" capture="environment" onChange={handleFile} style={{ display: 'none' }} />
          </div>

          {history.length > 0 && (
            <>
              <div className="s-title"><h2>So'nggi tashxislar</h2></div>
              {history.map((h, i) => (
                <div key={i} className="task-card">
                  <div className="task-icon qa-i-green">🌱</div>
                  <div className="task-body">
                    <div className="task-title">{h.disease_name || 'Tashxis'}</div>
                    <div className="task-meta">
                      <span className={'chip ' + (h.severity === 'high' ? 'chip-rust' : h.severity === 'moderate' ? 'chip-amber' : 'chip-green')}>
                        {Math.round((h.confidence || 0.85) * 100)}%
                      </span>
                      <span>{new Date(h.created_at).toLocaleDateString('uz-UZ')}</span>
                    </div>
                  </div>
                </div>
              ))}
            </>
          )}
        </>
      )}

      {analyzing && (
        <div className="diag-result">
          {img && <img src={img} className="dr-img" alt="" />}
          <div className="dr-body" style={{ textAlign: 'center', padding: '30px 20px' }}>
            <div className="uz-icon" style={{ animation: 'spin 1.5s linear infinite' }}>🧬</div>
            <div style={{ fontFamily: 'var(--font-fraunces), serif', fontSize: 17, fontWeight: 600, color: 'var(--soil)' }}>
              Tahlil qilinmoqda...
            </div>
            <div style={{ fontSize: 12, color: '#7a6850', marginTop: 4 }}>
              AI neural network · Claude Sonnet 4 Vision
            </div>
          </div>
        </div>
      )}

      {error && (
        <>
          <div className="alert alert-danger" style={{ marginTop: 20 }}>
            <div className="alert-icon">⚠️</div>
            <div style={{ flex: 1 }}>
              <div className="alert-title">Xatolik</div>
              <div className="alert-text">{error}</div>
            </div>
          </div>
          <button className="btn btn-soil btn-block btn-lg" onClick={reset}>
            🔄 Qaytadan urinish
          </button>
        </>
      )}

      {result && (
        <>
          <div className="diag-result">
            {result.img && <img src={result.img} className="dr-img" alt="" />}
            <div className="dr-body">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, fontWeight: 600, letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8 }}>
                <div style={{
                  width: 8, height: 8, borderRadius: '50%',
                  background: result.severity === 'high' ? '#dc2626' : result.severity === 'moderate' ? '#f59e0b' : '#16a34a'
                }}></div>
                <span style={{ color: result.severity === 'high' ? '#dc2626' : result.severity === 'moderate' ? '#b45309' : '#16a34a' }}>
                  {result.is_healthy ? "Sog'lom o'simlik" : 'Kasallik aniqlandi'}
                </span>
              </div>
              <div className="dr-name">{result.disease_name}</div>
              {result.disease_sci && <div className="dr-sci">{result.disease_sci}</div>}
              {result.confidence && (
                <div className="dr-conf">
                  <div className="dr-conf-bar">
                    <div className="dr-conf-fill" style={{ width: (result.confidence * 100) + '%' }}></div>
                  </div>
                  <div className="dr-conf-val">{(result.confidence * 100).toFixed(0)}%</div>
                </div>
              )}

              {result.description && (
                <div className="dr-section">
                  <div className="dr-section-title">📋 Tavsif</div>
                  <div className="dr-section-body">{cleanText(result.description)}</div>
                </div>
              )}

              {result.treatment && result.treatment.length > 0 && (
                <div className="dr-section">
                  <div className="dr-section-title">💊 Davolash</div>
                  {result.treatment.map((t, i) => (
                    <div key={i} className="dr-treat-item">
                      <b>{cleanText(t.name)}</b>{cleanText(t.method)}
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

              <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                <button className="btn btn-ghost btn-sm" onClick={readResult}>🔊 Eshitish</button>
              </div>
            </div>
          </div>
          <button className="btn btn-soil btn-block btn-lg" onClick={reset}>
            🔄 Yangi tashxis
          </button>
        </>
      )}
    </div>
  )
}
