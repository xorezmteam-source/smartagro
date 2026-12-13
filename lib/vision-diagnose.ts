import { anthropic, MODEL, VISION_DIAGNOSIS_PROMPT } from '@/lib/anthropic'
import { getFallbackVisionDiagnosis } from '@/lib/ai-fallback'
import { retrieveAgroKnowledge, getSoilProfile } from '@/lib/knowledge-rag'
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

  // 1. Dala konteksti (Ob-havo + SoilGrids tuproq)
  const [weatherSummary, rag] = await Promise.all([
    fetchLiveWeatherSummary(region),
    retrieveAgroKnowledge(cropHint || 'kasallik davolash', cropHint, region, input.supabase),
  ])
  const soil = rag.soil || getSoilProfile(region)
  const soilSummary = soil
    ? `pH ${soil.ph_water}, loy ${soil.clay_pct}%, qum ${soil.sand_pct}%, sho'rlanish xavfi: ${soil.salinity_risk}`
    : "Standart tuproq"

  // 2. Tasdiqlangan RAG dorilar konteksti
  const verifiedDocs = [
    ...(cropHint && DISEASES_BY_CROP[cropHint.toLowerCase()]
      ? DISEASES_BY_CROP[cropHint.toLowerCase()].map(
          (d) => `[TASDIQLANGAN] ${d.name_uz}: ${d.treatments.map((t) => `${t.name} (${t.dose})`).join(', ')}`
        )
      : []),
    ...rag.entries.map((e) => `[${e.source_name}] ${e.title_uz}: ${e.summary_uz}`),
  ]
    .slice(0, 6)
    .join('\n')

  const enrichedSystemPrompt = `${VISION_DIAGNOSIS_PROMPT}

══════ DALA KONTEKSTI (1-BOSQICH) ══════
Hudud: ${region}
Ob-havo: ${weatherSummary}
Tuproq (SoilGrids): ${soilSummary}

══════ RAG BILIM BAZASI VA TASDIQLANGAN DOZALAR ══════
${verifiedDocs || "Mavjud bilim bazasidan foydalaning."}

MUHIM QOIDA: Preparat nomi va dozasini FAQAT yuqoridagi bilim bazasidagi tasdiqlangan preparatlar doirasida yozing.`

  // 3. Claude Vision (yoki zaxira baza)
  let parsed: any = null
  if (process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_API_KEY.includes('xxxxx')) {
    try {
      const response = await anthropic.messages.create({
        model: MODEL,
        max_tokens: 1500,
        system: enrichedSystemPrompt,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: input.mediaType as any,
                  data: input.base64,
                },
              },
              {
                type: 'text',
                text: cropHint
                  ? `Ekin turi taxminan: ${cropHint}. Hudud: ${region}. Rasmni tahlil qiling va JSON qaytaring.`
                  : `Hudud: ${region}. Ushbu o'simlik suratini tahlil qiling va JSON qaytaring.`,
              },
            ],
          },
        ],
      })

      const text = response.content
        .filter((b: any) => b.type === 'text')
        .map((b: any) => b.text)
        .join('\n')

      const jsonMatch = text.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0])
      }
    } catch (visionErr) {
      console.warn('Claude Vision fallback triggered:', visionErr)
    }
  }

  if (!parsed) {
    parsed = getFallbackVisionDiagnosis(cropHint)
  }

  if (parsed.is_plant === false) {
    return {
      is_plant: false,
      description:
        parsed.description || "Suratda o'simlik topilmadi. Iltimos, barg yoki o'simlik suratini yuklang.",
    }
  }

  // 4. Natijani Supabase'ga yozish + Epidemiya Radari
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
      rag_source: rag.source,
      rag_hits: rag.entries.length,
    },
  }
}
