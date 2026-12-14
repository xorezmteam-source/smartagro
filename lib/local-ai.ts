import ragEmbeddings from '@/data/rag_ollama_embeddings.json'

// ============================================================
// SMART AGRO AI — 100% O'ZIMIZNIKI KO'P TUGUNLI OLLAMA & AI KENGASHI (MoA)
// Tashqi tijorat API kalitlarisiz ishlaydi!
// 1. Ko'p tugunli Ollama Klasteri (OLLAMA_CLUSTER_URLS / OLLAMA_API_BASE)
// 2. AI Kengashi (Mixture-of-Agents): bir nechta modellar maslahatlashib bitta javob chiqaradi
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

const PREFERRED_CHAT_MODELS = [
  'qwen3:32b',
  'qwen2.5:32b-instruct-q4_K_M',
  'qwen2.5:32b',
  'deepseek-r1:32b',
  'qwen2.5:14b-instruct-q4_K_M',
  'deepseek-r1:14b',
  'qwen3:14b',
  'gemma3:12b',
  'qwen3:8b',
  'smartagro-ai',
  'qwen3:4b-instruct',
]

export function getOllamaClusterUrls(): string[] {
  const rawList = [
    ...(process.env.OLLAMA_CLUSTER_URLS || '').split(','),
    process.env.OLLAMA_API_BASE || 'http://127.0.0.1:11434',
  ]
    .map((u) => u.trim().replace(/\/$/, ''))
    .filter(Boolean)

  const unique = Array.from(new Set(rawList))
  // Vercel serverless ichidan 127.0.0.1 ga ulanib bo'lmaydi
  if (process.env.VERCEL) {
    return unique.filter((u) => !u.includes('127.0.0.1') && !u.includes('localhost'))
  }
  return unique
}

