import { NextResponse } from 'next/server'
import { getOllamaConfig } from '@/lib/local-ai'

export const runtime = 'nodejs'

export async function GET() {
  const { clusterUrls, chatModel, visionModel, openAiCompatBase, openAiCompatModel } = getOllamaConfig()
  const fastApiVisionUrl = process.env.FASTAPI_VISION_URL || ''

  return NextResponse.json({
    status: 'ok',
    service: 'Fermerchi AI',
    version: '2026.3-self-hosted',
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL || 'https://fermerchi.uz',
    timestamp: new Date().toISOString(),
    capabilities: {
      supabase: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
      redisCache: Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN),
      ollamaClusterNodes: clusterUrls.length,
      aiCouncilMode: clusterUrls.length >= 2 || process.env.ENABLE_AI_COUNCIL === 'true',
      selfHostedVllm: Boolean(openAiCompatBase),
      fastApiEfficientNet: Boolean(fastApiVisionUrl),
      telegramBot: Boolean(process.env.TELEGRAM_BOT_TOKEN || process.env.BOT_TOKEN),
      payme: Boolean(process.env.PAYME_MERCHANT_ID),
      click: Boolean(process.env.CLICK_MERCHANT_ID),
      externalThirdPartyApiKeys: false,
    },
    models: {
      chat: openAiCompatBase ? `self-vllm:${openAiCompatModel}` : chatModel,
      vision: fastApiVisionUrl ? 'EfficientNetB0-PlantVillage-38' : visionModel,
    },
  })
}
