'use client'

import { useState, useEffect, useRef } from 'react'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

const SUGGESTIONS = [
  'Pomidor barglari sariqaribdi',
  "Paxtaga qachon sug'orish kerak?",
  "Bug'doy qachon ekiladi?",
  "O'g'it qancha berish kerak?",
  'Zararkunandadan qanday qutulish?',
]

export default function AgronomPage() {
  const [messages,  setMessages]  = useState<ChatMessage[]>([])
  const [input,     setInput]     = useState('')
  const [loading,   setLoading]   = useState(false)
  const [recording, setRecording] = useState(false)
  const listRef      = useRef<HTMLDivElement>(null)
  const inputRef     = useRef<HTMLInputElement>(null)
  const recognitionRef = useRef<any>(null)

  useEffect(() => {
    setMessages([{
      role: 'assistant',
      content: "Assalomu alaykum! Men Smart Agro AI — sizning AI agronomingiz. Pomidor, paxta, bug'doy, sabzavotlar — qaysi ekin bo'yicha yordam kerak?",
    }])
  }, [])

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [messages, loading])

  const cleanMarkdown = (text: string) =>
    text
      .replace(/^#{1,6}\s+(.+)$/gm, '$1')
      .replace(/^\s*\|.*\|\s*$/gm, '')
      .replace(/^\s*-{3,}\s*$/gm, '')
      .replace(/^\s*[-*+]\s+/gm, '• ')
      .replace(/`{1,3}([^`]+)`{1,3}/g, '$1')
      .replace(/\n{3,}/g, '\n\n')
      .trim()

  const send = async (text?: string) => {
    const userText = (text || input).trim()
    if (!userText || loading) return
    setInput('')
    const newMessages: ChatMessage[] = [...messages, { role: 'user', content: userText }]
    setMessages(newMessages)
    setLoading(true)
    try {
      const res  = await fetch('/api/agronom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newMessages }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "AI bilan bog'lanishda xatolik")
      setMessages([...newMessages, { role: 'assistant', content: data.text }])
    } catch (err: any) {
      setMessages([...newMessages, { role: 'assistant', content: `Kechirasiz, xatolik: ${err.message}. Qaytadan urinib ko'ring.` }])
    } finally {
      setLoading(false)
    }
  }

  const toggleVoice = () => {
    if (recording) { recognitionRef.current?.stop(); return }
    if (typeof window === 'undefined') return
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) { alert("Ovozli kiritish qo'llab-quvvatlanmaydi"); return }
    const rec = new SR()
    rec.lang = 'uz-UZ'; rec.continuous = false; rec.interimResults = false
    rec.onresult = (e: any) => { setInput(e.results[0][0].transcript); setRecording(false) }
    rec.onerror = () => setRecording(false)
    rec.onend   = () => setRecording(false)
    rec.start(); setRecording(true); recognitionRef.current = rec
  }

  const renderMsg = (m: ChatMessage, i: number) => {
    if (m.role === 'user') return <div key={i} className="msg msg-user">{m.content}</div>
    const cleaned    = cleanMarkdown(m.content)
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
                  <span key={`${j}-${k}`}>{k > 0 && <br />}{line}</span>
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
      {/* Hero — real agronomist/farm photo */}
      <div style={{
        borderRadius: 20, overflow: 'hidden', marginTop: 16, marginBottom: 4,
        position: 'relative', height: 160, animation: 'slideUpStrong 0.5s both',
        boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
      }}>
        <img
          src="https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=1400&q=90"
          alt="Agronomist in field"
          style={{ width:'100%', height:'100%', objectFit:'cover', objectPosition:'center 30%' }}
        />
        <div style={{ position:'absolute', inset:0, background:'linear-gradient(160deg,rgba(5,15,5,0.88) 0%,rgba(10,30,10,0.72) 55%,rgba(20,55,15,0.45) 100%)' }} />
        <div style={{ position:'absolute', inset:0, padding:'20px 20px', display:'flex', flexDirection:'column', justifyContent:'flex-end' }}>
          <div style={{ fontFamily:'var(--mono)', fontSize:9.5, letterSpacing:2, color:'var(--sprout)', textTransform:'uppercase', marginBottom:5 }}>
            🌱 AI Agronom
          </div>
          <div style={{ fontFamily:'var(--serif)', fontSize:24, fontWeight:700, color:'#fff', letterSpacing:'-0.5px', lineHeight:1.1 }}>
            Har qanday savolga — <em style={{ color:'var(--sprout)', fontWeight:500 }}>javob</em>
          </div>
          <div style={{ display:'flex', gap:12, marginTop:10 }}>
            {[['24/7','Doim tayyor'],['O\'Z','Til'],['AI','Kuchli']].map(([v,l],i) => (
              <div key={i} style={{ display:'flex', alignItems:'center', gap:6 }}>
                {i > 0 && <div style={{ width:1, height:22, background:'rgba(245,240,232,0.15)' }} />}
                <div>
                  <div style={{ fontFamily:'var(--serif)', fontSize:16, fontWeight:700, color:'var(--sprout)', lineHeight:1 }}>{v}</div>
                  <div style={{ fontFamily:'var(--mono)', fontSize:8.5, letterSpacing:0.8, color:'rgba(245,240,232,0.4)', marginTop:1, textTransform:'uppercase' }}>{l}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="chat-shell">
        <div className="chat-list" ref={listRef}>
          {messages.map(renderMsg)}
          {loading && (
            <div className="msg-typing"><span /><span /><span /></div>
          )}
        </div>

        {messages.length <= 1 && !loading && (
          <div className="chat-suggest">
            {SUGGESTIONS.map((s, i) => (
              <button key={i} className="chat-suggest-pill" onClick={() => send(s)}>{s}</button>
            ))}
          </div>
        )}

        <div className="chat-input">
          <input
            ref={inputRef}
            type="text"
            placeholder="Savolingizni yozing yoki ovozli so'rang..."
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && send()}
            disabled={loading}
          />
          <button
            className={'ci-btn ci-mic' + (recording ? ' recording' : '')}
            onClick={toggleVoice}
            disabled={loading}
            aria-label="Ovozli kiritish"
          >🎙️</button>
          <button
            className="ci-btn"
            onClick={() => send()}
            disabled={loading || !input.trim()}
            aria-label="Yuborish"
          >→</button>
        </div>
      </div>
    </div>
  )
}
