import { DISEASES, DISEASES_BY_CROP, Disease } from './diseases-db'
import { ROTATION_DB, FALLBACK_DISEASES } from './constants'
import { XORAZM_CALENDAR } from './agro-features'

// ============================================================
// SMART AGRO AI — LOCAL KNOWLEDGE & OLLAMA FALLBACK ENGINE
// Claude API kaliti yo'q yoki limit tugaganda ham ishonchli ishlaydi
// ============================================================

export function searchDiseases(query: string, crop?: string): Disease[] {
  const q = query.toLowerCase().trim()
  const pool = crop && DISEASES_BY_CROP[crop] ? DISEASES_BY_CROP[crop] : DISEASES
  if (!q) return pool.slice(0, 6)

  return pool
    .map((d) => {
      let score = 0
      if (d.name_uz.toLowerCase().includes(q)) score += 5
      if (d.crops.some((c) => q.includes(c.toLowerCase()))) score += 4
      d.symptoms.forEach((s) => {
        const words = s.toLowerCase().split(/\s+/)
        words.forEach((w) => {
          if (w.length > 3 && q.includes(w)) score += 2
        })
      })
      return { d, score }
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.d)
}

export async function generateFallbackAgronomReply(
  question: string,
  location?: string
): Promise<string> {
  // 1. Agar OLLAMA_API_BASE sozlangan bo'lsa, lokal LLM dan javob olishga urinib ko'ramiz
  const ollamaBase = process.env.OLLAMA_API_BASE
  if (ollamaBase) {
    try {
      const res = await fetch(`${ollamaBase}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: process.env.OLLAMA_MODEL || 'qwen2.5-coder:3b',
          stream: false,
          messages: [
            {
              role: 'system',
              content:
                "Siz Smart Agro AI — O'zbekiston fermerlari uchun agronomsiz. Faqat oddiy o'zbekcha matnda 3-4 qisqa jumla bilan aniq dori va doza tavsiya bering.",
            },
            { role: 'user', content: question },
          ],
        }),
      })
      if (res.ok) {
        const data = await res.json()
        const reply = data?.message?.content?.trim()
        if (reply) return reply
      }
    } catch {
      // Lokal qoidaviy bazaga o'tamiz
    }
  }

  const q = question.toLowerCase()

  // 2. Xorazm / sho'rlanish savollari
  if (q.includes('xorazm') || q.includes("sho'r") || q.includes('sholi') || q.includes('tuz')) {
    const sholi = XORAZM_CALENDAR[0]
    const leach = XORAZM_CALENDAR[3]
    return `${location && location.toLowerCase().includes('xorazm') ? 'Xorazm hududi uchun: ' : ''}${leach.tip}\n\n${sholi.crop} bo'yicha: ${sholi.tip}`
  }

  // 3. Sug'orish savollari
  if (q.includes("sug'or") || q.includes('suv')) {
    return "Sug'orishni ertalab 06:00-08:00 yoki kechqurun 18:00-20:00 da o'tkazing — kunduzi suvning 35% gacha qismi bug'lanib ketadi. Tomchilatib sug'orish 40% suv tejaydi; aniq norma uchun Bosh sahifadagi 'Suv' kalkulyatoridan foydalaning."
  }

  // 4. O'g'it / NPK savollari
  if (q.includes("o'g'it") || q.includes('azot') || q.includes('karbamid') || q.includes('sariq')) {
    return "Pastki barglar sarg'ayishi ko'pincha azot yetishmovchiligidan bo'ladi — **Karbamid** 20 g/litr suv bilan ildizdan yoki 10 g/litr bilan bargdan oziqlantiring. Agar barg tomirlari yashil qolib atrofi sarg'aysa, temir xelat yoki **FeSO4** 5 g/litr purkang."
  }

  // 5. Almashlab ekish
  for (const [crop, info] of Object.entries(ROTATION_DB)) {
    if (q.includes(crop)) {
      return `${crop.charAt(0).toUpperCase() + crop.slice(1)} dan keyin **${info.next}** ekish tavsiya etiladi. ${info.reason}`
    }
  }

  // 6. Kasalliklar bazasidan moslash
  const matches = searchDiseases(question)
  if (matches.length > 0) {
    const d = matches[0]
    const t = d.treatments[0]
    const t2 = d.treatments[1]
    return `Belgilar **${d.name_uz}** (${d.name_lat}) ga o'xshaydi. Darhol **${t.name}** (${t.dose}, ${t.frequency}) qo'llang${t2 ? ` yoki muqobil sifatida **${t2.name}** (${t2.dose})` : ''}.\n\nOldini olish uchun: ${d.prevention[0]}. Aniqroq natija uchun Tashxis bo'limiga barg rasmini yuklang.`
  }

  return "Savolingiz bo'yicha aniqroq tavsiya berishim uchun ekin turini (pomidor, paxta, bug'doy, sholi, qovun) va bargdagi belgilarni yozing. Shuningdek Tashxis bo'limida rasm yuklab AI tekshiruvidan o'tkazishingiz mumkin."
}

export function getFallbackVisionDiagnosis(cropHint?: string) {
  if (cropHint && DISEASES_BY_CROP[cropHint.toLowerCase()]?.length) {
    const d = DISEASES_BY_CROP[cropHint.toLowerCase()][0]
    return {
      is_plant: true,
      plant_type: cropHint.toLowerCase(),
      is_healthy: false,
      disease_name: d.name_uz,
      disease_sci: d.name_lat,
      severity: d.severity,
      confidence: 0.72,
      description: `${d.symptoms.join('. ')}. Sharoit: ${d.conditions}. (Zaxira bilim bazasi orqali baholandi)`,
      treatment: d.treatments.slice(0, 2).map((t) => ({
        name: t.name,
        method: `${t.dose} — ${t.frequency}`,
      })),
      prevention: d.prevention.slice(0, 3),
      fallback_mode: true,
    }
  }

  const fb = FALLBACK_DISEASES[0]
  return {
    is_plant: true,
    plant_type: 'pomidor',
    is_healthy: false,
    disease_name: fb.name,
    disease_sci: fb.sci,
    severity: fb.severity,
    confidence: 0.68,
    description: `${fb.description} (Zaxira bilim bazasi orqali baholandi)`,
    treatment: fb.treatment,
    prevention: fb.prevention,
    fallback_mode: true,
  }
}
