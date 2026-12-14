import { getOllamaConfig, resolveCloudOpenWeightEndpoints, semanticSearchOllama } from './local-ai'
import { DISEASES, DISEASES_BY_CROP, Disease } from './diseases-db'
import { getFallbackVisionDiagnosis } from './ai-fallback'

// ============================================================
// SMART AGRO AI — REAL LOCAL VISION + RAG HYBRID ENGINE
// 1. smartagro-vision (qwen3-vl:2b-instruct) rasm piksellarini o'qiydi
// 2. Natija O'zbekiston tasdiqlangan RAG + DISEASES bazasi bilan boyitiladi
// 3. Offline / serverless muhitda ham aniq normalizatsiyalangan JSON qaytaradi
// ============================================================

const CONDITION_TO_DISEASE_ID: Record<string, string> = {
  late_blight: 'pomidor-kech-doglanish',
  early_blight: 'pomidor-qongir-doglanish',
  powdery_mildew: 'uzum-kulrang-chirish',
  bacterial_spot: 'pomidor-qongir-doglanish',
  rust: 'bugdoy-sariq-zang',
  aphids_mites: 'paxta-shira',
  salinity_burn: 'sholi-pirikularioz',
}

function normalizeTreatment(raw: any, fallbackTreatments: { name: string; method: string }[]) {
  if (Array.isArray(raw)) {
    const cleaned = raw
      .map((item) => {
        if (typeof item === 'string') return { name: 'Tavsiya', method: item }
        if (item && typeof item === 'object') {
          return {
            name: String(item.name || item.drug || 'Preparat'),
            method: String(item.method || item.dose || "Ko'rsatma bo'yicha qo'llang"),
          }
        }
        return null
      })
      .filter(Boolean) as { name: string; method: string }[]
    if (cleaned.length > 0) return cleaned
  }
  if (typeof raw === 'string' && raw.trim()) {
    return [{ name: 'Agronom tavsiyasi', method: raw.trim() }]
  }
  return fallbackTreatments
}

function normalizeStringArray(raw: any, fallbackArr: string[]): string[] {
  if (Array.isArray(raw)) {
    const cleaned = raw.map((x) => String(x || '').trim()).filter(Boolean)
    if (cleaned.length > 0) return cleaned
  }
  if (typeof raw === 'string' && raw.trim()) return [raw.trim()]
  return fallbackArr
}

function matchDiseaseFromVision(
  condition: string,
  findings: string,
  cropHint?: string,
  plantType?: string
): Disease {
  const mappedId = CONDITION_TO_DISEASE_ID[condition]
  if (mappedId) {
    const exact = DISEASES.find((d) => d.id === mappedId)
    if (exact) return exact
  }
  const cropKey = (cropHint || plantType || '').toLowerCase()
  const cropMap: Record<string, string> = {
    tomato: 'pomidor',
    cotton: 'paxta',
    rice: 'sholi',
    wheat: "bug'doy",
    melon: 'qovun',
    potato: 'kartoshka',
    grape: 'uzum',
  }
  const uzCrop = cropMap[cropKey] || cropKey
  if (uzCrop && DISEASES_BY_CROP[uzCrop]?.length) {
    const low = findings.toLowerCase()
    const match = DISEASES_BY_CROP[uzCrop].find((d) =>
      d.symptoms.some((s) => low.includes(s.split(' ')[0].toLowerCase()))
    )
    return match || DISEASES_BY_CROP[uzCrop][0]
  }
  return DISEASES[0]
}

