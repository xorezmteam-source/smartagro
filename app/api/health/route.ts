import { NextResponse } from 'next/server'
import { getOllamaConfig, resolveCloudOpenWeightEndpoints } from '@/lib/local-ai'

export const runtime = 'nodejs'

export async function GET() {
  const { baseUrl, chatModel, visionModel, openAiCompatBase } = getOllamaConfig()
  const fastApiVisionUrl = process.env.FASTAPI_VISION_URL || ''
  const cloudEndpoints = resolveCloudOpenWeightEndpoints()
  const primaryCloud = cloudEndpoints[0]

  return NextResponse.json({
    status: 'ok',
    service: 'Smart Agro AI',
    version: '2026.2',
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL || 'https://smartagro-zeta.vercel.app',
    timestamp: new Date().toISOString(),
    capabilities: {
      supabase: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
      redisCache: Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN),
      ollamaLocal: Boolean(baseUrl && !baseUrl.includes('127.0.0.1')),
      externalGpuLlm: Boolean(openAiCompatBase),
      groqCloud: Boolean(process.env.GROQ_API_KEY),
      hfRouter: Boolean(process.env.HF_TOKEN),
      openRouter: Boolean(process.env.OPENROUTER_API_KEY),
      fastApiEfficientNet: Boolean(fastApiVisionUrl),
      telegramBot: Boolean(process.env.TELEGRAM_BOT_TOKEN),
      payme: Boolean(process.env.PAYME_MERCHANT_ID),
      click: Boolean(process.env.CLICK_MERCHANT_ID),
    },
    models: {
      chat: primaryCloud ? `${primaryCloud.name}:${primaryCloud.chatModel}` : chatModel,
      vision: fastApiVisionUrl
        ? 'EfficientNetB0-PlantVillage-38'
        : cloudEndpoints.find((e) => e.visionModel)?.visionModel || visionModel,
    },
  })
}
