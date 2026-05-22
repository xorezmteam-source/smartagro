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
      {/* Hero header with real farm photo */}
      <div style={{
        borderRadius: 20,
        overflow: 'hidden',
        marginTop: 16,
        marginBottom: 4,
        position: 'relative',
        height: 140,
        animation: 'slideUpStrong 0.5s both',
      }}>
        <img
          src="https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=1200&q=90"
          alt="Agronom"
          style={{ width:'100%', height:'100%', objectFit:'cover', objectPosition:'center 35%' }}
        />
        <div style={{
          position:'absolute', inset:0,
          background:'linear-gradient(135deg, rgba(5,15,5,0.9) 0%, rgba(10,30,10,0.75) 60%, rgba(20,60,15,0.6) 100%)',
        }} />
        <div style={{ position:'absolute', inset:0, padding:'18px 20px', display:'flex', flexDirection:'column', justifyContent:'center' }}>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <div style={{
              width:40, height:40, borderRadius:12,
              background:'linear-gradient(135deg,rgba(134,239,172,0.2),rgba(45,106,47,0.3))',
              border:'1px solid rgba(134,239,172,0.3)',
              display:'flex', alignItems:'center', justifyContent:'center', fontSize:20,
              boxShadow:'0 4px 16px rgba(45,106,47,0.3)',
            }}>🌱</div>
            <div>
              <div style={{ fontFamily:'var(--serif)', fontSize:22, fontWeight:700, color:'#fff', letterSpacing:'-0.5px', lineHeight:1 }}>
                AI <span style={{ fontStyle:'italic', color:'var(--sprout)', fontWeight:500 }}>Agronom</span>
              </div>
              <div style={{ fontFamily:'var(--mono)', fontSize:9.5, letterSpacing:1.5, color:'rgba(245,240,232,0.5)', marginTop:3, textTransform:'uppercase' }}>
                24/7 · O'zbek tilida · Bepul
              </div>
            </div>
          </div>
          <div style={{ fontFamily:'var(--serif)', fontStyle:'italic', fontSize:12.5, color:'rgba(245,240,232,0.65)', marginTop:8 }}>
            Kasallik, sug'orish, o'g'it, zararkunanda — hamma savolga javob
          </div>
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
