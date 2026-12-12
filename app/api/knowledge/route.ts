import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getAllSoilProfiles, KNOWLEDGE_STATS, retrieveAgroKnowledge } from '@/lib/knowledge-rag'

export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q') || ''
  const crop = searchParams.get('crop') || ''
  const region = searchParams.get('region') || ''

  let supabase: any = null
  try {
    supabase = createClient()
  } catch {
    supabase = null
  }

  const rag = await retrieveAgroKnowledge(q, crop, region, supabase)
  return NextResponse.json({
    query: q,
    crop,
    region,
    source: rag.source,
    stats: KNOWLEDGE_STATS,
    soil: rag.soil,
    all_soils: getAllSoilProfiles(),
    results: rag.entries,
  })
}
