import ragEmbeddings from '@/data/rag_ollama_embeddings.json'

// ============================================================
// SMART AGRO AI — SELF-OWNED AI CORE (Open-Source LLM + Ollama + RAG)
// 1.ixtiyoriy OpenAI-mos self-hosted GPU endpoint (masalan vLLM/RunPod Qwen2.5-32B)
// 2. O'zimizning Ollama modeli (smartagro-ai -> qwen3:4b-instruct)
// 3. Semantic Vector Search (nomic-embed-text)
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
  const openAiCompatBase = (process.env.LLM_API_BASE || '').replace(/\/$/, '')
  const openAiCompatModel = process.env.LLM_MODEL || 'Qwen/Qwen2.5-32B-Instruct'
  const openAiCompatVisionModel = process.env.LLM_VISION_MODEL || ''
  const openAiCompatKey = process.env.LLM_API_KEY || ''
  return {
    baseUrl,
    chatModel,
    fallbackModel,
    embedModel,
    visionModel,
    openAiCompatBase,
    openAiCompatModel,
    openAiCompatVisionModel,
    openAiCompatKey,
  }
}

export interface OpenWeightEndpoint {
  name: string
  baseUrl: string
  apiKey: string
  chatModel: string
  visionModel?: string
}

/** Noutbuk kuchsiz bo'lganda $0 evaziga bulutdagi ochiq-vaznli (open-weight) GPU serverlarga ulanish navbati */
export function resolveCloudOpenWeightEndpoints(): OpenWeightEndpoint[] {
  const cfg = getOllamaConfig()
  const list: OpenWeightEndpoint[] = []

  if (cfg.openAiCompatBase) {
    list.push({
      name: 'custom-gpu-llm',
      baseUrl: cfg.openAiCompatBase,
      apiKey: cfg.openAiCompatKey,
      chatModel: cfg.openAiCompatModel,
      visionModel: cfg.openAiCompatVisionModel || undefined,
    })
  }
  if (process.env.GROQ_API_KEY) {
    list.push({
      name: 'groq-open-weight',
      baseUrl: 'https://api.groq.com/openai/v1',
      apiKey: process.env.GROQ_API_KEY,
      chatModel: process.env.GROQ_CHAT_MODEL || 'llama-3.3-70b-versatile',
      visionModel: process.env.GROQ_VISION_MODEL || 'meta-llama/llama-4-scout-17b-16e-instruct',
    })
  }
  if (process.env.HF_TOKEN) {
    list.push({
      name: 'hf-router',
      baseUrl: 'https://router.huggingface.co/v1',
      apiKey: process.env.HF_TOKEN,
      chatModel: process.env.HF_CHAT_MODEL || 'Qwen/Qwen2.5-72B-Instruct',
      visionModel: process.env.HF_VISION_MODEL || 'Qwen/Qwen2.5-VL-7B-Instruct',
    })
  }
  if (process.env.OPENROUTER_API_KEY) {
    list.push({
      name: 'openrouter-free',
      baseUrl: 'https://openrouter.ai/api/v1',
      apiKey: process.env.OPENROUTER_API_KEY,
      chatModel: process.env.OPENROUTER_CHAT_MODEL || 'meta-llama/llama-3.3-70b-instruct:free',
    })
  }
  return list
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
  timeoutMs = 55000
): Promise<{ text: string; model: string } | null> {
  const { baseUrl, chatModel, fallbackModel } = getOllamaConfig()

  // 1. Bulutdagi ochiq-vaznli (open-weight 32B/70B/72B) GPU endpointlar (vLLM / RunPod / Groq / HF Router / OpenRouter)
  for (const ep of resolveCloudOpenWeightEndpoints()) {
    try {
      const res = await fetch(`${ep.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(ep.apiKey ? { Authorization: `Bearer ${ep.apiKey}` } : {}),
        },
        body: JSON.stringify({
          model: ep.chatModel,
          messages,
          temperature: 0.35,
          max_tokens: 550,
        }),
        signal: AbortSignal.timeout(25000),
      })
      if (res.ok) {
        const data = await res.json()
        const text = data?.choices?.[0]?.message?.content?.trim()
        if (text) return { text, model: `${ep.name}:${ep.chatModel}` }
      }
    } catch {
      // Keyingi cloud yoki Ollama manbasiga o'tish
    }
  }

  // 2. O'zimizning Ollama modelimiz (smartagro-ai -> qwen3:4b-instruct)
  const candidates = chatModel === fallbackModel ? [chatModel] : [chatModel, fallbackModel]

  for (const model of candidates) {
    try {
      const res = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          stream: false,
          options: {
            temperature: 0.35,
            repeat_penalty: 1.18,
            repeat_last_n: 128,
            num_predict: 380,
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
