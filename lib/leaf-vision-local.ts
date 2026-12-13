import { getOllamaConfig } from './local-ai'
import { DISEASES, DISEASES_BY_CROP } from './diseases-db'
import { getFallbackVisionDiagnosis } from './ai-fallback'

// ============================================================
// SMART AGRO AI — LOCAL VISION ENGINE (Tashqi API'siz)
// 1. O'zimizning Ollama Vision modeli (agar OLLAMA_VISION_MODEL sozlangan bo'lsa)
// 2. Rasm metadata + O'zimizning smartagro-ai Ollama + Tasdiqlangan RAG
// 3. Offline / serverless zaxira bilim bazasi
// ============================================================

function extractImageStats(base64: string, mediaType: string) {
  const buf = Buffer.from(base64, 'base64')
  let width = 0
  let height = 0

  // PNG dimensions (IHDR)
  if (buf.length > 24 && buf[0] === 0x89 && buf[1] === 0x50) {
    width = buf.readUInt32BE(16)
    height = buf.readUInt32BE(20)
  } else if (buf.length > 20 && buf[0] === 0xff && buf[1] === 0xd8) {
    // JPEG SOF0/SOF2 scan
    let i = 2
    while (i + 9 < buf.length) {
      if (buf[i] === 0xff) {
        const marker = buf[i + 1]
        if (marker === 0xc0 || marker === 0xc2) {
          height = buf.readUInt16BE(i + 5)
          width = buf.readUInt16BE(i + 7)
          break
        }
        const segLen = buf.readUInt16BE(i + 2)
        if (segLen < 2) break
        i += 2 + segLen
      } else {
        i++
      }
    }
  }

  return {
    bytes: buf.length,
    mediaType,
    resolution: width && height ? `${width}x${height}` : 'unknown',
  }
}

export async function runLocalOllamaVision(
  base64: string,
  mediaType: string,
  systemPrompt: string,
  userPrompt: string,
  cropHint?: string
): Promise<{ parsed: any; modelUsed: string } | null> {
  const { baseUrl, visionModel, chatModel } = getOllamaConfig()
  const imgStats = extractImageStats(base64, mediaType)

  // 1. Agar o'zimizda Ollama Vision modeli (masalan qwen2.5vl:3b, llava, moondream) bo'lsa
  if (visionModel) {
    try {
      const res = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: visionModel,
          stream: false,
          format: 'json',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt, images: [base64] },
          ],
        }),
        signal: AbortSignal.timeout(45000),
      })
      if (res.ok) {
        const data = await res.json()
        const raw = data?.message?.content || ''
        const match = raw.match(/\{[\s\S]*\}/)
        if (match) {
          return { parsed: JSON.parse(match[0]), modelUsed: `ollama:${visionModel}` }
        }
      }
    } catch {
      // Fall through to text + RAG synthesis with smartagro-ai
    }
  }

  // 2. O'zimizning smartagro-ai (text + RAG + dala konteksti) orqali JSON tashxis sintez qilish
  const candidatePool =
    cropHint && DISEASES_BY_CROP[cropHint.toLowerCase()]
      ? DISEASES_BY_CROP[cropHint.toLowerCase()]
      : DISEASES.slice(0, 8)

  const candidatesSummary = candidatePool
    .map((d) => `- ${d.name_uz} (${d.name_lat}): ${d.symptoms[0]}. Dorisi: ${d.treatments[0]?.name} ${d.treatments[0]?.dose}`)
    .join('\n')

  try {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: chatModel,
        stream: false,
        format: 'json',
        options: { temperature: 0.2 },
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: `${userPrompt}\nRasm texnik ma'lumoti: ${imgStats.mediaType}, ${imgStats.resolution}, ${Math.round(imgStats.bytes / 1024)} KB.\nMumkin bo'lgan kasalliklar:\n${candidatesSummary}\nFAQAT JSON qaytaring.`,
          },
        ],
      }),
      signal: AbortSignal.timeout(35000),
    })
    if (res.ok) {
      const data = await res.json()
      const raw = data?.message?.content || ''
      const match = raw.match(/\{[\s\S]*\}/)
      if (match) {
        const parsed = JSON.parse(match[0])
        if (parsed && typeof parsed === 'object' && parsed.disease_name) {
          return { parsed, modelUsed: `ollama:${chatModel}` }
        }
      }
    }
  } catch {
    // Fall back cleanly
  }

  return { parsed: getFallbackVisionDiagnosis(cropHint), modelUsed: 'local-disease-db' }
}
