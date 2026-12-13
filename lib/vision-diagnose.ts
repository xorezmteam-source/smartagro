import crypto from 'crypto'
import { VISION_DIAGNOSIS_PROMPT } from '@/lib/anthropic'
import { retrieveAgroKnowledge, getSoilProfile } from '@/lib/knowledge-rag'
import { semanticSearchOllama } from '@/lib/local-ai'
import { runLocalOllamaVision } from '@/lib/leaf-vision-local'
import { cacheGet, cacheSet } from '@/lib/redis-cache'
import { DISEASES_BY_CROP } from '@/lib/diseases-db'

const REGION_PIN_MAP: Record<string, [number, number]> = {
  Toshkent: [67, 40],
  Samarqand: [55, 55],
  Buxoro: [35, 50],
  Andijon: [82, 48],
  "Farg'ona": [78, 52],
  Namangan: [78, 42],
  Qashqadaryo: [45, 65],
  Surxondaryo: [55, 75],
  Xorazm: [22, 35],
  Jizzax: [55, 45],
  Sirdaryo: [62, 45],
  Navoiy: [42, 45],
  "Qoraqalpog'iston": [22, 25],
}

const REGION_COORDS: Record<string, [number, number]> = {
  Xorazm: [41.51, 60.53],
  "Qoraqalpog'iston": [42.45, 59.61],
  Toshkent: [41.0, 69.5],
  Samarqand: [39.72, 66.85],
  Buxoro: [39.84, 64.35],
  Andijon: [40.72, 72.25],
  "Farg'ona": [40.44, 71.68],
  Namangan: [40.94, 71.55],
  Qashqadaryo: [38.86, 65.79],
  Surxondaryo: [37.94, 67.57],
  Jizzax: [40.18, 67.74],
  Sirdaryo: [40.42, 68.62],
  Navoiy: [40.15, 65.28],
}

export function normalizeRegion(loc?: string | null): string {
  if (!loc) return 'Toshkent'
  for (const key of Object.keys(REGION_PIN_MAP)) {
    if (loc.toLowerCase().includes(key.toLowerCase())) return key
  }
  return 'Toshkent'
}

async function fetchLiveWeatherSummary(region: string): Promise<string> {
  const [lat, lng] = REGION_COORDS[region] || [41.31, 69.24]
  try {
    const r = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,precipitation&timezone=auto`,
      { next: { revalidate: 900 } }
    )
    if (r.ok) {
      const j = await r.json()
      const c = j.current
      if (c) {
        return `Harorat ${Math.round(c.temperature_2m)}°C, namlik ${Math.round(c.relative_humidity_2m)}%, yog'in ${c.precipitation ?? 0} mm`
      }
    }
  } catch {
    // ignore weather fetch failure
  }
  return 'Ob-havo konteksti mavjud emas'
}

export interface DiagnosePipelineInput {
  base64: string
  mediaType: string
  cropHint?: string
  region?: string
  userId?: string | null
  supabase?: any
}

