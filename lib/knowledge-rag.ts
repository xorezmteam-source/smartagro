import knowledgeBundle from '@/data/agro_knowledge.json'

export interface KnowledgeEntry {
  slug: string
  category: string
  crop: string
  region: string
  title_uz: string
  scientific_name: string
  summary_uz: string
  treatments?: any[]
  source_name: string
  source_url?: string
  verified_by?: string
}

export interface SoilProfile {
  region: string
  lat: number
  lng: number
  ph_water: number
  clay_pct: number
  sand_pct: number
  organic_carbon_g_kg: number
  salinity_risk: string
  source_name: string
}

const LOCAL_KNOWLEDGE: KnowledgeEntry[] = (knowledgeBundle as any).knowledge || []
const LOCAL_SOILS: SoilProfile[] = (knowledgeBundle as any).soil_profiles || []
export const KNOWLEDGE_STATS = (knowledgeBundle as any).stats || {
  knowledge_count: LOCAL_KNOWLEDGE.length,
  soil_profiles_count: LOCAL_SOILS.length,
  pesticides_count: 12,
  training_samples_count: 0,
}

export function getSoilProfile(region?: string): SoilProfile | null {
  if (!region) return null
  const low = region.toLowerCase()
  return (
    LOCAL_SOILS.find((s) => low.includes(s.region.toLowerCase()) || s.region.toLowerCase().includes(low)) ||
    null
  )
}

export function getAllSoilProfiles(): SoilProfile[] {
  return LOCAL_SOILS
}

export function searchLocalKnowledge(query: string, crop?: string, limit = 4): KnowledgeEntry[] {
  const tokens = query
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.replace(/[^a-z0-9'\u0400-\u04FF]/gi, ''))
    .filter((t) => t.length >= 3)

  const pool = crop
    ? LOCAL_KNOWLEDGE.filter((k) => !k.crop || k.crop === 'umumiy' || k.crop.toLowerCase() === crop.toLowerCase())
    : LOCAL_KNOWLEDGE

  if (tokens.length === 0) return pool.slice(0, limit)

  return pool
    .map((item) => {
      const hay = `${item.title_uz} ${item.crop} ${item.region} ${item.scientific_name} ${item.summary_uz}`.toLowerCase()
      let score = 0
      tokens.forEach((tok) => {
        if (item.title_uz.toLowerCase().includes(tok)) score += 4
        if (item.crop?.toLowerCase().includes(tok)) score += 3
        if (item.region?.toLowerCase().includes(tok)) score += 3
        if (hay.includes(tok)) score += 1
      })
      return { item, score }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.item)
}

export async function retrieveAgroKnowledge(
  query: string,
  crop?: string,
  region?: string,
  supabase?: any
): Promise<{ entries: KnowledgeEntry[]; soil: SoilProfile | null; source: 'supabase-fts' | 'open-local' }> {
  const soil = getSoilProfile(region)

  if (supabase) {
    try {
      const { data, error } = await supabase.rpc('search_agro_knowledge', {
        query_text: query || region || crop || '',
        crop_filter: crop || null,
        max_rows: 4,
      })
      if (!error && Array.isArray(data) && data.length > 0) {
        return {
          entries: data.map((r: any) => ({
            slug: r.slug,
            category: r.category,
            crop: r.crop,
            region: r.region,
            title_uz: r.title_uz,
            scientific_name: r.scientific_name,
            summary_uz: r.summary_uz,
            treatments: r.treatments_json || [],
            source_name: r.source_name,
          })),
          soil,
          source: 'supabase-fts',
        }
      }
    } catch {
      // Fall back to bundled open dataset
    }
  }

  return {
    entries: searchLocalKnowledge(`${query} ${region || ''}`, crop, 4),
    soil,
    source: 'open-local',
  }
}
