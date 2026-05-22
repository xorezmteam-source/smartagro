'use client'

import { useState, useEffect, useRef } from 'react'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

const SUGGESTIONS = [
  'Pomidor barglari sariqaribdi',
  "Paxtaga qachon sug'orish kerak?",
  'Bug\'doy qachon ekiladi?',
  "O'g'it qancha berish kerak?",
  'Zararkunandadan qanday qutulish?',
]

export default function AgronomPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [recording, setRecording] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const recognitionRef = useRef<any>(null)

  useEffect(() => {
    // Welcome message
    setMessages([{
      role: 'assistant',
      content: 'Assalomu alaykum! Men Smart Agro AI — sizning AI agronomingiz. Pomidor, paxta, bug\'doy, sabzavotlar — qaysi ekin bo\'yicha yordam kerak?',
    }])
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
        body: JSON.stringify({ messages: newMessages }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'AI bilan bog\'lanishda xatolik')
      }

      setMessages([...newMessages, { role: 'assistant', content: data.text }])
    } catch (err: any) {
      setMessages([...newMessages, {
        role: 'assistant',
        content: `Kechirasiz, xatolik: ${err.message}. Qaytadan urinib ko'ring.`
      }])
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
      </div>
    )
  }

  return (
    <div className="page">
      {/* Editorial header */}
      <div style={{
        background: 'linear-gradient(135deg, var(--soil) 0%, var(--earth) 100%)',
        borderRadius: 20,
        padding: '18px 20px',
        color: 'var(--cream)',
        marginTop: 16,
        marginBottom: 4,
        position: 'relative',
        overflow: 'hidden',
        boxShadow: '0 8px 28px rgba(26,18,8,0.15)',
      }}>
        <div style={{
          position: 'absolute',
          top: -20, right: -20,
          width: 120, height: 120,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(134,239,172,0.25) 0%, transparent 60%)',
          filter: 'blur(20px)',
          animation: 'floaty 5s ease-in-out infinite',
        }}></div>
        <div style={{
          fontFamily: 'var(--serif)',
          fontSize: 22,
          fontWeight: 700,
          letterSpacing: '-0.5px',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}>
          <span style={{ fontSize: 24 }}>🌱</span>
          AI <span style={{ fontStyle: 'italic', color: 'var(--sprout)', fontWeight: 500 }}>Agronom</span>
        </div>
        <div style={{
          fontFamily: 'var(--serif)',
          fontStyle: 'italic',
          fontSize: 13,
          color: 'rgba(245,240,232,0.7)',
          marginTop: 2,
          position: 'relative',
        }}>
          O'zbek tilida — kasallik, sug'orish, o'g'it haqida so'rang
        </div>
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

        {messages.length <= 1 && !loading && (
          <div className="chat-suggest">
            {SUGGESTIONS.map((s, i) => (
              <button
                key={i}
                className="chat-suggest-pill"
                onClick={() => send(s)}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <div className="chat-input">
          <input
            ref={inputRef}
            type="text"
            placeholder="Savolingizni yozing yoki ovozli so'rang..."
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
