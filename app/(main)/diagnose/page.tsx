'use client'

import { useState, useRef, useEffect } from 'react'
import { showToast } from '@/components/Toast'

interface DiagnosisResult {
  is_plant?: boolean
  plant_type?: string
  is_healthy?: boolean
  disease_name?: string
  disease_sci?: string
  severity?: 'low' | 'moderate' | 'high'
  confidence?: number
  description?: string
  treatment?: { name: string; method: string }[]
  prevention?: string[]
}

const SAMPLES = [
  { emoji: '🍅', label: 'Pomidor' },
  { emoji: '🌾', label: 'Bug\'doy' },
  { emoji: '☁️', label: 'Paxta' },
  { emoji: '🍇', label: 'Uzum' },
  { emoji: '🍈', label: 'Qovun' },
  { emoji: '🥔', label: 'Kartoshka' },
]

export default function DiagnosePage() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const dropZoneRef = useRef<HTMLDivElement>(null)
  const [image, setImage] = useState<string | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [result, setResult] = useState<DiagnosisResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [showConfetti, setShowConfetti] = useState(false)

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
  }

  const handleFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      showToast("Faqat rasm fayllarini yuklang")
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast("Rasm juda katta (maks 5MB)")
      return
    }

    const reader = new FileReader()
    reader.onload = (e) => {
      const base64 = e.target?.result as string
      setImage(base64)
      analyzeImage(base64, file.type)
    }
    reader.readAsDataURL(file)
  }

  const analyzeImage = async (base64: string, mediaType: string) => {
    setAnalyzing(true)
    setError(null)
    setResult(null)

    try {
      const response = await fetch('/api/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64, imageMediaType: mediaType }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Tashxis qo'yishda xatolik")
      }

      setResult(data)
      
      // Confetti — agar sog'lom o'simlik aniqlansa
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

  // Drag & drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragging(false)
    const files = e.dataTransfer.files
    if (files && files.length > 0) {
      handleFile(files[0])
    }
  }

  const confidence = result?.confidence ? Math.round(result.confidence * 100) : 0

  return (
    <div className="page">
      {/* Confetti */}
      {showConfetti && (
        <div className="confetti-container">
          {Array.from({ length: 50 }).map((_, i) => {
            const colors = ['#86efac', '#fbbf24', '#3d8c40', '#f59e0b', '#4caf50']
            const color = colors[i % colors.length]
            const left = Math.random() * 100
            const delay = Math.random() * 0.5
            const duration = 2 + Math.random() * 1.5
            return (
              <div
                key={i}
                className="confetti-piece"
                style={{
                  left: `${left}%`,
                  background: color,
                  animationDelay: `${delay}s`,
                  animationDuration: `${duration}s`,
                  transform: `rotate(${Math.random() * 360}deg)`,
                }}
              />
            )
          })}
        </div>
      )}

      {!image && (
        <>
          <div className="diag-hero">
            <h2>Bargni surat <em>oling</em></h2>
            <p>AI 50+ kasallikni o'zbek tilida aniqlaydi</p>

            <div style={{ display: 'flex', gap: 14, marginTop: 18, position: 'relative' }}>
              <div>
                <div style={{
                  fontFamily: 'var(--serif)',
                  fontSize: 28,
                  fontWeight: 700,
                  color: 'var(--sprout)',
                  lineHeight: 1,
                  letterSpacing: '-0.5px',
                }}>AI</div>
                <div style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 9.5,
                  letterSpacing: 1,
                  color: 'rgba(245,240,232,0.5)',
                  marginTop: 4,
                  textTransform: 'uppercase',
                }}>Smart AI</div>
              </div>
              <div style={{ width: 1, background: 'rgba(245,240,232,0.15)', margin: '0 6px' }}></div>
              <div>
                <div style={{
                  fontFamily: 'var(--serif)',
                  fontSize: 28,
                  fontWeight: 700,
                  color: 'var(--sprout)',
                  lineHeight: 1,
                  letterSpacing: '-0.5px',
                }}>50+</div>
                <div style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 9.5,
                  letterSpacing: 1,
                  color: 'rgba(245,240,232,0.5)',
                  marginTop: 4,
                  textTransform: 'uppercase',
                }}>Kasalliklar</div>
              </div>
              <div style={{ width: 1, background: 'rgba(245,240,232,0.15)', margin: '0 6px' }}></div>
              <div>
                <div style={{
                  fontFamily: 'var(--serif)',
                  fontSize: 28,
                  fontWeight: 700,
                  color: 'var(--sprout)',
                  lineHeight: 1,
                  letterSpacing: '-0.5px',
                }}>O'Z</div>
                <div style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 9.5,
                  letterSpacing: 1,
                  color: 'rgba(245,240,232,0.5)',
                  marginTop: 4,
                  textTransform: 'uppercase',
                }}>Til</div>
              </div>
            </div>
          </div>

          <div
            ref={dropZoneRef}
            className={'upload-zone' + (dragging ? ' dragging' : '')}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="uz-icon">📸</div>
            <div style={{
              fontFamily: 'var(--serif)',
              fontSize: 19,
              fontWeight: 600,
              color: 'var(--soil)',
              marginBottom: 4,
              letterSpacing: '-0.3px',
            }}>
              {dragging ? 'Suratni qo\'yib yuboring' : 'Suratni yuklang'}
            </div>
            <div style={{ fontSize: 13, color: '#7a6850', marginBottom: 18, fontFamily: 'var(--serif)', fontStyle: 'italic' }}>
              yoki kameradan oling
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                className="btn btn-primary"
                onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click() }}
              >
                📁 Galereyadan
              </button>
              <button
                className="btn btn-soil"
                onClick={(e) => { e.stopPropagation(); cameraInputRef.current?.click() }}
              >
                📷 Kameradan
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            />
          </div>

          <div className="editorial-rule">
            <span className="editorial-rule-text">Qaysi o'simlik?</span>
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 10,
            marginBottom: 16,
          }}>
            {SAMPLES.map((s, i) => (
              <div
                key={i}
                style={{
                  background: 'var(--paper)',
                  border: '1px solid rgba(26,18,8,0.07)',
                  borderRadius: 14,
                  padding: '14px 8px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                  cursor: 'pointer',
                  transition: 'all 0.3s cubic-bezier(0.2,0.7,0.2,1)',
                  animation: `fadeIn 0.4s ${0.05 * i}s both`,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'translateY(-3px)'
                  e.currentTarget.style.boxShadow = '0 8px 20px rgba(26,18,8,0.08)'
                  e.currentTarget.style.borderColor = 'rgba(45,106,47,0.2)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)'
                  e.currentTarget.style.boxShadow = 'none'
                  e.currentTarget.style.borderColor = 'rgba(26,18,8,0.07)'
                }}
              >
                <div style={{ fontSize: 28 }}>{s.emoji}</div>
                <div style={{
                  fontSize: 11,
                  color: 'var(--soil)',
                  fontWeight: 500,
                  fontFamily: 'var(--mono)',
                  letterSpacing: 0.5,
                  textTransform: 'uppercase',
                }}>{s.label}</div>
              </div>
            ))}
          </div>
        </>
      )}

      {image && (
        <>
          <div className="diag-result" style={{ marginBottom: 14 }}>
            <div className={analyzing ? 'scanning-img' : ''}>
              <img src={image} alt="Tahlil uchun" className="dr-img" />
            </div>
          </div>

          {analyzing && (
            <div style={{
              textAlign: 'center',
              padding: '30px 20px',
              background: 'linear-gradient(135deg, var(--soil), var(--earth))',
              borderRadius: 20,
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
                background: 'radial-gradient(circle, rgba(134,239,172,0.3) 0%, transparent 60%)',
                filter: 'blur(30px)',
                animation: 'floaty 4s ease-in-out infinite',
              }}></div>
              <div className="spinner-lg" style={{ margin: '0 auto 14px', borderTopColor: 'var(--sprout)' }}></div>
              <div style={{
                fontFamily: 'var(--serif)',
                fontSize: 18,
                fontWeight: 600,
                marginBottom: 4,
                position: 'relative',
              }}>AI tahlil qilmoqda...</div>
              <div style={{
                fontFamily: 'var(--serif)',
                fontStyle: 'italic',
                fontSize: 13,
                color: 'rgba(245,240,232,0.7)',
                position: 'relative',
              }}>
                Smart AI suratni o'rganmoqda
              </div>
            </div>
          )}

          {result && !analyzing && (
            <div className="diag-result">
              {result.is_plant === false ? (
                <div className="dr-body" style={{ textAlign: 'center', padding: 30 }}>
                  <div style={{ fontSize: 56, marginBottom: 14 }}>🌿</div>
                  <div style={{ fontFamily: 'var(--serif)', fontSize: 19, fontWeight: 600, color: 'var(--soil)', marginBottom: 8 }}>
                    O'simlik topilmadi
                  </div>
                  <div style={{ fontSize: 13.5, color: '#7a6850', marginBottom: 18, lineHeight: 1.5 }}>
                    {cleanText(result.description || '') || 'Iltimos, barg yoki o\'simlik suratini yuklang'}
                  </div>
                  <button className="btn btn-primary" onClick={reset}>
                    🔄 Boshqa surat yuklash
                  </button>
                </div>
              ) : (
                <div className="dr-body">
                  {result.is_healthy ? (
                    <>
                      <div style={{
                        background: 'linear-gradient(135deg, rgba(45,106,47,0.1), rgba(45,106,47,0.03))',
                        border: '1px solid rgba(45,106,47,0.2)',
                        borderRadius: 14,
                        padding: 16,
                        textAlign: 'center',
                        marginBottom: 16,
                      }}>
                        <div style={{ fontSize: 40, marginBottom: 8 }}>✅</div>
                        <div className="dr-name" style={{ color: 'var(--leaf)' }}>O'simlik sog'lom!</div>
                        <div style={{ fontSize: 13, color: '#5a4a35', marginTop: 6 }}>
                          {result.plant_type && `${result.plant_type} — `}belgilangan kasallik aniqlanmadi
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="dr-name">{result.disease_name}</div>
                      {result.disease_sci && <div className="dr-sci">{result.disease_sci}</div>}

                      {result.confidence !== undefined && (
                        <div className="dr-conf">
                          <div className="dr-conf-bar">
                            <div className="dr-conf-fill" style={{ width: `${confidence}%` }}></div>
                          </div>
                          <div className="dr-conf-val">{confidence}%</div>
                        </div>
                      )}
                    </>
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
                    <button className="btn btn-ghost" style={{ flex: 1 }} onClick={reset}>
                      🔄 Yangi tahlil
                    </button>
                    <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => window.location.href = '/agronom'}>
                      💬 AI dan so'rash
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="alert alert-danger">
              <div className="alert-icon">⚠️</div>
              <div style={{ flex: 1 }}>
                <div className="alert-title">Xatolik</div>
                <div className="alert-text">{error}</div>
              </div>
            </div>
          )}

          {error && (
            <button className="btn btn-soil btn-block" onClick={reset}>
              🔄 Qaytadan urinish
            </button>
          )}
        </>
      )}
    </div>
  )
}

          {/* Result */}
          {result && !analyzing && (
            <div className="diag-result" style={{ animation:'slideUpStrong 0.5s both' }}>
              {result.is_plant === false ? (
                <div className="dr-body" style={{ textAlign:'center', padding:30 }}>
                  <div style={{ fontSize:56, marginBottom:14 }}>🌿</div>
                  <div style={{ fontFamily:'var(--serif)', fontSize:19, fontWeight:600, color:'var(--soil)', marginBottom:8 }}>O'simlik topilmadi</div>
                  <div style={{ fontSize:13.5, color:'#7a6850', marginBottom:18, lineHeight:1.5 }}>
                    {cleanText(result.description||'')||"Iltimos, barg yoki o'simlik suratini yuklang"}
                  </div>
                  <button className="btn btn-primary" onClick={reset}>🔄 Boshqa surat yuklash</button>
                </div>
              ) : (
                <div className="dr-body">
                  {result.is_healthy ? (
                    <div style={{
                      background:'linear-gradient(135deg,rgba(45,106,47,0.12),rgba(45,106,47,0.04))',
                      border:'1px solid rgba(45,106,47,0.25)',
                      borderRadius:16, padding:20, textAlign:'center', marginBottom:16,
                    }}>
                      <div style={{ fontSize:48, marginBottom:10, animation:'floaty 2s ease-in-out infinite' }}>✅</div>
                      <div className="dr-name" style={{ color:'var(--leaf)' }}>O'simlik sog'lom!</div>
                      <div style={{ fontSize:13, color:'#5a4a35', marginTop:6 }}>
                        {result.plant_type && `${result.plant_type} — `}kasallik aniqlanmadi
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="dr-name">{result.disease_name}</div>
                      {result.disease_sci && <div className="dr-sci">{result.disease_sci}</div>}
                      {result.severity && (() => {
                        const sev = SEVERITY_CONFIG[result.severity]
                        return (
                          <div style={{
                            display:'inline-flex', alignItems:'center', gap:6,
                            background:sev.bg, border:`1px solid ${sev.border}`,
                            color:sev.color, padding:'5px 12px', borderRadius:8,
                            fontSize:12, fontWeight:700, fontFamily:'var(--mono)',
                            letterSpacing:0.5, marginBottom:14,
                          }}>{sev.icon} {sev.label}</div>
                        )
                      })()}
                      {result.confidence !== undefined && (
                        <div className="dr-conf">
                          <div className="dr-conf-bar"><div className="dr-conf-fill" style={{ width:`${confidence}%` }} /></div>
                          <div className="dr-conf-val">{confidence}%</div>
                        </div>
                      )}
                    </>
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
                      {result.treatment.map((t,i) => (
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
                        <ul style={{ paddingLeft:18, margin:0 }}>
                          {result.prevention.map((p,i) => <li key={i} style={{ marginBottom:4 }}>{cleanText(p)}</li>)}
                        </ul>
                      </div>
                    </div>
                  )}
                  <div style={{ display:'flex', gap:8, marginTop:16 }}>
                    <button className="btn btn-ghost" style={{ flex:1 }} onClick={reset}>🔄 Yangi tahlil</button>
                    <button className="btn btn-primary" style={{ flex:1 }} onClick={() => window.location.href='/agronom'}>💬 AI dan so'rash</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <>
              <div className="alert alert-danger">
                <div className="alert-icon">⚠️</div>
                <div style={{ flex:1 }}>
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
