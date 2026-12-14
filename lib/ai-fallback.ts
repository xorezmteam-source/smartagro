import { DISEASES, DISEASES_BY_CROP, Disease } from './diseases-db'
import { ROTATION_DB, FALLBACK_DISEASES } from './constants'
import { calculateYieldBoostPlan, calculateNPK } from './agro-features'

// ============================================================
// SMART AGRO AI — AQLLI KO'P MAQSADLI BILIM VA RAG SINTEZATORI
// (Serverless Vercel muhitida ham har qanday savolga tuzilgan aniq javob)
// ============================================================

function normUz(s: string): string {
  return s
    .toLowerCase()
    .replace(/[‘’`ʻ']/g, '')
    .replace(/pamidor/g, 'pomidor')
    .replace(/sargay/g, 'sariq')
    .replace(/sarg'ay/g, 'sariq')
    .replace(/chirib/g, 'chirish')
    .replace(/qurig/g, 'qurish')
    .trim()
}

export function searchDiseases(query: string, crop?: string): Disease[] {
  const q = normUz(query)
  const pool = crop && DISEASES_BY_CROP[crop] ? DISEASES_BY_CROP[crop] : DISEASES
  if (!q) return pool.slice(0, 6)

  return pool
    .map((d) => {
      let score = 0
      if (normUz(d.name_uz).includes(q)) score += 6
      if (d.crops.some((c) => q.includes(normUz(c)))) score += 4
      d.symptoms.forEach((s) => {
        normUz(s)
          .split(/\s+/)
          .forEach((w) => {
            if (w.length > 3 && q.includes(w)) score += 2
          })
      })
      return { d, score }
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.d)
}

interface FallbackContext {
  question: string
  cropHint?: string
  location?: string
  ragEntries?: { title_uz: string; summary_uz: string; source_name?: string }[]
  lang?: 'uz' | 'ru' | 'en'
}

function detectCropFromText(q: string, cropHint?: string): string {
  if (cropHint && cropHint !== 'Hammasi' && cropHint !== 'Все' && cropHint !== 'All') {
    const h = cropHint.toLowerCase()
    if (h.includes('помидор') || h.includes('томат') || h.includes('tomato')) return 'pomidor'
    if (h.includes('рис') || h.includes('rice')) return 'sholi'
    if (h.includes('хлоп') || h.includes('cotton')) return 'paxta'
    if (h.includes('пшен') || h.includes('wheat')) return "bug'doy"
    if (h.includes('дын') || h.includes('melon')) return 'qovun'
    return h
  }
  const pairs: [string, string][] = [
    ['pomidor', 'pomidor'],
    ['помидор', 'pomidor'],
    ['томат', 'pomidor'],
    ['tomato', 'pomidor'],
    ['paxta', 'paxta'],
    ['хлоп', 'paxta'],
    ['cotton', 'paxta'],
    ['sholi', 'sholi'],
    ['guruch', 'sholi'],
    ['рис', 'sholi'],
    ['rice', 'sholi'],
    ['bugdoy', "bug'doy"],
    ['пшен', "bug'doy"],
    ['wheat', "bug'doy"],
    ['qovun', 'qovun'],
    ['tarvuz', 'qovun'],
    ['дын', 'qovun'],
    ['melon', 'qovun'],
    ['kartoshka', 'kartoshka'],
    ['картоф', 'kartoshka'],
    ['potato', 'kartoshka'],
    ['uzum', 'uzum'],
    ['виноград', 'uzum'],
    ['grape', 'uzum'],
    ['piyoz', 'piyoz'],
    ['лук', 'piyoz'],
    ['onion', 'piyoz'],
    ['bodring', 'bodring'],
    ['огур', 'bodring'],
    ['cucumber', 'bodring'],
  ]
  for (const [needle, val] of pairs) {
    if (q.includes(needle)) return val
  }
  return ''
}

export async function generateFallbackAgronomReply(
  inputOrQuestion: string | FallbackContext,
  locationArg?: string,
  _unusedRagFacts?: string
): Promise<string> {
  const ctx: FallbackContext =
    typeof inputOrQuestion === 'string'
      ? { question: inputOrQuestion, location: locationArg }
      : inputOrQuestion

  const q = normUz(ctx.question)
  const crop = detectCropFromText(q, ctx.cropHint)
  const lang = ctx.lang || 'uz'
  const parts: string[] = []

  // 1. Kasallik / Sarg'ayish / Chirish / Dog'lar / Qurtlar tahlili (UZ + RU + EN)
  const isYellowing = q.includes('sariq') || q.includes('желт') || q.includes('yellow')
  const isRotting = q.includes('chirish') || q.includes('chiri') || q.includes('гни') || q.includes('rot')
  const isDiseaseSymptom =
    isYellowing ||
    isRotting ||
    q.includes('dog') ||
    q.includes('пятен') ||
    q.includes('пятн') ||
    q.includes('spot') ||
    q.includes('solib') ||
    q.includes('вян') ||
    q.includes('wilt') ||
    q.includes('kasal') ||
    q.includes('болез') ||
    q.includes('disease') ||
    q.includes('qurt') ||
    q.includes('shira') ||
    q.includes('тля') ||
    q.includes('pest') ||
    q.includes('pashsha') ||
    q.includes('muammo') ||
    q.includes('blight')

  if (isDiseaseSymptom) {
    if (crop === 'pomidor' && (isYellowing || isRotting || q.includes('35'))) {
      if (lang === 'ru') {
        parts.push(
          'Пожелтение и загнивание томатов на 30–40 день обычно вызвано **корневой гнилью / фузариозным увяданием** или **фитофторозом** при переувлажнении, недостатке кислорода в почве и дисбалансе азота/кальция.'
        )
        parts.push(
          'Быстрое решение: прекратите полив на 4–5 дней, внесите под корень **Превикур Энерджи** (1.5 мл/л) или **Триходермин**, а листья обработайте **Ридомил Голд МЦ** (2.5 г/л). Через 5 дней подкормите **кальциевой селитрой** (1.5 г/л).'
        )
      } else if (lang === 'en') {
        parts.push(
          'Yellowing and rotting in 30–40 day old tomatoes is typically caused by **Root Rot / Fusarium Wilt** or **Late Blight**, triggered by overwatering, poor soil aeration, and nitrogen/calcium imbalance.'
        )
        parts.push(
          'Immediate action: pause irrigation for 4–5 days, drench roots with **Previkur Energy** (1.5 ml/L) or **Trichoderma**, and spray foliage with **Ridomil Gold MZ** (2.5 g/L). After 5 days, apply **Calcium Nitrate** (1.5 g/L).'
        )
      } else {
        parts.push(
          "Pomidorning 30–40 kunlik davrida barglar sarg'ayib chirishi odatda **Ildiz chirishi / Fuzarioz so'lish** yoki namlik ko'pligidan kelib chiqadigan **Fitoftoroz** belgisidir. Bunga ortiqcha sug'orish, tuproqda havo yetishmasligi va azot-kalsiy disbalansi sabab bo'ladi."
        )
        parts.push(
          "Tezkor yechim: sug'orishni 4–5 kunga to'xtating, ildiz ostiga **Previkur Energy** (1.5 ml/litr) yoki **Trichoderma** quying, barglarga esa **Ridomil Gold MZ** (2.5 g/litr) purkang. 5 kundan keyin **Kalsiy nitrat** (1.5 g/litr) bilan oziqlantiring."
        )
      }
    } else {
      const matches = searchDiseases(ctx.question, crop)
      if (matches.length > 0) {
        const d = matches[0]
        const t = d.treatments[0]
        const t2 = d.treatments[1]
        if (lang === 'ru') {
          parts.push(`Симптомы соответствуют заболеванию **${d.name_uz}** (*${d.name_lat}*): ${d.symptoms[0]}.`)
          parts.push(`Лечение: **${t.name}** (${t.dose}, ${t.frequency})${t2 ? ` или **${t2.name}** (${t2.dose})` : ''}. Профилактика: ${d.prevention[0]}.`)
        } else if (lang === 'en') {
          parts.push(`Symptoms match **${d.name_uz}** (*${d.name_lat}*): ${d.symptoms[0]}.`)
          parts.push(`Treatment: **${t.name}** (${t.dose}, ${t.frequency})${t2 ? ` or **${t2.name}** (${t2.dose})` : ''}. Prevention: ${d.prevention[0]}.`)
        } else {
          parts.push(
            `Kuzatilayotgan belgilar **${d.name_uz}** (${d.name_lat}) kasalligi/zararkunandasiga mos keladi (${d.symptoms[0]}).`
          )
          parts.push(
            `Tavsiya etilgan davo: darhol **${t.name}** (${t.dose}, ${t.frequency})${t2 ? ` yoki **${t2.name}** (${t2.dose})` : ''} qo'llang. Oldini olish: ${d.prevention[0]}.`
          )
        }
      }
    }
  }

  // 2. Hosildorlikni oshirish va Bozor talabi (UZ + RU + EN)
  const wantsYield =
    q.includes('hosil') || q.includes('oshir') || q.includes('kopay') || q.includes('foyda') ||
    q.includes('урожа') || q.includes('повыс') || q.includes('yield') || q.includes('boost')
  const wantsMarket =
    q.includes('talab') || q.includes('bozor') || q.includes('sotish') || q.includes('narx') ||
    q.includes('xaridor') || q.includes('eksport') || q.includes('рынок') || q.includes('спрос') ||
    q.includes('продат') || q.includes('market') || q.includes('demand') || q.includes('sell')

  if (wantsYield) {
    const plan = calculateYieldBoostPlan({
      crop: crop || 'pomidor',
      areaHa: 1,
      soilEc: ctx.location?.toLowerCase().includes('xorazm') ? 4.5 : 2.5,
      irrigationType: 'flood',
      hasDiseaseRisk: true,
    })
    const npk = calculateNPK(crop || 'pomidor', 1)
    if (lang === 'ru') {
      parts.push(
        `Урожайность (**${plan.cropLabel}**) можно повысить на **+${plan.boostPct}%** (${plan.baseYieldTonHa} → ${plan.potentialYieldTonHa} т/га): 1) лазерная планировка и капельное орошение (${plan.steps[1].impactPct}); 2) норма NPK на 1 га — **Карбамид ${npk.ureaKg} кг**, **Аммофос ${npk.ammophosKg} кг**, **Хлористый калий ${npk.potashKg} кг**; 3) ранняя диагностика болезней через Vision AI.`
      )
    } else if (lang === 'en') {
      parts.push(
        `**${plan.cropLabel}** yield can grow by **+${plan.boostPct}%** (${plan.baseYieldTonHa} → ${plan.potentialYieldTonHa} t/ha): 1) laser leveling + drip irrigation (${plan.steps[1].impactPct}); 2) 1 ha fertilizer plan — **Urea ${npk.ureaKg} kg**, **Ammophos ${npk.ammophosKg} kg**, **Potash ${npk.potashKg} kg**; 3) early Vision AI disease control.`
      )
    } else {
      parts.push(
        `**${plan.cropLabel}** hosildorligini **+${plan.boostPct}%** gacha oshirish mumkin (${plan.baseYieldTonHa} → ${plan.potentialYieldTonHa} t/ga): 1) Lazer tekislash va tomchilatib sug'orish (${plan.steps[1].impactPct}); 2) 1 gektarga o'g'it normasi — **Karbamid ${npk.ureaKg} kg**, **Ammofos ${npk.ammophosKg} kg**, **Kaliy xlorid ${npk.potashKg} kg** ni bo'lib berish; 3) ${plan.steps[3].detail}`
      )
    }
  }

  if (wantsMarket) {
    if (lang === 'ru') {
      parts.push(
        `**Повышение спроса и цены сбыта:** 1) калибровка по качеству и фасовка в брендированные мешки 5–25 кг; 2) подтвердите отсутствие остатков пестицидов через **QR-паспорт качества SmartAgro** (+15–25% к цене); 3) разместите предзаказ в разделе Агро-Маркет для прямых контрактов с оптовиками и экспортерами.`
      )
    } else if (lang === 'en') {
      parts.push(
        `**Increasing Market Demand & Price:** 1) grade by size/quality and pack in 5–25 kg branded bags; 2) attach a **SmartAgro QR Quality Passport** verifying clean pesticide history (+15–25% price premium); 3) list forward contracts in Agro-Market to connect directly with wholesalers and exporters.`
      )
    } else {
      parts.push(
        `**Talab va sotuv narxini oshirish strategiyasi:** 1) Mahsulotni sifat va o'lcham bo'yicha saralab, 5–25 kg zamonaviy brend qoplarda qadoqlang; 2) SmartAgro **QR Sifat Pasporti** orqali pestitsid qoldig'i yo'qligini tasdiqlab narxni +15–25% yuqori soting; 3) Agro-Bozor bo'limida oldindan sotuv e'loni joylab restoran, ulgurji savdo va eksportyorlar bilan to'g'ridan-to'g'ri shartnoma tuzing.`
      )
    }
  }

  // 3. Sug'orish va O'g'it / Xorazm sho'rlanishi
  if ((q.includes('sugor') || q.includes('suv') || q.includes('полив') || q.includes('irrig')) && !wantsYield) {
    parts.push(
      lang === 'ru'
        ? 'Поливайте утром 06:00–08:30 или вечером 18:30–20:30. Капельное орошение экономит до 40% воды; точную суточную норму (м³) рассчитайте в калькуляторе **Вода (FAO-56)** на главной странице.'
        : lang === 'en'
          ? 'Irrigate between 06:00–08:30 AM or 18:30–20:30 PM. Drip irrigation saves up to 40% water; check the **Water (FAO-56)** calculator on the home page for exact daily m³ targets.'
          : "Sug'orishni faqat tongda 06:00–08:30 yoki kechqurun 18:30–20:30 da o'tkazing. Tomchilatib sug'orish 40% suv tejaydi; aniq kunlik m³ norma uchun Bosh sahifadagi **Suv (FAO-56)** kalkulyatoridan foydalaning."
    )
  }

  if ((q.includes('ogit') || q.includes('azot') || q.includes('karbamid') || q.includes('удобр') || q.includes('fertil')) && !wantsYield) {
    const npk = calculateNPK(crop || 'pomidor', 1)
    parts.push(
      lang === 'ru'
        ? `Рекомендуемая норма на 1 га (${crop || 'культура'}): **Карбамид ${npk.ureaKg} кг**, **Аммофос ${npk.ammophosKg} кг**, **Хлористый калий ${npk.potashKg} кг**.`
        : lang === 'en'
          ? `Recommended NPK rate per hectare (${crop || 'crop'}): **Urea ${npk.ureaKg} kg**, **Ammophos ${npk.ammophosKg} kg**, **Potash ${npk.potashKg} kg**.`
          : `${crop ? crop.toUpperCase() : "O'simlik"} uchun 1 gektarga tavsiya etilgan norma: **Karbamid ${npk.ureaKg} kg**, **Ammofos ${npk.ammophosKg} kg**, **Kaliy xlorid ${npk.potashKg} kg**. ${npk.note}`
    )
  }

  if ((q.includes('xorazm') || q.includes('shor') || q.includes('tuz') || q.includes('засол') || q.includes('salin')) && parts.length === 0) {
    parts.push(
      lang === 'ru'
        ? 'На засоленных почвах Хорезма (EC > 4 дСм/м) обязательна осенняя промывка 2,500–4,500 м³/га и очистка коллекторов. Для риса держите слой воды 5–8 см и применяйте сульфат аммония и Тиовит Джет (4–6 кг/га).'
        : lang === 'en'
          ? 'In saline Khorezm soils (EC > 4 dS/m), perform autumn leaching with 2,500–4,500 m³/ha and keep drainage ditches clear. Maintain 5–8 cm water depth for rice and use ammonium sulfate + Tiovit Jet (4–6 kg/ha).'
          : "Xorazm sho'rlangan tuprog'ida EC 4 dS/m dan yuqori bo'lsa, kuzda gektariga 2,500–4,500 m³ suv bilan 2–3 marta sho'r yuvish va zovurlarni tozalash shart. Sholi uchun suv qatlamini 5–8 sm saqlab, **Ammoniy sulfat** va **Tiovit Jet** (4-6 kg/ga) qo'llang."
    )
  }

  // 4. Almashlab ekish
  if (q.includes('almash') || q.includes('keyin') || q.includes('orniga') || q.includes('севооборот') || q.includes('rotat')) {
    for (const [cKey, info] of Object.entries(ROTATION_DB)) {
      if (q.includes(cKey)) {
        parts.push(`${cKey} → **${info.next}**: ${info.reason}`)
        break
      }
    }
  }

  // 5. Agar yuqoridagilarga to'g'ridan-to'g'ri tushmagan bo'lsa, RAG hujjatlaridan foydalanish (SoilGrids headerini chiqarmaymiz!)
  if (parts.length === 0 && ctx.ragEntries && ctx.ragEntries.length > 0) {
    const top = ctx.ragEntries[0]
    parts.push(`**${top.title_uz}:** ${top.summary_uz}`)
    if (ctx.ragEntries[1]) {
      parts.push(`(${ctx.ragEntries[1].title_uz}): ${ctx.ragEntries[1].summary_uz}`)
    }
  }

  if (parts.length === 0) {
    parts.push(
      lang === 'ru'
        ? 'Укажите культуру (томат, рис, хлопок, пшеница, дыня) и симптом (пожелтение, гниль, вредители или урожайность), либо загрузите фото листа в раздел **Vision Диагностика**.'
        : lang === 'en'
          ? 'Specify the crop (tomato, rice, cotton, wheat, melon) and issue (yellowing, rot, pests, or yield), or upload a leaf photo in **Vision Diagnosis** for instant analysis.'
          : "Savolingiz bo'yicha aniq agronomik yechim berishim uchun ekin turini (pomidor, sholi, paxta, bug'doy, qovun) va muammoni (barg sarg'ayishi, chirish, zararkunanda yoki hosildorlik) yozing — shuningdek **Vision Tashxis** bo'limiga barg rasmini yuklasangiz darhol aniqlab beraman."
    )
  }

  return parts.join('\n\n')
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
      description: `${d.symptoms.join('. ')}. Sharoit: ${d.conditions}.`,
      treatment: d.treatments.slice(0, 2).map((t) => ({
        name: t.name,
        method: `${t.dose} — ${t.frequency}`,
      })),
      prevention: d.prevention.slice(0, 3),
      yield_impact: `O'z vaqtida davolash bilan ${cropHint || 'ekin'} hosilining 15–30% yo'qotilishi oldi olinadi.`,
      yield_boost: [
        "Sug'orishni tonggi 06:00–08:30 ga o'tkazib, zamburug' namligini kamaytiring.",
        "Barg tiklanishi uchun kaliy sulfat (10 g/L) va dengiz o'ti biostimulyatori bering.",
      ],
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
    description: fb.description,
    treatment: fb.treatment,
    prevention: fb.prevention,
    yield_impact: "Erta davolash hosilning 20–30% qismini saqlab qoladi.",
    yield_boost: [
      "Tomchilatib sug'orishga o'tib suv va o'g'it samaradorligini +30% oshiring.",
      "Meva tugish fazasida kaliy va kalsiyli barg oziqlantirish qo'llang.",
    ],
    fallback_mode: true,
  }
}