export async function runLocalOllamaVision(
  base64: string,
  mediaType: string,
  systemPrompt: string,
  userPrompt: string,
  cropHint?: string
): Promise<{ parsed: any; modelUsed: string } | null> {
  const { baseUrl, visionModel, chatModel } = getOllamaConfig()
  const fastApiUrl = (process.env.FASTAPI_VISION_URL || '').replace(/\/$/, '')

  // 0. Dedicated EfficientNetB0 FastAPI servisi (Railway / HF Spaces / Colab)
  if (fastApiUrl) {
    try {
      const bytes = Buffer.from(base64, 'base64')
      const form = new FormData()
      form.append('file', new Blob([bytes], { type: mediaType || 'image/jpeg' }), 'leaf.jpg')
      const res = await fetch(`${fastApiUrl}/predict`, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(12000),
      })
      if (res.ok) {
        const pred = await res.json()
        const plantType = String(pred.plant_type || cropHint || "o'simlik")
        const conf = typeof pred.confidence === 'number' ? pred.confidence : 0.92
        const isUncertain = Boolean(pred.is_uncertain) || conf < 0.7
        if (isUncertain) {
          return {
            parsed: {
              is_plant: true,
              is_uncertain: true,
              plant_type: plantType,
              is_healthy: false,
              disease_name: 'Aniq emas — qayta suratga oling',
              disease_sci: pred.suspected_name_uz ? `Taxmin: ${pred.suspected_name_uz}` : '',
              severity: 'low',
              confidence: conf,
              description:
                pred.message_uz ||
                `Ishonch darajasi ${Math.round(conf * 100)}% (<70%). Noto'g'ri dori tavsiya qilmaslik uchun bargni yorug' joyda, fokus bilan yaqinroqdan qayta suratga oling.`,
              treatment: [],
              prevention: [
                'Bargning old va orqa tomonini kunduzgi yorug‘likda tiniq suratga oling.',
                'Shubhali holatda AI Agronom chatiga qo‘shimcha alomatlarni yozing.',
              ],
            },
            modelUsed: `fastapi:${pred.engine || 'EfficientNetB0'}`,
          }
        }
        return {
          parsed: {
            is_plant: true,
            plant_type: plantType,
            is_healthy: Boolean(pred.is_healthy),
            disease_name: String(pred.disease_name || 'Nomaʼlum holat'),
            disease_sci: String(pred.disease_sci || ''),
            severity: ['low', 'moderate', 'high'].includes(pred.severity) ? pred.severity : 'moderate',
            confidence: typeof pred.confidence === 'number' ? pred.confidence : 0.92,
            description: `EfficientNetB0 (PlantVillage 38 sinf) tahlili: **${pred.disease_name}** aniqlandi.`,
            treatment: normalizeTreatment(
              Array.isArray(pred.treatment)
                ? pred.treatment.map((t: any) => ({ name: t.name, method: `${t.dose} — ${t.frequency}` }))
                : pred.treatment,
              []
            ),
            prevention: normalizeStringArray(pred.prevention, [
              "Tonggi 06:00–08:30 da tomchilatib sug'oring va haftalik ko'rik o'tkazing.",
            ]),
            yield_impact: `Erta aniqlash orqali ${plantType} hosilining 25–35% yo'qotilishi oldi olinadi.`,
            yield_boost: [
              "Davolashdan 5 kun o'tib Kaliy sulfat (10 g/L) bering — meva vaznini +18% oshiradi.",
            ],
          },
          modelUsed: `fastapi:${pred.engine || 'EfficientNetB0'}`,
        }
      }
    } catch {
      // fall through to Cloud Open-Weight Vision
    }
  }

  // 0.5. Bulutdagi bepul ochiq-vaznli Vision GPU (Groq Llama-4-Scout / HF Qwen2.5-VL / vLLM)
  for (const ep of resolveCloudOpenWeightEndpoints()) {
    if (!ep.visionModel) continue
    try {
      const res = await fetch(`${ep.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(ep.apiKey ? { Authorization: `Bearer ${ep.apiKey}` } : {}),
        },
        body: JSON.stringify({
          model: ep.visionModel,
          temperature: 0.2,
          max_tokens: 260,
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: `${cropHint ? `Crop hint: ${cropHint}. ` : ''}Analyze this plant photo and reply ONLY JSON with keys: is_plant (bool), plant_type (string), is_healthy (bool), visual_findings (string), suspected_condition (late_blight|early_blight|powdery_mildew|bacterial_spot|rust|aphids_mites|salinity_burn|healthy), severity (low|moderate|high), confidence (0..1).`,
                },
                {
                  type: 'image_url',
                  image_url: { url: `data:${mediaType || 'image/jpeg'};base64,${base64}` },
                },
              ],
            },
          ],
        }),
        signal: AbortSignal.timeout(20000),
      })
      if (!res.ok) continue
      const data = await res.json()
      const raw = data?.choices?.[0]?.message?.content || ''
      const match = raw.match(/\{[\s\S]*\}/)
      if (!match) continue
      const v = JSON.parse(match[0])
      if (v.is_plant === false) {
        return {
          parsed: {
            is_plant: false,
            description:
              "Suratda o'simlik yoki barg topilmadi. Iltimos, kasallangan barg, poya yoki meva rasmini yaqindan yuklang.",
          },
          modelUsed: `${ep.name}:${ep.visionModel}`,
        }
      }
      const matchedDisease = matchDiseaseFromVision(
        String(v.suspected_condition || ''),
        String(v.visual_findings || ''),
        cropHint,
        v.plant_type
      )
      const plantType = cropHint || String(v.plant_type || "o'simlik")
      return {
        parsed: {
          is_plant: true,
          plant_type: plantType,
          is_healthy: Boolean(v.is_healthy === true || v.suspected_condition === 'healthy'),
          disease_name: v.is_healthy ? "Sog'lom o'simlik" : matchedDisease.name_uz,
          disease_sci: v.is_healthy ? '' : matchedDisease.name_lat,
          severity: ['low', 'moderate', 'high'].includes(v.severity) ? v.severity : matchedDisease.severity,
          confidence: typeof v.confidence === 'number' ? Math.min(0.97, Math.max(0.65, v.confidence)) : 0.9,
          description: `Cloud Vision (${ep.visionModel}): ${v.visual_findings || matchedDisease.symptoms[0]}`,
          treatment: v.is_healthy
            ? []
            : matchedDisease.treatments.slice(0, 3).map((t) => ({ name: t.name, method: `${t.dose} — ${t.frequency}` })),
          prevention: v.is_healthy
            ? ['Haftada 1 marta profilaktik ko‘rik o‘tkazing.']
            : matchedDisease.prevention.slice(0, 3),
          yield_impact: `Erta aniqlash ${plantType} hosilining 20–30% yo'qotilishini to'xtatadi.`,
          yield_boost: [
            "Tonggi 06:00–08:30 da sug'oring va Kaliy sulfat (10 g/L) bilan bargdan quvvat bering.",
          ],
        },
        modelUsed: `${ep.name}:${ep.visionModel}`,
      }
    } catch {
      // fall through to next cloud vision or local Ollama
    }
  }

  // 1. Haqiqiy Multimodal Vision (rasm piksellarini o'qiydi)
  const visionCandidates = Array.from(
    new Set([visionModel, 'smartagro-vision', 'qwen3-vl:2b-instruct'].filter(Boolean))
  )

  for (const model of visionCandidates) {
    try {
      const res = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          stream: false,
          keep_alive: '30m',
          format: 'json',
          options: {
            temperature: 0.2,
            repeat_penalty: 1.15,
            repeat_last_n: 128,
            num_ctx: 2048,
            num_predict: 180,
          },
          messages: [
            {
              role: 'user',
              content: `${cropHint ? `Crop hint: ${cropHint}. ` : ''}Analyze this image carefully and output ONLY JSON: is_plant, plant_type, is_healthy, visual_findings, suspected_condition, severity, confidence.`,
              images: [base64],
            },
          ],
        }),
        signal: AbortSignal.timeout(process.env.VERCEL ? 50000 : 105000),
      })
      if (!res.ok) continue
      const data = await res.json()
      const raw = data?.message?.content || ''
      const match = raw.match(/\{[\s\S]*\}/)
      if (!match) continue

      const v = JSON.parse(match[0])
      if (v.is_plant === false) {
        return {
          parsed: {
            is_plant: false,
            description:
              "Suratda o'simlik yoki barg topilmadi. Iltimos, kasallangan barg, poya yoki meva rasmini yaqindan yuklang.",
          },
          modelUsed: `ollama:${model}`,
        }
      }

      const cropLabelMap: Record<string, string> = {
        tomato: 'pomidor',
        cotton: 'paxta',
        rice: 'sholi',
        wheat: "bug'doy",
        melon: 'qovun',
        potato: 'kartoshka',
        grape: 'uzum',
      }
      const plantType = cropLabelMap[String(v.plant_type || '').toLowerCase()] || cropHint || String(v.plant_type || "o'simlik")

      if (v.is_healthy === true || v.suspected_condition === 'healthy') {
        return {
          parsed: {
            is_plant: true,
            plant_type: plantType,
            is_healthy: true,
            disease_name: "Sog'lom o'simlik",
            disease_sci: '',
            severity: 'low',
            confidence: typeof v.confidence === 'number' ? Math.min(0.98, Math.max(0.6, v.confidence)) : 0.9,
            description: `Vision AI tahlili: ${v.visual_findings || "Barglar yashil va sog'lom ko'rinishda, kasallik belgilari aniqlanmadi."}`,
            treatment: [],
            prevention: [
              'Haftada 1 marta barg ostki qismini profilaktik ko‘zdan kechirib turing.',
              "FAO-56 ET₀ bo'yicha tonggi tomchilatib sug'orish rejimini davom ettiring.",
            ],
            yield_impact: `${plantType} holati a'lo — muvozanatli NPK va kaliy bilan hosildorlikni +25–35% oshirish mumkin.`,
            yield_boost: [
              "Meva to'lish davrida Kaliy sulfat (10 g/L) va aminokislotali barg oziqlantirish bering.",
              "Tonggi 06:00–08:30 da sug'orib ildiz namligini barqaror saqlang.",
            ],
          },
          modelUsed: `ollama:${model}`,
        }
      }

      const matchedDisease = matchDiseaseFromVision(
        String(v.suspected_condition || ''),
        String(v.visual_findings || ''),
        cropHint,
        v.plant_type
      )
      const vecHits = await semanticSearchOllama(`${plantType} ${matchedDisease.name_uz}`, 2)
      const ragNote = vecHits[0]?.summary_uz ? ` RAG eslatma: ${vecHits[0].summary_uz.slice(0, 140)}` : ''

      return {
        parsed: {
          is_plant: true,
          plant_type: plantType,
          is_healthy: false,
          disease_name: matchedDisease.name_uz,
          disease_sci: matchedDisease.name_lat,
          severity: ['low', 'moderate', 'high'].includes(v.severity) ? v.severity : matchedDisease.severity,
          confidence: typeof v.confidence === 'number' ? Math.min(0.96, Math.max(0.65, v.confidence)) : 0.86,
          description: `Vision AI kuzatuvi (${v.visual_findings || 'bargda stress belgilari'}). Belgilar: ${matchedDisease.symptoms[0]}.${ragNote}`,
          treatment: matchedDisease.treatments.slice(0, 3).map((t) => ({
            name: t.name,
            method: `${t.dose} — ${t.frequency}`,
          })),
          prevention: matchedDisease.prevention.slice(0, 3),
          yield_impact: `O'z vaqtida davolash orqali ${plantType} hosilining 20–30% yo'qotilishining oldi olinadi.`,
          yield_boost: [
            "Davolashdan 5 kun o'tib Kaliy sulfat (10 g/L) + dengiz o'ti biostimulyatori purkang — hosil vaznini +18% oshiradi.",
            "Barglar ho'l qolmasligi uchun kechqurun emas, faqat tonggi 06:00–08:30 da tomchilatib sug'oring.",
          ],
        },
        modelUsed: `ollama:${model}+rag`,
      }
    } catch {
      // Fall through to text + RAG or fallback DB
    }
  }

  // 2. Offline / Zaxira bilim bazasi + RAG normalizatsiyasi
  const fb = getFallbackVisionDiagnosis(cropHint)
  return {
    parsed: {
      ...fb,
      treatment: normalizeTreatment(fb.treatment, []),
      prevention: normalizeStringArray(fb.prevention, []),
      yield_impact:
        typeof (fb as any).yield_impact === 'string'
          ? (fb as any).yield_impact
          : "Erta davolash hosilning 20–30% qismini saqlab qoladi.",
      yield_boost: normalizeStringArray((fb as any).yield_boost, [
        "Tomchilatib sug'orishga o'tib suv va o'g'it samaradorligini +30% oshiring.",
      ]),
    },
    modelUsed: `local-disease-db(${chatModel ? 'rag' : mediaType})`,
  }
}
