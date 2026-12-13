'use client'

import { useState, useEffect } from 'react'
import { showToast } from '@/components/Toast'

interface FeedbackRow {
  id: string
  crop?: string | null
  predicted_disease?: string | null
  is_correct: boolean
  correct_disease?: string | null
  region?: string | null
  source?: string | null
  verified_by_agronom?: boolean | null
  agronom_note?: string | null
  created_at: string
}

export default function AgronomAdminPage() {
  const [rows, setRows] = useState<FeedbackRow[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'wrong' | 'verified'>('wrong')
  const [edits, setEdits] = useState<Record<string, { disease: string; note: string }>>({})
  const [savingId, setSavingId] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/feedback')
      const json = await res.json()
      if (Array.isArray(json.rows)) {
        setRows(json.rows)
        const init: Record<string, { disease: string; note: string }> = {}
        json.rows.forEach((r: FeedbackRow) => {
          init[r.id] = {
            disease: r.correct_disease || r.predicted_disease || '',
            note: r.agronom_note || '',
          }
        })
        setEdits(init)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const verifyRow = async (row: FeedbackRow) => {
    setSavingId(row.id)
    try {
      const cur = edits[row.id] || { disease: row.correct_disease || row.predicted_disease || '', note: '' }
      const res = await fetch('/api/admin/feedback', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: row.id,
          correct_disease: cur.disease.trim(),
          agronom_note: cur.note.trim(),
          verified_by_agronom: true,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Saqlashda xato')
      setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, ...json.row } : r)))
      showToast("Agronom tasdiqladi ✅ — double-training datasetiga tayyor!")
    } catch (err: any) {
      showToast(err.message)
    } finally {
      setSavingId(null)
    }
  }

  const exportJsonl = () => {
    const verified = rows.filter((r) => r.verified_by_agronom || !r.is_correct)
    const lines = verified.map((r) =>
      JSON.stringify({
        instruction: `${r.region || 'Xorazm'} hududida ${r.crop || 'ekin'} barglarida ${r.correct_disease || r.predicted_disease} belgilari bo'lsa qanday tashxis va davo qo'llanadi?`,
        input: r.predicted_disease ? `AI taxmini: ${r.predicted_disease}` : '',
        output: `Tasdiqlangan tashxis: ${r.correct_disease || r.predicted_disease}. ${r.agronom_note || 'Agronom tomonidan tasdiqlangan.'}`,
        source: 'agronom_admin_verified',
        topic: 'feedback_correction',
      })
    )
    const blob = new Blob([lines.join('\n') + '\n'], { type: 'application/jsonl' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'xorazm_double_train_verified.jsonl'
    a.click()
    URL.revokeObjectURL(url)
    showToast(`${verified.length} ta namuna JSONL eksport qilindi`)
  }

  const filtered = rows.filter((r) => {
    if (filter === 'wrong') return !r.is_correct && !r.verified_by_agronom
    if (filter === 'verified') return Boolean(r.verified_by_agronom)
    return true
  })

  return (
    <div className="page">
      <div className="diag-hero" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div className="live-pill" style={{ marginBottom: 8 }}>
            <span className="live-dot" />
            TOHIR · AGRONOM TASDIQLASH PANELI
          </div>
          <h2>Double-Training <em>Nazorati</em></h2>
          <p>Fermerlar &quot;Yo&apos;q, xato&quot; degan tashxislarni tekshiring va AI modelni qayta o&apos;qitish datasetini tayyorlang</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={exportJsonl} disabled={rows.length === 0}>
          ⬇️ JSONL Yuklash ({rows.filter((r) => r.verified_by_agronom || !r.is_correct).length})
        </button>
      </div>

      <div className="market-tabs" style={{ maxWidth: 460 }}>
        <button type="button" className={'mt-tab' + (filter === 'wrong' ? ' active' : '')} onClick={() => setFilter('wrong')}>
          ⚠️ Xato xabarlar ({rows.filter((r) => !r.is_correct && !r.verified_by_agronom).length})
        </button>
        <button type="button" className={'mt-tab' + (filter === 'verified' ? ' active' : '')} onClick={() => setFilter('verified')}>
          ✅ Tasdiqlangan ({rows.filter((r) => r.verified_by_agronom).length})
        </button>
        <button type="button" className={'mt-tab' + (filter === 'all' ? ' active' : '')} onClick={() => setFilter('all')}>
          Barchasi ({rows.length})
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 48 }}><div className="spinner-lg spinner" style={{ margin: '0 auto' }} /></div>
      ) : filtered.length === 0 ? (
        <div className="alert alert-success">
          <div className="alert-icon">🌿</div>
          <div>
            <div className="alert-title">Hozircha tasdiqlash kutilayotgan yozuv yo&apos;q</div>
            <div className="alert-text">Fermerlar Tashxis sahifasida fikr yuborganda ular shu yerda paydo bo&apos;ladi.</div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: 12 }}>
          {filtered.map((r) => (
            <div key={r.id} className="task-card" style={{ display: 'block', cursor: 'default' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span className={'chip ' + (r.verified_by_agronom ? 'chip-green' : r.is_correct ? 'chip-sky' : 'chip-rust')}>
                  {r.verified_by_agronom ? 'Tasdiqlangan' : r.is_correct ? "To'g'ri" : 'Xato belgilangan'}
                </span>
                <span style={{ fontSize: 11, color: 'var(--clay)', fontFamily: 'var(--mono)' }}>
                  {r.region || "O'zbekiston"} · {r.crop || 'Ekin'}
                </span>
              </div>

              <div style={{ fontSize: 13, color: 'var(--bark)', marginBottom: 8 }}>
                AI taxmini: <b>{r.predicted_disease || "Noma'lum"}</b>
              </div>

              <div style={{ marginBottom: 8 }}>
                <label className="input-label">To&apos;g&apos;ri kasallik nomi</label>
                <input
                  className="input"
                  value={edits[r.id]?.disease || ''}
                  onChange={(e) =>
                    setEdits((prev) => ({
                      ...prev,
                      [r.id]: { ...prev[r.id], disease: e.target.value, note: prev[r.id]?.note || '' },
                    }))
                  }
                />
              </div>

              <div style={{ marginBottom: 10 }}>
                <label className="input-label">Agronom izohi / doza</label>
                <input
                  className="input"
                  placeholder="Masalan: Ridomil Gold 2.5 g/L, 7 kun oraliq"
                  value={edits[r.id]?.note || ''}
                  onChange={(e) =>
                    setEdits((prev) => ({
                      ...prev,
                      [r.id]: { ...prev[r.id], disease: prev[r.id]?.disease || '', note: e.target.value },
                    }))
                  }
                />
              </div>

              <button
                type="button"
                className="btn btn-primary btn-sm btn-block"
                onClick={() => verifyRow(r)}
                disabled={savingId === r.id}
              >
                {savingId === r.id ? 'Saqlanmoqda...' : '✅ Tasdiqlash (Datasetga qo‘shish)'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