export async function runVisionDiagnosisPipeline(input: DiagnosePipelineInput) {
  const region = normalizeRegion(input.region)
  const cropHint = (input.cropHint || '').trim()

  // 1. Dala konteksti (Ob-havo + SoilGrids tuproq) + O'zimizning RAG
  const [weatherSummary, rag, vecHits] = await Promise.all([
    fetchLiveWeatherSummary(region),
    retrieveAgroKnowledge(cropHint || 'kasallik davolash', cropHint, region, input.supabase),
    semanticSearchOllama(cropHint || 'kasallik barg dog', 3),
  ])

  const soil = rag.soil || getSoilProfile(region)
  const soilSummary = soil
    ? `pH ${soil.ph_water}, loy ${soil.clay_pct}%, qum ${soil.sand_pct}%, sho'rlanish xavfi: ${soil.salinity_risk}`
    : 'Standart tuproq'

  const verifiedDocs = [
    ...(cropHint && DISEASES_BY_CROP[cropHint.toLowerCase()]
      ? DISEASES_BY_CROP[cropHint.toLowerCase()].map(
          (d) => `[TASDIQLANGAN] ${d.name_uz}: ${d.treatments.map((t) => `${t.name} (${t.dose})`).join(', ')}`
        )
      : []),
    ...rag.entries.map((e) => `[${e.source_name}] ${e.title_uz}: ${e.summary_uz}`),
    ...vecHits.map((v) => `[VectorRAG] ${v.title_uz}: ${v.summary_uz}`),
  ]
    .slice(0, 7)
    .join('\n')

  const enrichedSystemPrompt = `${VISION_DIAGNOSIS_PROMPT}

══════ DALA KONTEKSTI (1-BOSQICH) ══════
Hudud: ${region}
Ob-havo: ${weatherSummary}
Tuproq (SoilGrids): ${soilSummary}

══════ O'ZIMIZNING RAG BILIM BAZASI VA TASDIQLANGAN DOZALAR ══════
${verifiedDocs || 'Mavjud bilim bazasidan foydalaning.'}

MUHIM QOIDA: Preparat nomi va dozasini FAQAT yuqoridagi tasdiqlangan bazadan oling. Boshqa tashqi API'ga murojaat qilmang.`

  const userPrompt = cropHint
    ? `Ekin turi: ${cropHint}. Hudud: ${region}. Rasm va dala kontekstini tahlil qilib JSON qaytaring.`
    : `Hudud: ${region}. O'simlik rasmini tahlil qilib JSON qaytaring.`

  // 2. Redis Vision Cache + 100% O'ZIMIZNING OLLAMA VISION / RAG PIPELINE
  const imgHash = crypto
    .createHash('sha256')
    .update(`${input.base64.slice(0, 4096)}|${input.base64.length}|${cropHint.toLowerCase()}|${region}`)
    .digest('hex')
    .slice(0, 24)
  const visionCacheKey = `agro:vision:${imgHash}`

  let localOut = await cacheGet<{ parsed: any; modelUsed: string }>(visionCacheKey)
  if (localOut?.parsed) {
    localOut = { parsed: localOut.parsed, modelUsed: `${localOut.modelUsed}+cache` }
  } else {
    localOut = await runLocalOllamaVision(
      input.base64,
      input.mediaType,
      enrichedSystemPrompt,
      userPrompt,
      cropHint
    )
    if (localOut?.parsed) {
      await cacheSet(visionCacheKey, localOut, 43200)
    }
  }
  const parsed = localOut?.parsed
  const modelUsed = localOut?.modelUsed || 'local-disease-db'

  if (!parsed || parsed.is_plant === false) {
    return {
      is_plant: false,
      description:
        parsed?.description || "Suratda o'simlik topilmadi. Iltimos, barg yoki o'simlik suratini yuklang.",
    }
  }

  // 3. Natijani Supabase'ga yozish + Epidemiya Radari
  let diagnosisId: string | null = null
  let outbreakAlert: { region: string; count: number; disease: string } | null = null

  if (input.supabase && input.userId) {
    try {
      const { data: inserted } = await input.supabase
        .from('diagnoses')
        .insert({
          user_id: input.userId,
          crop: parsed.plant_type,
          disease_name: parsed.disease_name,
          disease_sci: parsed.disease_sci || null,
          severity: parsed.severity || 'moderate',
          confidence: parsed.confidence || 0.85,
          description: parsed.description,
          treatment: parsed.treatment || [],
          prevention: parsed.prevention || [],
        })
        .select('id')
        .single()

      if (inserted?.id) diagnosisId = inserted.id

      if (!parsed.is_healthy && parsed.disease_name) {
        const coords = REGION_PIN_MAP[region] || [60, 50]
        const mappedSeverity = parsed.severity === 'moderate' ? 'medium' : parsed.severity || 'medium'

        await input.supabase.from('pest_reports').insert({
          user_id: input.userId,
          pest_name: parsed.disease_name,
          crop: parsed.plant_type || 'Ekin',
          region,
          severity: mappedSeverity,
          lat: coords[0],
          lng: coords[1],
        })

        const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
        const { count } = await input.supabase
          .from('pest_reports')
          .select('*', { count: 'exact', head: true })
          .eq('region', region)
          .gte('created_at', sevenDaysAgo)

        if ((count || 0) >= 3) {
          outbreakAlert = { region, count: count || 3, disease: parsed.disease_name }
        }
      }
    } catch (dbErr) {
      console.warn('Diagnose DB/Radar warning:', dbErr)
    }
  }

  return {
    ...parsed,
    diagnosis_id: diagnosisId,
    outbreak_alert: outbreakAlert,
    context_used: {
      region,
      weather: weatherSummary,
      soil: soilSummary,
      rag_source: vecHits.length > 0 ? `${rag.source}+ollama-vec` : rag.source,
      rag_hits: rag.entries.length + vecHits.length,
      ai_engine: modelUsed,
    },
  }
}
