'use client'

import { useEffect, useState } from 'react'

let toastSetter: ((msg: string | null) => void) | null = null

export function showToast(message: string) {
  if (toastSetter) toastSetter(message)
}

export default function Toast() {
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    toastSetter = setMsg
    return () => { toastSetter = null }
  }, [])

  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(null), 2800)
    return () => clearTimeout(t)
  }, [msg])

  if (!msg) return null
  return <div className="toast">{msg}</div>
}
