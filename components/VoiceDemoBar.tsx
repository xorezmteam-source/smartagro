'use client'

import { useState, useRef, useEffect } from 'react'

const DEMO_SCRIPT = [
  {
    title: '1 · SmartAgro Vision AI',
    text: "Assalomu alaykum! Men Smart Agro AI. Kasallangan barg suratini yuklasangiz, surat 70 kilobaytgacha siqilib, o'zimizning lokal Vision AI modelimiz kasallik va aniq dori dozasini darhol aniqlaydi.",
  },
  {
    title: '2 · Hosildorlikni +35% Oshirish',
    text: "Har bir tashxisdan so'ng sizga NPK o'g'it normasi, tomchilatib sug'orish jadvali va hosilni 35 foizgacha oshirish bo'yicha shaxsiy agro-reja taqdim etiladi.",
  },
  {
    title: '3 · Sentinel-2 NDVI va Xorazm Rejimi',
    text: "Copernicus sun'iy yo'ldoshi dalangizning NDVI xaritasini chizadi, Xorazm rejimi esa tuproq sho'rlanishiga qarab kuzgi sho'r yuvish normasini hisoblab beradi.",
  },
]

function playSoftChime(freq = 528) {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, ctx.currentTime)
    gain.gain.setValueAtTime(0.06, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.35)
  } catch {
    // ignore if audio context blocked
  }
}

export default function VoiceDemoBar({ compact = false }: { compact?: boolean }) {
  const [playing, setPlaying] = useState(false)
  const [stepIdx, setStepIdx] = useState(0)
  const [listening, setListening] = useState(false)
  const [voiceReply, setVoiceReply] = useState<string | null>(null)
  const timerRef = useRef<any>(null)
  const activeRef = useRef(false)

  useEffect(() => {
    return () => {
      activeRef.current = false
      clearTimeout(timerRef.current)
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  const speakStep = (idx: number) => {
    if (!activeRef.current || idx >= DEMO_SCRIPT.length) {
      activeRef.current = false
      setPlaying(false)
      setStepIdx(0)
      return
    }
    setStepIdx(idx)
    playSoftChime(440 + idx * 88)
    const item = DEMO_SCRIPT[idx]
    const startedAt = Date.now()

    const scheduleNext = (minWaitMs = 5200) => {
      const elapsed = Date.now() - startedAt
      const delay = Math.max(400, minWaitMs - elapsed)
      clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => {
        if (activeRef.current) speakStep(idx + 1)
      }, delay)
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel()
        const utter = new SpeechSynthesisUtterance(item.text)
        const voices = window.speechSynthesis.getVoices?.() || []
        const uzOrTrVoice =
          voices.find((v) => v.lang.toLowerCase().startsWith('uz')) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('tr')) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('ru'))
        if (uzOrTrVoice) utter.voice = uzOrTrVoice
        utter.lang = uzOrTrVoice?.lang || 'uz-UZ'
        utter.rate = 0.98
        utter.onend = () => {
          if (!activeRef.current) return
          // If browser TTS silently ended immediately (<1.5s), still display narration & waveform for 5.2s
          scheduleNext(Date.now() - startedAt < 1500 ? 5200 : 350)
        }
        utter.onerror = () => {
          if (activeRef.current) scheduleNext(5200)
        }
        window.speechSynthesis.speak(utter)
        // Safety max advance timer
        timerRef.current = setTimeout(() => {
          if (activeRef.current) speakStep(idx + 1)
        }, 12000)
      } catch {
        scheduleNext(5200)
      }
    } else {
      scheduleNext(5200)
    }
  }

  const togglePlay = () => {
    if (playing) {
      activeRef.current = false
      clearTimeout(timerRef.current)
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
      setPlaying(false)
      return
    }
    activeRef.current = true
    setPlaying(true)
    setVoiceReply(null)
    speakStep(0)
  }

  const askByVoice = () => {
    if (typeof window === 'undefined') return
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) {
      playSoftChime(587)
      setVoiceReply("Brauzeringizda jonli mikrofon (Web Speech API) yoqilmagan — lekin AI ovozli taqdimotni ▶ tugmasi orqali tinglashingiz mumkin!")
      return
    }
    const rec = new SR()
    rec.lang = 'uz-UZ'
    rec.interimResults = false
    setListening(true)
    rec.onresult = (e: any) => {
      const heard = e.results?.[0]?.[0]?.transcript || ''
      setListening(false)
      const q = heard.toLowerCase()
      let ans = `"${heard}" — SmartAgro AI tavsiyasi: Pomidor va paxtada barg dog'lariga qarshi Ridomil Gold 2.5 g/L va tonggi tomchilatib sug'orish hosilni +30% oshiradi.`
      if (q.includes('sholi') || q.includes("sho'r") || q.includes('xorazm')) {
        ans = `"${heard}" — Xorazm sho'r tuprog'ida EC > 4 bo'lsa, kuzgi 3000 m³/ga sho'r yuvish va sholiga Tiovit Jet 4-6 kg/ga qo'llang.`
      }
      setVoiceReply(ans)
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel()
        const u = new SpeechSynthesisUtterance(ans)
        u.lang = 'uz-UZ'
        window.speechSynthesis.speak(u)
      }
    }
    rec.onerror = () => setListening(false)
    rec.onend = () => setListening(false)
    rec.start()
  }

  return (
    <div className="voice-demo-bar" style={compact ? { padding: '12px 14px' } : undefined}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 220 }}>
          <button
            type="button"
            onClick={togglePlay}
            className={`voice-play-btn ${playing ? 'playing' : ''}`}
            aria-label={playing ? "Ovozli demoni to'xtatish" : 'Ovozli demoni boshlash'}
          >
            {playing ? '⏹' : '▶'}
          </button>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontFamily: 'var(--mono)', fontSize: 10, fontWeight: 700, color: '#6ee7b7', letterSpacing: 1 }}>
                {playing ? `JONLI OVOZ · ${DEMO_SCRIPT[stepIdx].title}` : 'AI OVOZLI TAQDIMOT (DEMO)'}
              </span>
            </div>
            <div style={{ fontSize: 12.5, color: 'rgba(248,250,252,0.86)', marginTop: 3, lineHeight: 1.4 }}>
              {voiceReply || (playing ? DEMO_SCRIPT[stepIdx].text : "SmartAgro AI imkoniyatlarini o'zbekcha ovozda eshiting yoki savol bering")}
            </div>
          </div>
        </div>

        {/* Animated 14-bar Waveform + Mic button */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className={`voice-wave ${playing || listening ? 'active' : ''}`} aria-hidden="true">
            {Array.from({ length: 14 }).map((_, i) => (
              <span key={i} style={{ animationDelay: `${(i * 0.08).toFixed(2)}s` }} />
            ))}
          </div>
          <button
            type="button"
            onClick={askByVoice}
            className={'btn btn-sm ' + (listening ? 'btn-danger' : 'btn-ghost')}
            style={{
              background: listening ? undefined : 'rgba(255,255,255,0.1)',
              color: '#fff',
              border: '1px solid rgba(110,231,183,0.28)',
              whiteSpace: 'nowrap',
            }}
          >
            {listening ? '🎙️ Eshitilmoqda...' : '🎙️ Ovozli Savol'}
          </button>
        </div>
      </div>
    </div>
  )
}
