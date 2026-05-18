'use client'

import { useState, useRef, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { L } from '@/lib/constants'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export default function AgronomPage() {
  const [history, setHistory] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [thinking, setThinking] = useState(false)
  const [recording, setRecording] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const recogRef = useRef<any>(null)

  // Load chat history
  useEffect(() => {
    const supabase = createClient()
    supabase
      .from('chat_messages')
      .select('role, content')
      .order('created_at', { ascending: true })
      .limit(30)
      .then(({ data }) => {
        if (data && data.length > 0) {
          setHistory(data as ChatMessage[])
        }
      })
  }, [])

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [history, thinking])

  // Setup speech recognition
  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) return
    const recog = new SR()
    recog.lang = 'uz-UZ'
    recog.interimResults = false
    recog.continuous = false
    recog.onresult = (e: any) => {
      const t = e.results[0][0].transcript
      setInput(t)
      setRecording(false)
    }
    recog.onerror = () => setRecording(false)
    recog.onend = () => setRecording(false)
    recogRef.current = recog
  }, [])

  const startVoice = () => {
    if (!recogRef.current) {
      alert(L.micUnavail)
      return
    }
    try {
      try { recogRef.current.start() }
      catch {
        recogRef.current.lang = 'ru-RU'
        recogRef.current.start()
      }
      setRecording(true)
    } catch {
      setRecording(false)
    }
  }

  const stopVoice = () => {
    try { recogRef.current?.stop() } catch {}
    setRecording(false)
  }

  const send = async (textOverride?: string) => {
    const text = (textOverride || input).trim()
    if (!text || thinking) return

    const newHistory: ChatMessage[] = [...history, { role: 'user', content: text }]
    setHistory(newHistory)
    setInput('')
    setThinking(true)

    try {
      const res = await fetch('/api/agronom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newHistory }),
      })
      const data = await res.json()
      
      if (!res.ok) {
        setHistory([...newHistory, { role: 'assistant', content: 'Kechirasiz, xatolik: ' + (data.error || "noma'lum") }])
      } else {
        setHistory([...newHistory, { role: 'assistant', content: data.text }])
        // Try to read short responses aloud
        if (data.text && data.text.length < 300 && 'speechSynthesis' in window) {
          const u = new SpeechSynthesisUtterance(data.text)
          u.lang = 'uz-UZ'
          u.rate = 0.92
          window.speechSynthesis.speak(u)
        }
      }
    } catch (e) {
      setHistory([...newHistory, { role: 'assistant', content: "Internet bilan bog'lanish xatoligi. Qaytadan urinib ko'ring." }])
    } finally {
      setThinking(false)
    }
  }

  const cleanMarkdown = (text: string): string => {
    return text
      .replace(/^#{1,6}\s+(.+)$/gm, '$1')        // ##/### sarlavhalarni olib tashlash, mazmun qoladi
      .replace(/^\s*\|.*\|\s*$/gm, '')           // jadval qatorlari
      .replace(/^\s*-{3,}\s*$/gm, '')             // --- chiziqlar
      .replace(/^\s*[-*+]\s+/gm, '• ')           // - * + ro'yxat → •
      .replace(/`{1,3}([^`]+)`{1,3}/g, '$1')     // `code` belgilarini olib tashlash
      .replace(/\n{3,}/g, '\n\n')                 // ko'p bo'sh qatorlarni 2 ga qisqartirish
      .trim()
  }

  const renderMsg = (m: ChatMessage, i: number) => {
    if (m.role === 'user') {
      return <div key={i} className="msg msg-user">{m.content}</div>
    }
    
    const cleaned = cleanMarkdown(m.content)
    
    // Paragraflarni \n\n bo'yicha ajratish
    const paragraphs = cleaned.split(/\n\n+/)
    
    return (
      <div key={i} className="msg msg-ai">
        {paragraphs.map((para, pi) => {
          // Har bir paragrafda **bold**ni topish
          const parts = para.split(/(\*\*[^*]+\*\*)/g)
          return (
            <p key={pi} style={{ margin: pi > 0 ? '8px 0 0' : '0' }}>
              {parts.map((p, j) => {
                if (p.startsWith('**')) return <b key={j}>{p.slice(2, -2)}</b>
                // \n ni <br/> ga o'tkazish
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
      <div className="diag-hero" style={{ padding: '18px 20px', marginBottom: 0 }}>
        <h2 style={{ fontSize: 20 }}>🌱 AI Agronom</h2>
        <p style={{ fontSize: 12 }}>O'zbek tilida — kasallik, sug'orish, o'g'it haqida so'rang</p>
      </div>

      <div className="chat-shell">
        <div className="chat-list" ref={listRef}>
          {history.length === 0 && (
            <div className="msg msg-ai">{L.chatGreeting}</div>
          )}
          {history.map(renderMsg)}
          {thinking && (
            <div className="msg-typing">
              <span></span><span></span><span></span>
            </div>
          )}
        </div>

        {history.length < 2 && (
          <div className="chat-suggest">
            {L.suggestions.map((s, i) => (
              <button key={i} className="chat-suggest-pill" onClick={() => send(s)}>{s}</button>
            ))}
          </div>
        )}

        <div className="chat-input">
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') send() }}
            placeholder={recording ? L.listenStart : L.chatPlaceholder}
            disabled={recording}
          />
          <button
            className={'ci-btn ci-mic' + (recording ? ' recording' : '')}
            onClick={recording ? stopVoice : startVoice}
            aria-label="Ovoz"
          >🎙️</button>
          <button className="ci-btn" onClick={() => send()} disabled={!input.trim() || thinking}>
            {thinking ? <div className="spinner"></div> : <span>→</span>}
          </button>
        </div>
      </div>
    </div>
  )
}
