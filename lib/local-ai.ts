import ragEmbeddings from '@/data/rag_ollama_embeddings.json'

// ============================================================
// SMART AGRO AI — SELF-OWNED OLLAMA CORE + LOCAL VECTOR RAG
// Tashqi pullik AI API (Claude/OpenAI/Groq) talab qilmaydi!
// ============================================================

export interface EmbeddedChunk {
  slug: string
  title_uz: string
  crop: string
  region: string
  summary_uz: string
  source_name: string
  embedding: number[]
}

const EMBEDDED_DOCS: EmbeddedChunk[] = Array.isArray(ragEmbeddings) ? (ragEmbeddings as EmbeddedChunk[]) : []

export function getOllamaConfig() {
  const baseUrl = (process.env.OLLAMA_API_BASE || 'http://127.0.0.1:11434').replace(/\/$/, '')
  const chatModel = process.env.SMARTAGRO_MODEL_NAME || process.env.OLLAMA_MODEL || 'smartagro-ai'
  const fallbackModel = process.env.OLLAMA_FALLBACK_MODEL || 'qwen3:4b-instruct'
  const embedModel = process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text'
  const visionModel = process.env.OLLAMA_VISION_MODEL || 'smartagro-vision'
  return { baseUrl, chatModel, fallbackModel, embedModel, visionModel }
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0
  let na = 0
  let nb = 0
  const len = Math.min(a.length, b.length)
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-12)
}

export async function semanticSearchOllama(query: string, topK = 4): Promise<EmbeddedChunk[]> {
  if (EMBEDDED_DOCS.length === 0) return []
  const { baseUrl, embedModel } = getOllamaConfig()
  try {
    const res = await fetch(`${baseUrl}/api/embed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: embedModel, input: [`search_query: ${query}`] }),
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) return []
    const json = await res.json()
    const qVec: number[] | undefined = json?.embeddings?.[0]
    if (!Array.isArray(qVec)) return []

    return EMBEDDED_DOCS.map((doc) => ({
      doc,
      score: cosineSimilarity(qVec, doc.embedding),
    }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
      .map((x) => x.doc)
  } catch {
    return []
  }
}

export async function chatWithOwnAI(
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
  timeoutMs = 60000
): Promise<{ text: string; model: string } | null> {
  const { baseUrl, chatModel, fallbackModel } = getOllamaConfig()
  const candidates = chatModel === fallbackModel ? [chatModel] : [chatModel, fallbackModel, 'qwen2.5-coder:3b']

  for (const model of candidates) {
    try {
      const res = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          stream: false,
          options: {
            temperature: 0.4,
            repeat_penalty: 1.18,
            repeat_last_n: 128,
            num_predict: 350,
          },
          messages,
        }),
        signal: AbortSignal.timeout(timeoutMs),
      })
      if (!res.ok) continue
      const data = await res.json()
      const text = data?.message?.content?.trim()
      if (text) {
        return { text, model }
      }
    } catch {
      // Try next local model or fall back gracefully
    }
  }
  return null
}
