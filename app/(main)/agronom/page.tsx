'use client'

import { Suspense, useState, useEffect, useRef } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useLanguage } from '@/lib/i18n'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

const SUGGESTIONS = [
  'Pomidor barglari sariqaribdi',
  'Hosildorlikni +35% qanday oshirish mumkin?',
  "Paxtaga qachon sug'orish kerak?",
  "Xorazmda tuproq sho'rlanishiga nima qilish kerak?",
  "Sholi kasalliklaridan qanday saqlanish?",
  "O'g'it qancha berish kerak?",
]

const CROP_FILTERS = [
  { id: '', label: 'Hammasi' },
  { id: 'pomidor', label: '🍅 Pomidor' },
  { id: 'paxta', label: '☁️ Paxta' },
  { id: 'sholi', label: '🍚 Sholi' },
  { id: "bug'doy", label: "🌾 Bug'doy" },
  { id: 'qovun', label: '🍈 Qovun' },
]

const GREETING: ChatMessage = {
  role: 'assistant',
  content:
    "Assalomu alaykum! Men Smart Agro AI — sizning AI agronomingiz. Pomidor, paxta, sholi, bug'doy, sabzavotlar — qaysi ekin bo'yicha yordam kerak?",
}

function AgronomChatInner() {
  const searchParams = useSearchParams()
  const supabase = createClient()
  const { lang, t } = useLanguage()
  const [messages, setMessages] = useState<ChatMessage[]>([{ role: 'assistant', content: t.agronom.greeting }])
  const [input, setInput] = useState('')
  const [crop, setCrop] = useState('')
  const [loading, setLoading] = useState(false)
  const [recording, setRecording] = useState(false)
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const recognitionRef = useRef<any>(null)
  const initialQueryHandled = useRef(false)

  useEffect(() => {
    ;(async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data } = await supabase
          .from('chat_messages')
          .select('role, content')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(20)
        if (data && data.length > 0) {
          const ordered = [...data].reverse().map((m: any) => ({
            role: m.role === 'assistant' ? ('assistant' as const) : ('user' as const),
            content: m.content,
          }))
          setMessages([GREETING, ...ordered])
        }
      }

      const q = searchParams.get('q')
      if (q && !initialQueryHandled.current) {
        initialQueryHandled.current = true
        setInput(q)
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [messages, loading])

  const cleanMarkdown = (text: string): string => {
    return text
      .replace(/^#{1,6}\s+(.+)$/gm, '$1')
      .replace(/^\s*\|.*\|\s*$/gm, '')
      .replace(/^\s*-{3,}\s*$/gm, '')
      .replace(/^\s*[-*+]\s+/gm, '• ')
      .replace(/`{1,3}([^`]+)`{1,3}/g, '$1')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  }

  const speakMessage = (text: string, idx: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    if (speakingIdx === idx) {
      setSpeakingIdx(null)
      return
    }
    const clean = cleanMarkdown(text).replace(/\*\*/g, '')
    const utter = new SpeechSynthesisUtterance(clean)
    utter.lang = 'uz-UZ'
    utter.rate = 0.96
    utter.onend = () => setSpeakingIdx(null)
    utter.onerror = () => setSpeakingIdx(null)
    setSpeakingIdx(idx)
    window.speechSynthesis.speak(utter)
  }

  const send = async (text?: string) => {
    const userText = (text || input).trim()
    if (!userText || loading) return

    setInput('')
    const newMessages: ChatMessage[] = [...messages, { role: 'user', content: userText }]
    setMessages(newMessages)
    setLoading(true)

    try {
      const response = await fetch('/api/agronom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newMessages, crop, lang }),
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || "AI bilan bog'lanishda xatolik")
      }

      setMessages([...newMessages, { role: 'assistant', content: data.text }])
    } catch (err: any) {
      setMessages([
        ...newMessages,
        {
          role: 'assistant',
          content: `Kechirasiz, xatolik: ${err.message}. Qaytadan urinib ko'ring.`,
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  const toggleVoice = () => {
    if (recording) {
      recognitionRef.current?.stop()
      return
    }
    if (typeof window === 'undefined') return
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRecognition) {
      alert("Ovozli kiritish brauzeringizda qo'llab-quvvatlanmaydi")
      return
    }

    const rec = new SpeechRecognition()
    rec.lang = 'uz-UZ'
    rec.continuous = false
    rec.interimResults = false

    rec.onresult = (e: any) => {
      const transcript = e.results[0][0].transcript
      setInput(transcript)
      setRecording(false)
    }
    rec.onerror = () => setRecording(false)
    rec.onend = () => setRecording(false)

    rec.start()
    setRecording(true)
    recognitionRef.current = rec
  }

  const clearView = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    setSpeakingIdx(null)
    setMessages([GREETING])
  }

  const renderMsg = (m: ChatMessage, i: number) => {
    if (m.role === 'user') {
      return <div key={i} className="msg msg-user">{m.content}</div>
    }

    const cleaned = cleanMarkdown(m.content)
    const paragraphs = cleaned.split(/\n\n+/)

    return (
      <div key={i} className="msg msg-ai">
        {paragraphs.map((para, pi) => {
          const parts = para.split(/(\*\*[^*]+\*\*)/g)
          return (
            <p key={pi}>
              {parts.map((p, j) => {
                if (p.startsWith('**')) return <b key={j}>{p.slice(2, -2)}</b>
                return p.split('\n').map((line, k) => (
                  <span key={`${j}-${k}`}>
                    {k > 0 && <br />}
                    {line}
                  </span>
                ))
              })}
            </p>
          )
        })}
        <button
          type="button"
          onClick={() => speakMessage(m.content, i)}
          style={{
            marginTop: 6,
            background: 'rgba(45,106,47,0.08)',
            border: 'none',
            borderRadius: 6,
            padding: '3px 8px',
            fontSize: 10.5,
            fontWeight: 600,
            color: 'var(--leaf)',
            cursor: 'pointer',
          }}
        >
          {speakingIdx === i ? t.agronom.stopListen : t.agronom.listen}
        </button>
      </div>
    )
  }

  return (
    <div className="page">
      <div style={{
        background: 'linear-gradient(135deg, #061b12 0%, #0f4c3a 100%)',
        borderRadius: 18,
        padding: '14px 18px',
        color: '#fff',
        marginTop: 4,
        marginBottom: 8,
        position: 'relative',
        overflow: 'hidden',
        boxShadow: '0 8px 24px rgba(6,27,18,0.14)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        <div>
          <div style={{
            fontFamily: 'var(--serif)',
            fontSize: 20,
            fontWeight: 700,
            letterSpacing: '-0.4px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}>
            <span style={{ fontSize: 21 }}>🌱</span>
            {t.agronom.titlePrefix} <span style={{ color: 'var(--sprout)' }}>{t.agronom.titleAccent}</span>
          </div>
          <div style={{ fontSize: 12, color: 'rgba(248,250,252,0.75)', marginTop: 2 }}>
            {t.agronom.subtitle}
          </div>
        </div>
        <button
          type="button"
          onClick={clearView}
          style={{
            background: 'rgba(255,255,255,0.12)',
            color: '#fff',
            border: 'none',
            borderRadius: 9,
            padding: '7px 11px',
            fontSize: 11.5,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          🗑️ {t.agronom.clear}
        </button>
      </div>

      {/* Crop context selector */}
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 8, scrollbarWidth: 'none' }}>
        {CROP_FILTERS.map((cf) => (
          <button
            key={cf.id}
            onClick={() => setCrop(cf.id)}
            style={{
              flexShrink: 0,
              padding: '5px 11px',
              borderRadius: 9,
              border: 'none',
              background: crop === cf.id ? 'var(--leaf)' : 'rgba(26,18,8,0.06)',
              color: crop === cf.id ? '#fff' : 'var(--soil)',
              fontSize: 11.5,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {cf.label}
          </button>
        ))}
      </div>

      <div className="chat-shell">
        <div className="chat-list" ref={listRef}>
          {messages.map(renderMsg)}
          {loading && (
            <div className="msg-typing">
              <span></span>
              <span></span>
              <span></span>
            </div>
          )}
        </div>

        {messages.length <= 2 && !loading && (
          <div className="chat-suggest">
            {SUGGESTIONS.map((s, i) => (
              <button key={i} className="chat-suggest-pill" onClick={() => send(s)}>
                {s}
              </button>
            ))}
          </div>
        )}

        <div className="chat-input">
          <input
            ref={inputRef}
            type="text"
            placeholder={t.agronom.placeholder}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
            disabled={loading}
          />
          <button
            className={'ci-btn ci-mic' + (recording ? ' recording' : '')}
            onClick={toggleVoice}
            disabled={loading}
            aria-label="Ovozli kiritish"
          >
            🎙️
          </button>
          <button
            className="ci-btn"
            onClick={() => send()}
            disabled={loading || !input.trim()}
            aria-label="Yuborish"
          >
            →
          </button>
        </div>
      </div>
    </div>
  )
}

export default function AgronomPage() {
  return (
    <Suspense fallback={<div className="page" style={{ textAlign: 'center', padding: 60 }}><div className="spinner-lg spinner" style={{ margin: '0 auto' }}></div></div>}>
      <AgronomChatInner />
    </Suspense>
  )
}