export function getOllamaConfig() {
  const clusterUrls = getOllamaClusterUrls()
  const baseUrl = clusterUrls[0] || (process.env.OLLAMA_API_BASE || 'http://127.0.0.1:11434').replace(/\/$/, '')
  const chatModel = process.env.SMARTAGRO_MODEL_NAME || process.env.OLLAMA_MODEL || 'smartagro-ai'
  const fallbackModel = process.env.OLLAMA_FALLBACK_MODEL || 'qwen3:4b-instruct'
  const embedModel = process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text'
  const visionModel = process.env.OLLAMA_VISION_MODEL || 'smartagro-vision'
  const openAiCompatBase = (process.env.LLM_API_BASE || '').replace(/\/$/, '')
  const openAiCompatModel = process.env.LLM_MODEL || 'Qwen/Qwen2.5-32B-Instruct'
  const openAiCompatKey = process.env.LLM_API_KEY || ''

  return {
    baseUrl,
    clusterUrls,
    chatModel,
    fallbackModel,
    embedModel,
    visionModel,
    openAiCompatBase,
    openAiCompatModel,
    openAiCompatKey,
  }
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
  const { clusterUrls, embedModel } = getOllamaConfig()
  for (const nodeUrl of clusterUrls) {
    try {
      const res = await fetch(`${nodeUrl}/api/embed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: embedModel, input: [`search_query: ${query}`] }),
        signal: AbortSignal.timeout(3500),
      })
      if (!res.ok) continue
      const json = await res.json()
      const qVec: number[] | undefined = json?.embeddings?.[0]
      if (!Array.isArray(qVec)) continue

      return EMBEDDED_DOCS.map((doc) => ({
        doc,
        score: cosineSimilarity(qVec, doc.embedding),
      }))
        .sort((a, b) => b.score - a.score)
        .slice(0, topK)
        .map((x) => x.doc)
    } catch {
      // try next node
    }
  }
  return []
}

async function listNodeModels(nodeUrl: string): Promise<string[]> {
  try {
    const res = await fetch(`${nodeUrl}/api/tags`, { signal: AbortSignal.timeout(2500) })
    if (!res.ok) return []
    const json = await res.json()
    return Array.isArray(json?.models) ? json.models.map((m: any) => String(m.name || '')) : []
  } catch {
    return []
  }
}

async function queryOllamaNode(
  nodeUrl: string,
  model: string,
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
  timeoutMs: number
): Promise<string | null> {
  try {
    const res = await fetch(`${nodeUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        options: {
          temperature: 0.35,
          repeat_penalty: 1.18,
          repeat_last_n: 128,
          num_predict: 420,
        },
        messages,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!res.ok) return null
    const data = await res.json()
    return data?.message?.content?.trim() || null
  } catch {
    return null
  }
}

/**
 * AI Kengashi (Mixture-of-Agents):
 * - O'zingizning vLLM yoki bir nechta Ollama server tugunlaridagi modellarni birlashtiradi
 * - 2+ kuchli model topilsa: Fitopatolog + Agro-Stratege parallel fikr yuritadi, Sintezator yagona xulosa beradi
 * - Faqat 1 ta model bo'lsa: tezkor to'g'ridan-to'g'ri javob beradi
 */
export async function chatWithOwnAI(
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
  timeoutMs = 55000
): Promise<{ text: string; model: string } | null> {
  const {
    clusterUrls,
    chatModel,
    fallbackModel,
    openAiCompatBase,
    openAiCompatModel,
    openAiCompatKey,
  } = getOllamaConfig()

  // 1. O'zimizning Self-Hosted vLLM / RunPod / Pod serveri (API kalitsiz ham ishlaydi)
  if (openAiCompatBase) {
    try {
      const res = await fetch(`${openAiCompatBase}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(openAiCompatKey ? { Authorization: `Bearer ${openAiCompatKey}` } : {}),
        },
        body: JSON.stringify({
          model: openAiCompatModel,
          messages,
          temperature: 0.35,
          max_tokens: 550,
        }),
        signal: AbortSignal.timeout(35000),
      })
      if (res.ok) {
        const data = await res.json()
        const text = data?.choices?.[0]?.message?.content?.trim()
        if (text) return { text, model: `self-vllm:${openAiCompatModel}` }
      }
    } catch {
      // Fall through to Ollama Cluster
    }
  }

  if (clusterUrls.length === 0) return null

  // 2. Klasterdagi barcha jonli Ollama tugunlari va mavjud modellarni aniqlash
  const discovered: { nodeUrl: string; model: string }[] = []
  await Promise.all(
    clusterUrls.map(async (nodeUrl) => {
      const tags = await listNodeModels(nodeUrl)
      if (tags.length === 0) return
      const picked = PREFERRED_CHAT_MODELS.filter((m) =>
        tags.some((t) => t === m || t.startsWith(`${m}:`) || t.split(':')[0] === m.split(':')[0])
      )
      if (picked.length > 0) {
        discovered.push({ nodeUrl, model: picked[0] })
        if (picked[1]) discovered.push({ nodeUrl, model: picked[1] })
      } else {
        discovered.push({ nodeUrl, model: chatModel })
      }
    })
  )

  // Agar bir nechta tugun yoki bir nechta kuchli model Kengashga tayyor bo'lsa (MoA Debate)
  const useCouncil =
    discovered.length >= 2 &&
    (clusterUrls.length >= 2 || process.env.ENABLE_AI_COUNCIL === 'true')

  if (useCouncil) {
    const exp1 = discovered[0]
    const exp2 = discovered[1]
    const sysMsg = messages.find((m) => m.role === 'system')?.content || ''
    const restMsgs = messages.filter((m) => m.role !== 'system')
    const lastUser = restMsgs[restMsgs.length - 1]?.content || ''

    const [ans1, ans2] = await Promise.all([
      queryOllamaNode(
        exp1.nodeUrl,
        exp1.model,
        [
          {
            role: 'system',
            content: `${sysMsg}\n\n[ROL: 1-EKSPERT FITOPATOLOG] Ekin kasalligi, tuproq va aniq biologik sababni tahlil qiling.`,
          },
          ...restMsgs,
        ],
        Math.min(28000, timeoutMs)
      ),
      queryOllamaNode(
        exp2.nodeUrl,
        exp2.model,
        [
          {
            role: 'system',
            content: `${sysMsg}\n\n[ROL: 2-EKSPERT AGRO-STRATEGE] Davo dozalari, hosildorlikni +35% oshirish va iqtisodiy/bozor yechimini bering.`,
          },
          ...restMsgs,
        ],
        Math.min(28000, timeoutMs)
      ),
    ])

    if (ans1 && ans2) {
      const synth = await queryOllamaNode(
        exp1.nodeUrl,
        exp1.model,
        [
          {
            role: 'system',
            content:
              "Siz SmartAgro Bosh Agronom Sintezatorisiz. Ikkita ekspert fikrini solishtiring, xatolarni olib tashlang va foydalanuvchi savoliga BITTA mukammal, lo'nda va amaliy javob bering.",
          },
          {
            role: 'user',
            content: `Savol: ${lastUser}\n\n--- 1-Ekspert (${exp1.model}) ---\n${ans1}\n\n--- 2-Ekspert (${exp2.model}) ---\n${ans2}\n\nYakuniy birlashgan javobni yozing:`,
          },
        ],
        Math.min(25000, timeoutMs)
      )
      if (synth) {
        return { text: synth, model: `council(${exp1.model}+${exp2.model})` }
      }
      return { text: `${ans1}\n\n${ans2}`, model: `council-merge(${exp1.model}+${exp2.model})` }
    }
    if (ans1) return { text: ans1, model: exp1.model }
    if (ans2) return { text: ans2, model: exp2.model }
  }

  // 3. Standart bitta kuchli Ollama tuguni orqali javob
  const tryTargets =
    discovered.length > 0
      ? discovered
      : clusterUrls.flatMap((nodeUrl) => [
          { nodeUrl, model: chatModel },
          ...(fallbackModel !== chatModel ? [{ nodeUrl, model: fallbackModel }] : []),
        ])

  for (const target of tryTargets) {
    const text = await queryOllamaNode(target.nodeUrl, target.model, messages, timeoutMs)
    if (text) return { text, model: target.model }
  }

  return null
}
