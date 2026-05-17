import { NextRequest, NextResponse } from 'next/server'
import { anthropic, MODEL, VISION_DIAGNOSIS_PROMPT } from '@/lib/anthropic'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'
export const maxDuration = 60

export async function POST(req: NextRequest) {
  try {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Auth talab qilinadi' }, { status: 401 })
    }

    const { imageBase64, imageMediaType } = await req.json()
    if (!imageBase64) {
      return NextResponse.json({ error: 'Rasm yo\'q' }, { status: 400 })
    }

    // Strip data URL prefix if present
    let cleanBase64 = imageBase64
    let mediaType = imageMediaType || 'image/jpeg'
    if (imageBase64.startsWith('data:')) {
      const match = imageBase64.match(/^data:(image\/[a-z]+);base64,(.+)$/)
      if (match) {
        mediaType = match[1]
        cleanBase64 = match[2]
      }
    }

    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1500,
      system: VISION_DIAGNOSIS_PROMPT,
      messages: [{
        role: 'user',
        content: [
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: mediaType as any,
              data: cleanBase64
            }
          },
          {
            type: 'text',
            text: 'Ushbu o\'simlik suratini tahlil qiling va JSON formatida javob bering.'
          }
        ]
      }]
    })

    const text = response.content
      .filter((b: any) => b.type === 'text')
      .map((b: any) => b.text)
      .join('\n')

    // Extract JSON from response (handle markdown code blocks)
    let parsed: any
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/)
      if (!jsonMatch) throw new Error('JSON topilmadi')
      parsed = JSON.parse(jsonMatch[0])
    } catch (e) {
      console.error('JSON parse error:', text)
      return NextResponse.json({
        error: 'AI javobini tahlil qilishda xatolik',
        raw: text
      }, { status: 500 })
    }

    if (parsed.is_plant === false) {
      return NextResponse.json({
        is_plant: false,
        description: parsed.description || 'Suratda o\'simlik topilmadi. Iltimos, barg yoki o\'simlik suratini yuklang.'
      })
    }

    // Save to DB (without image for now to save storage)
    try {
      await supabase.from('diagnoses').insert({
        user_id: user.id,
        crop: parsed.plant_type,
        disease_name: parsed.disease_name,
        disease_sci: parsed.disease_sci || null,
        severity: parsed.severity || 'moderate',
        confidence: parsed.confidence || 0.85,
        description: parsed.description,
        treatment: parsed.treatment || [],
        prevention: parsed.prevention || []
      })
    } catch (dbErr) {
      console.error('DB save error:', dbErr)
      // Continue even if save fails
    }

    return NextResponse.json(parsed)
  } catch (e: any) {
    console.error('Diagnose API error:', e)
    return NextResponse.json(
      { error: 'Tashxis qo\'yishda xatolik: ' + (e.message || 'noma\'lum') },
      { status: 500 }
    )
  }
}
