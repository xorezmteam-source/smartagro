import { NextResponse } from 'next/server'
import { getOllamaConfig } from '@/lib/local-ai'

export const runtime = 'nodejs'

export async function GET() {
  const { baseUrl, chatModel, visionModel, openAiCompatBase, openAiCompatModel } = getOllamaConfig()
  const fastApiVisionUrl = process.env.FASTAPI_VISION_URL || ''

  return NextResponse.json({
    status: 'ok',
    service: 'Smart Agro AI',
    version: '2026.2',
    timestamp: new Date().toISOString(),
    capabilities: {
      supabase: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
      redisCache: Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN),
      ollamaLocal: Boolean(baseUrl && !baseUrl.includes('127.0.0.1')),
      externalGpuLlm: Boolean(openAiCompatBase),
      fastApiEfficientNet: Boolean(fastApiVisionUrl),
      telegramBot: Boolean(process.env.TELEGRAM_BOT_TOKEN),
      payme: Boolean(process.env.PAYME_MERCHANT_ID),
      click: Boolean(process.env.CLICK_MERCHANT_ID),
    },
    models: {
      chat: openAiCompatBase ? openAiCompatModel : chatModel,
      vision: fastApiVisionUrl ? 'EfficientNetB0-PlantVillage-38' : visionModel,
    },
  })
}
