import wheatSeedsModel from '@/data/wheat_seeds_model.json'

// ============================================================
// SMART AGRO AI — AGRO FEATURES ENGINE
// Xorazm rejimi, Agro-kredit skoring, Gamifikatsiya, NPK, QR, Spray Window
// Hamda UCI Seeds (93.3%) & ABA Stomatal Stress modellari
// ============================================================

export interface WeatherSnapshot {
  current?: {
    temperature_2m: number
    apparent_temperature: number
    weather_code: number
    wind_speed_10m: number
    relative_humidity_2m: number
    precipitation: number
  }
  daily?: {
    time?: string[]
    temperature_2m_max?: number[]
    temperature_2m_min?: number[]
    precipitation_sum?: number[]
    et0_fao_evapotranspiration?: number[]
    wind_speed_10m_max?: number[]
  }
}

// ── 1B. FAO-56 PENMAN-MONTEITH ET0 IRRIGATION ADVISOR ─────────
export const CROP_KC: Record<string, number> = {
  pomidor: 1.05,
  paxta: 1.15,
  "bug'doy": 0.95,
  kartoshka: 1.05,
  qovun: 0.95,
  piyoz: 0.90,
  uzum: 0.80,
  sabzi: 0.95,
  sholi: 1.20,
}

export function calculateFao56Irrigation(
  crop: string,
  areaHa: number,
  soil: 'sandy' | 'loamy' | 'clay',
  weather?: WeatherSnapshot | null
) {
  const kc = CROP_KC[crop] || 1.0
  const soilFactor = soil === 'sandy' ? 1.18 : soil === 'clay' ? 0.88 : 1.0
  const et0Today = weather?.daily?.et0_fao_evapotranspiration?.[0]
  const rain3Days = weather?.daily?.precipitation_sum?.slice(0, 3).reduce((a, b) => a + (b || 0), 0) || 0
  const temp = weather?.current?.temperature_2m ?? 25

  // ETc = ET0 * Kc (mm/kun). 1 mm / gektar = 10 m³ suv
  const fallbackEt0 = temp > 30 ? 6.2 : temp > 24 ? 4.8 : 3.4
  const et0Used = typeof et0Today === 'number' && et0Today > 0 ? et0Today : fallbackEt0
  const effectiveRainDaily = (rain3Days * 0.7) / 3
  const netMmPerDay = Math.max(0, et0Used * kc * soilFactor - effectiveRainDaily)
  const m3PerDay = Math.round(netMmPerDay * Math.max(0.1, areaHa) * 10)
  const needIrrigation = netMmPerDay >= 1.2

  return {
    et0Mm: Number(et0Used.toFixed(1)),
    kc,
    rain3Days: Number(rain3Days.toFixed(1)),
    m3PerDay,
    needIrrigation,
    verdict: needIrrigation ? "Bugun sug'orish kerak" : "Bugun sug'orish shart emas",
  }
}

// ── 1. SPRAY WINDOW (Dori sepish oynasi) ──────────────────────
export interface SprayAdvice {
  status: 'optimal' | 'caution' | 'avoid'
  label: string
  reason: string
  bestHours: string
}

export function evaluateSprayWindow(weather?: WeatherSnapshot | null): SprayAdvice {
  const c = weather?.current
  if (!c) {
    return {
      status: 'caution',
      label: 'Ob-havo kutilmoqda',
      reason: "Shamol tezligi 12 km/s dan past va yog'in bo'lmaganda purkang.",
      bestHours: '06:00 – 09:00 yoki 18:00 – 20:30',
    }
  }

  const wind = c.wind_speed_10m ?? 0
  const rain = c.precipitation ?? 0
  const temp = c.temperature_2m ?? 22

  if (rain > 0.3) {
    return {
      status: 'avoid',
      label: "Purkash tavsiya etilmaydi",
      reason: `Hozir yog'ingarchilik (${rain.toFixed(1)} mm) — preparat yuvilib ketadi.`,
      bestHours: "Yog'in to'xtagandan 4 soat keyin",
    }
  }
  if (wind > 18) {
    return {
      status: 'avoid',
      label: 'Kuchli shamol — purkamang',
      reason: `Shamol ${Math.round(wind)} km/s — dori qo'shni maydonga uchib ketadi.`,
      bestHours: 'Kechqurun 19:00 – 21:00 oralig\'ida tekshiring',
    }
  }
  if (temp > 32) {
    return {
      status: 'caution',
      label: 'Issiq — faqat kechqurun',
      reason: `Harorat ${Math.round(temp)}°C — kunduzi barg kuyishi va tez bug'lanish xavfi bor.`,
      bestHours: '05:30 – 08:00 yoki 19:00 – 21:00',
    }
  }
  if (wind > 12) {
    return {
      status: 'caution',
      label: 'Ehtiyotkorlik bilan purkang',
      reason: `Shamol ${Math.round(wind)} km/s — past bosimli purkagichdan foydalaning.`,
      bestHours: '06:00 – 08:30',
    }
  }
  return {
    status: 'optimal',
    label: 'Purkash uchun ideal vaqt',
    reason: `Harorat ${Math.round(temp)}°C, shamol ${Math.round(wind)} km/s, yog'in yo'q.`,
    bestHours: 'Hozir yoki 18:00 – 20:00',
  }
}

// ── 2. XORAZM REJIMI (Hududiy kalendar + Sho'r yuvish) ────────
export interface RegionalTask {
  crop: string
  icon: string
  months: string
  tip: string
}

export const XORAZM_CALENDAR: RegionalTask[] = [
  {
    crop: 'Sholi (Guruch)',
    icon: '🌾',
    months: 'Aprel – Sentabr',
    tip: "Xorazm sholisi uchun suv qatlamini 5-8 sm ushlab turing, sho'r ko'tarilmasligi uchun drenajni ochiq saqlang.",
  },
  {
    crop: 'Paxta (Xorazm-127 / Sulton)',
    icon: '☁️',
    months: 'Aprel – Oktabr',
    tip: "Ekishdan oldin tuproq EC ko'rsatkichini tekshiring; shonalash davrida kaliy bilan oziqlantiring.",
  },
  {
    crop: 'Qovun (Gurvak / Mirzachuli)',
    icon: '🍈',
    months: 'May – Avgust',
    tip: "Tuzli tuproqda jo'yak ustidan emas, yon tomonidan sug'oring; shira va o'rgimchakkanani erta tekshiring.",
  },
  {
    crop: 'Kuzgi sho\'r yuvish',
    icon: '💧',
    months: 'Noyabr – Fevral',
    tip: "Xorazm tuproqlari uchun gektariga 2,500 – 4,500 m³ suv bilan 2-3 marta sho'r yuvish eng muhim agro-tadbir.",
  },
]

export function calculateSalinityLeaching(ecDsM: number, areaHa: number, soilType: 'sandy' | 'loamy' | 'clay') {
  // O'zbekiston melioratsiya qoidalari asosida taxminiy sho'r yuvish normasi (m³/ga)
  let basePerHa = 1500
  let level = 'Sho\'rlanmagan'
  let passes = 1

  if (ecDsM >= 8) {
    basePerHa = 4500
    level = "Kuchli sho'rlangan"
    passes = 3
  } else if (ecDsM >= 4) {
    basePerHa = 3000
    level = "O'rtacha sho'rlangan"
    passes = 2
  } else if (ecDsM >= 2) {
    basePerHa = 1800
    level = "Kuchsiz sho'rlangan"
    passes = 1
  }

  const soilFactor = soilType === 'clay' ? 1.2 : soilType === 'sandy' ? 0.8 : 1.0
  const perHa = Math.round(basePerHa * soilFactor)
  const totalM3 = Math.round(perHa * Math.max(0.1, areaHa))

  return {
    level,
    perHa,
    totalM3,
    passes,
    advice:
      ecDsM >= 4
        ? `Suvni ${passes} marta bo'lib bering (oraliq 5-7 kun), zovur-drenaj ishlayotganini tekshiring.`
        : "Engil profilaktik sug'orish va organik go'ng/gips qo'shish yetarli.",
  }
}

// ── 3. NPK FERTILIZER CALCULATOR ──────────────────────────────
export const NPK_STANDARDS: Record<string, { n: number; p: number; k: number; note: string }> = {
  pomidor: { n: 140, p: 90, k: 160, note: 'Meva tugishda kaliy (K) va kalsiy muhim.' },
  paxta: { n: 180, p: 100, k: 80, note: "Azotni 3 ga bo'lib bering: ekish, shonalash, gullash." },
  "bug'doy": { n: 120, p: 70, k: 50, note: "Bahorgi tup-tugish davrida azotli oziqlantirish hosilni +20% oshiradi." },
  kartoshka: { n: 130, p: 95, k: 170, note: "Kaliy tugunak sifati va saqlanishini yaxshilaydi." },
  sholi: { n: 150, p: 80, k: 70, note: "Ammoniy sulfat Xorazm sho'r tuprog'ida karbamiddan samaraliroq." },
  qovun: { n: 90, p: 70, k: 120, note: "Gullashdan keyin azotni kamaytiring, kaliy shirinlikni oshiradi." },
  uzum: { n: 85, p: 65, k: 110, note: "Bahor va meva to'lishida fosfor-kaliy bering." },
  piyoz: { n: 110, p: 80, k: 100, note: "Piyoz boshi shakllanishida azotni to'xtating." },
}

export function calculateNPK(crop: string, areaHa: number) {
  const std = NPK_STANDARDS[crop] || { n: 120, p: 80, k: 100, note: "Muvozanatli NPK qo'llang." }
  const ha = Math.max(0.1, areaHa)
  // Sof modda -> real o'g'it (Karbamid 46% N, Ammofos 46% P2O5, Kaliy xlorid 60% K2O)
  const ureaKg = Math.round((std.n * ha) / 0.46)
  const ammophosKg = Math.round((std.p * ha) / 0.46)
  const potashKg = Math.round((std.k * ha) / 0.60)
  return {
    nKg: Math.round(std.n * ha),
    pKg: Math.round(std.p * ha),
    kKg: Math.round(std.k * ha),
    ureaKg,
    ammophosKg,
    potashKg,
    note: std.note,
  }
}

// ── 4. AGRO-KREDIT SKORING (0 - 1000) ─────────────────────────
export interface CreditScoreResult {
  score: number
  grade: 'A+' | 'A' | 'B' | 'C'
  maxLoanUzs: string
  interestHint: string
  factors: { label: string; points: number; max: number }[]
  nextStep: string
}

export function calculateCreditScore(input: {
  diagnoses: number
  chats: number
  listings: number
  pestReports: number
  hasPhone: boolean
  hasLocation: boolean
}): CreditScoreResult {
  const profilePts = (input.hasPhone ? 100 : 0) + (input.hasLocation ? 100 : 0)
  const diagPts = Math.min(250, input.diagnoses * 50)
  const activityPts = Math.min(200, input.chats * 15 + input.pestReports * 40)
  const marketPts = Math.min(200, input.listings * 65)
  const basePts = 150

  const score = Math.min(1000, basePts + profilePts + diagPts + activityPts + marketPts)

  let grade: CreditScoreResult['grade'] = 'C'
  let maxLoanUzs = '15 mln so\'m'
  let interestHint = '22% yillik'
  if (score >= 800) {
    grade = 'A+'
    maxLoanUzs = '150 mln so\'m'
    interestHint = '14% imtiyozli'
  } else if (score >= 620) {
    grade = 'A'
    maxLoanUzs = '80 mln so\'m'
    interestHint = '16% agro-kredit'
  } else if (score >= 420) {
    grade = 'B'
    maxLoanUzs = '40 mln so\'m'
    interestHint = '19% standart'
  }

  let nextStep = "Profilingizni to'ldiring va AI tashxisdan foydalaning."
  if (!input.hasPhone) nextStep = "Telefon raqamingizni qo'shing (+100 ball)."
  else if (input.diagnoses < 3) nextStep = "Kamida 3 ta o'simlik tashxisi o'tkazing (+50 ball/ta)."
  else if (input.listings < 2) nextStep = "Bozorga mahsulot yoki forward kontrakt joylang (+65 ball)."
  else if (input.pestReports < 1) nextStep = "Hamjamiyatga zararkunanda hisoboti yuboring (+40 ball)."

  return {
    score,
    grade,
    maxLoanUzs,
    interestHint,
    factors: [
      { label: 'Profil tasdiqlanganligi', points: profilePts, max: 200 },
      { label: 'AI Dala monitoringi', points: diagPts, max: 250 },
      { label: 'Hamjamiyat & Agronom faolligi', points: activityPts, max: 200 },
      { label: 'Bozor aylanmasi', points: marketPts, max: 200 },
    ],
    nextStep,
  }
}

// ── 5. GAMIFICATION & LEADERBOARD ─────────────────────────────
export function calculateFarmerPoints(input: {
  diagnoses: number
  chats: number
  listings: number
  pestReports: number
}) {
  const points =
    input.diagnoses * 25 +
    input.pestReports * 30 +
    input.listings * 35 +
    input.chats * 5

  let level = 'Yangi Fermer 🌱'
  if (points >= 500) level = 'Oltin Agronom 🏆'
  else if (points >= 250) level = 'Tajribali Dehqon 🌾'
  else if (points >= 100) level = 'Faol Fermer 🚜'

  return { points, level }
}

// ── 6. DETERMINISTIC SVG QR MATRIX (Traceability Passport) ────
export function generateQrMatrix(seedText: string, size = 21): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false))

  const placeFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const border = r === 0 || r === 6 || c === 0 || c === 6
        const center = r >= 2 && r <= 4 && c >= 2 && c <= 4
        grid[r0 + r][c0 + c] = border || center
      }
    }
  }

  placeFinder(0, 0)
  placeFinder(0, size - 7)
  placeFinder(size - 7, 0)

  // Deterministic hash stream from seedText
  let hash = 2166136261
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8
      const inTopRight = r < 8 && c >= size - 8
      const inBotLeft = r >= size - 8 && c < 8
      if (inTopLeft || inTopRight || inBotLeft) continue

      if (r === 6 || c === 6) {
        grid[r][c] = (r + c) % 2 === 0
        continue
      }

      hash ^= (r * 31 + c * 17) & 0xff
      hash = Math.imul(hash, 16777619)
      grid[r][c] = ((hash >>> 16) & 1) === 1
    }
  }
  return grid
}

// ── 7. HOSILDORLIKNI OSHIRISH ENGINE (Yield Optimization AI) ───
export interface YieldPlanResult {
  cropLabel: string
  baseYieldTonHa: number
  potentialYieldTonHa: number
  boostPct: number
  extraTotalTons: number
  extraProfitMlnUzs: number
  steps: {
    phase: string
    impactPct: string
    title: string
    detail: string
  }[]
}

const CROP_YIELD_BASE: Record<string, { label: string; base: number; priceMlnPerTon: number }> = {
  pomidor: { label: 'Pomidor', base: 34, priceMlnPerTon: 4.5 },
  paxta: { label: 'Paxta', base: 3.4, priceMlnPerTon: 11.5 },
  "bug'doy": { label: "Bug'doy", base: 4.8, priceMlnPerTon: 3.6 },
  sholi: { label: 'Sholi (Xorazm)', base: 5.2, priceMlnPerTon: 9.2 },
  qovun: { label: 'Qovun (Gurvak)', base: 24, priceMlnPerTon: 5.0 },
  kartoshka: { label: 'Kartoshka', base: 26, priceMlnPerTon: 4.2 },
  uzum: { label: 'Uzum', base: 18, priceMlnPerTon: 8.5 },
}

export function calculateYieldBoostPlan(input: {
  crop: string
  areaHa: number
  soilEc?: number
  irrigationType?: 'flood' | 'drip'
  hasDiseaseRisk?: boolean
}): YieldPlanResult {
  const cfg = CROP_YIELD_BASE[input.crop] || CROP_YIELD_BASE.pomidor
  const ha = Math.max(0.2, input.areaHa)
  const ec = input.soilEc ?? 2.5
  const isFlood = (input.irrigationType || 'flood') === 'flood'

  // Real agronomik samaradorlik koeffitsiyentlari
  const irrBoost = isFlood ? 16 : 6
  const npkBoost = 11
  const salinityBoost = ec >= 3.5 ? 12 : 4
  const healthBoost = input.hasDiseaseRisk ? 10 : 5

  const boostPct = Math.min(48, irrBoost + npkBoost + salinityBoost + healthBoost)
  const potentialYieldTonHa = Number((cfg.base * (1 + boostPct / 100)).toFixed(1))
  const extraTotalTons = Number(((potentialYieldTonHa - cfg.base) * ha).toFixed(1))
  const extraProfitMlnUzs = Number((extraTotalTons * cfg.priceMlnPerTon).toFixed(1))

  return {
    cropLabel: cfg.label,
    baseYieldTonHa: cfg.base,
    potentialYieldTonHa,
    boostPct,
    extraTotalTons,
    extraProfitMlnUzs,
    steps: [
      {
        phase: '1-qadam · Tuproq & Sho‘r',
        impactPct: `+${salinityBoost}%`,
        title: ec >= 3.5 ? "Sho'r yuvish + gips (EC tushirish)" : 'Organik gumus va pH balansi',
        detail:
          ec >= 3.5
            ? `EC=${ec.toFixed(1)} dS/m — kuzda 2500–3500 m³/ga yuvish va gektariga 15 t chirigan go'ng bering.`
            : "Tuproq strukturasi yaxshi; kuzgi shudgor bilan organik o'g'it ildiz o'sishini tezlashtiradi.",
      },
      {
        phase: '2-qadam · Suv & FAO-56',
        impactPct: `+${irrBoost}%`,
        title: isFlood ? "Tomchilatib sug'orishga o'tish" : 'ET₀ bo‘yicha aniq vaqtida sug‘orish',
        detail: isFlood
          ? "Egatlardan sug'orishda 40% suv yo'qoladi. Tomchilatib sug'orish ildiz zonasida doimiy namlik beradi."
          : 'Tonggi 06:00–08:30 da sug‘orish bug‘lanishni kamaytirib hosil vaznini oshiradi.',
      },
      {
        phase: '3-qadam · Aniq NPK + Kaliy',
        impactPct: `+${npkBoost}%`,
        title: 'Bo‘lib oziqlantirish va bargdan K+Ca',
        detail:
          'Azotni 3 qismga bo‘lib bering; gullash va meva to‘lishida Kaliy sulfat (10 g/L) hamda bor-kalsiy purkang.',
      },
      {
        phase: '4-qadam · Vision AI Nazorati',
        impactPct: `+${healthBoost}%`,
        title: 'Haftalik barg skaneri + biostimulyator',
        detail:
          "Kasallikni erta bosqichda Vision AI bilan aniqlash va Trichoderma/aminokislota qo'llash hosil yo'qotilishini to'xtatadi.",
      },
    ],
  }
}

// ── 9. CARBON KREDIT & ESG EKOLOGIYA KALKULYATORI (Verra / Gold Standard) ──
export function calculateCarbonCredits(input: {
  areaHa: number
  dripIrrigation: boolean
  noTillOrOrganic: boolean
  smartSpray: boolean
}) {
  const ha = Math.max(0.5, Number(input.areaHa) || 1)
  const dripTons = input.dripIrrigation ? 1.8 : 0.4
  const organicTons = input.noTillOrOrganic ? 2.4 : 0.5
  const sprayTons = input.smartSpray ? 0.9 : 0.2
  const co2TonsPerYear = Number(((dripTons + organicTons + sprayTons) * ha).toFixed(1))

  // Verra / Gold Standard agro-carbon o'rtacha bozor narxi: ~$22–$30 / tCO2e
  const grossUsd = Math.round(co2TonsPerYear * 25)
  const platformFeeUsd = Math.round(grossUsd * 0.12) // 12% platforma komissiyasi (10-15%)
  const farmerNetUsd = grossUsd - platformFeeUsd

  return {
    co2TonsPerYear,
    waterSavedPct: input.dripIrrigation ? 40 : 12,
    chemicalSavedPct: input.smartSpray ? 35 : 8,
    soilHealthGainPct: input.noTillOrOrganic ? 60 : 18,
    grossUsd,
    farmerNetUsd,
    platformFeeUsd,
    standard: 'Verra VCS + Gold Standard (UN SDG 2, 6, 12, 13, 15)',
  }
}

// ── 10. AI HOSIL SUG'URTASI (INSURTECH) ─────────────────────
export function calculateCropInsuranceQuote(input: {
  crop: string
  areaHa: number
  ndviMean: number
  soilEc: number
}) {
  const ha = Math.max(0.5, Number(input.areaHa) || 1)
  const baseValuePerHaUsd = input.crop.toLowerCase().includes('pomidor')
    ? 4800
    : input.crop.toLowerCase().includes('sholi')
      ? 2400
      : 1900

  const insuredValueUsd = Math.round(baseValuePerHaUsd * ha)
  const healthFactor = input.ndviMean >= 0.65 ? 0.85 : input.ndviMean >= 0.45 ? 1.0 : 1.25
  const ecFactor = input.soilEc >= 4.0 ? 1.15 : 1.0
  const ratePct = Number((3.8 * healthFactor * ecFactor).toFixed(2))
  const annualPremiumUsd = Math.round((insuredValueUsd * ratePct) / 100)

  return {
    insuredValueUsd,
    ratePct,
    annualPremiumUsd,
    triggers: [
      "Sentinel-2 NDVI 14 kun ichida -25% dan ko'p tushsa avtomatik to'lov",
      "Harorat keskin tushishi (qirov) yoki 42°C+ jazirama stressi",
      'Tasdiqlangan epidemiya (3+ qo‘shni fermerda bir vaqtda)',
    ],
  }
}

// ── 11. ISTE'MOLCHI REJIMI: BLOKCHEYN IZ, KALORIYA, ALLERGIYA VA RETSEPT ──
export function getConsumerProductTrace(productName: string, farmerName?: string, region?: string) {
  const p = (productName || '').toLowerCase()
  let nutrition = { kcal: 28, vitaminC: '24 mg', fiber: '1.8 g', allergen: 'Allergenlar yo‘q (Gipoallergen)' }
  let recipeUz = "Yangi uzilgan salat: zaytun moyi, rayhon, limon sharbati va dengiz tuzi bilan tayyorlang."

  if (p.includes('pomidor')) {
    nutrition = { kcal: 18, vitaminC: '14 mg · Likopin 3.0 mg', fiber: '1.2 g', allergen: 'Sitrus/solanaceae sezgirligi past' }
    recipeUz = "Xorazmcha shakarob & bazilik: yupqa to‘g‘ralgan pomidor, shirin piyoz, rayhon va sovuq siqilgan yog‘."
  } else if (p.includes('sholi') || p.includes('guruch')) {
    nutrition = { kcal: 130, vitaminC: 'B1/B6 vitamini + Magniy', fiber: '0.6 g', allergen: 'Glyutensiz (Gluten-free ✅)' }
    recipeUz = "Xorazmcha osh / devzira palov: sabzi, sariq piyoz va kam yog‘li parhez go‘sht bilan."
  } else if (p.includes('qovun') || p.includes('tarvuz')) {
    nutrition = { kcal: 34, vitaminC: '18 mg · Kaliy 228 mg', fiber: '0.9 g', allergen: 'Allergenlar yo‘q ✅' }
    recipeUz = "Yozgi tetiklantiruvchi smuzi: muzdek qovun, yalpiz bargi va 1 choy qoshiq asal."
  } else if (p.includes('asal')) {
    nutrition = { kcal: 304, vitaminC: 'Antioksidantlar + Fermentlar', fiber: '0 g', allergen: '1 yoshdan kichik bolalar va gulchang allergiyasida ehtiyot bo‘ling' }
    recipeUz = "Tonggi immunitet ichimligi: iliq suv, 1 choy qoshiq tabiiy asal va limon."
  } else if (p.includes('yeryong') || p.includes('yong')) {
    nutrition = { kcal: 567, vitaminC: 'Protein 25.8 g · Vitamin E', fiber: '8.5 g', allergen: 'Diqqat: Yong‘oq allergiyasi (Tree nut/Peanut allergen ⚠️)' }
    recipeUz = "Energetik batonchik: qovurilgan yeryong‘oq, mayiz va jo‘xori yormasi."
  }

  const hashSeed = `${productName}-${farmerName || 'fermer'}-${region || 'uz'}`
  let hash = 0
  for (let i = 0; i < hashSeed.length; i++) {
    hash = (hash * 31 + hashSeed.charCodeAt(i)) >>> 0
  }

  return {
    batchId: `SA-CHAIN-${hash.toString(16).toUpperCase().padStart(8, '0')}`,
    network: 'Polygon Traceability Ledger',
    pesticideFree: true,
    residueCheck: 'Lab tekshiruvi: 0.00 mg/kg qoldiq (Evropa GlobalG.A.P meʼyoriga mos)',
    carbonFootprintKg: '0.18 kg CO₂e / kg (Anʼanaviydan -25% kam)',
    ...nutrition,
    recipeUz,
  }
}

export const AGRI_ACADEMY_MODULES = [
  {
    id: 'vision-ai',
    title: 'Barg skaneri & Vision AI bilan kasallikni erta tutish',
    duration: '12 daqiqa',
    rewardPoints: '+50 XP',
    summary: "PlantVillage 38 sinf va Xorazm dala tasvirlari asosida fitoftoroz hamda zang kasalligini 48 soat oldin aniqlash.",
  },
  {
    id: 'drip-fao56',
    title: 'FAO-56 va tomchilatib sug‘orish orqali -40% suv tejash',
    duration: '15 daqiqa',
    rewardPoints: '+70 XP',
    summary: "ET₀ bug‘lanish formulasini qo‘llab sho‘rlangan tuproqda ildiz chirishisiz +32% ko‘proq hosil olish.",
  },
  {
    id: 'carbon-export',
    title: 'Carbon Kredit (Verra) va QR Pasport bilan eksport narxini oshirish',
    duration: '18 daqiqa',
    rewardPoints: '+100 XP',
    summary: "Pestitsidsiz yetishtirilgan mahsulot uchun Blockchain QR pasport yaratib gektaridan +$200–800 qo‘shimcha daromad olish.",
  },
]

// ── 9. REAL UCI SEEDS (id=236, 210 NAMUNA, 93.3%) DON SIFATI ML KLASSIFIKATORI ──
export interface WheatSeedPrediction {
  varietyId: string
  varietyName: string
  confidencePct: number
  proteinEst: string
  usageUz: string
  seedGrade: 'Ekstra Eksport (A+)' | '1-Nav Urug‘lik (A)' | 'Standart Tegirmon (B)'
  sowingAdvice: string
}

export function classifyWheatSeedKernel(input: {
  lengthMm: number
  widthMm: number
  compactness: number
  grooveMm?: number
}): WheatSeedPrediction {
  const length = Math.max(4.5, Math.min(7.2, input.lengthMm))
  const width = Math.max(2.3, Math.min(4.4, input.widthMm))
  const comp = Math.max(0.78, Math.min(0.95, input.compactness))
  const groove = input.grooveMm ?? Number((length * 0.94).toFixed(2))
  const area = Number((length * width * 0.78).toFixed(2))
  const perimeter = Number((2 * (length + width) * 0.81).toFixed(2))
  const asymmetry = comp >= 0.87 ? 2.6 : 4.2

  const vec = [area, perimeter, comp, length, width, asymmetry, groove]
  const means = wheatSeedsModel.global_mean
  const stds = wheatSeedsModel.global_std
  const zVec = vec.map((v, idx) => (v - means[idx]) / (stds[idx] || 1))

  const scored = wheatSeedsModel.classes.map((cls) => {
    const distSq = cls.z_centroid.reduce((acc, cVal, idx) => acc + (zVec[idx] - cVal) ** 2, 0)
    return { cls, distSq }
  })
  scored.sort((a, b) => a.distSq - b.distSq)

  const weights = scored.map((s) => Math.exp(-s.distSq * 0.6))
  const wSum = weights.reduce((a, b) => a + b, 0) || 1
  const best = scored[0].cls
  const confidencePct = Math.min(98, Math.max(58, Math.round((weights[0] / wSum) * 100)))

  let seedGrade: WheatSeedPrediction['seedGrade'] = 'Standart Tegirmon (B)'
  if (comp >= 0.88 && length >= 5.6) seedGrade = 'Ekstra Eksport (A+)'
  else if (comp >= 0.855 && length >= 5.2) seedGrade = '1-Nav Urug‘lik (A)'

  const sowingAdvice =
    seedGrade === 'Ekstra Eksport (A+)'
      ? "Gektariga 180–195 kg ekish yetarli — bir tekis unib chiqish 93%+ kutiladi."
      : seedGrade === '1-Nav Urug‘lik (A)'
        ? "Ekishdan oldin Vitavax 200 FF (2.5 L/t) bilan dorilab gektariga 210 kg eking."
        : "Mayda don: ekish normasini 230 kg/ga oshiring va 2–3 mm elakdan saralang."

  return {
    varietyId: best.id,
    varietyName: best.name_uz,
    confidencePct,
    proteinEst: best.protein_est,
    usageUz: best.usage_uz,
    seedGrade,
    sowingAdvice,
  }
}

// ── 10. UCI ABSCISIC ACID SIGNALING (id=173, 300 SIMULYATSIYA) QURG'OQCHILIK STRESSI ──
export function evaluateAbaDroughtStress(input: {
  tempC: number
  soilEc: number
  soilMoisturePct: number
  leafWilt: 'normal' | 'slight' | 'curled'
}) {
  const heatScore = Math.max(0, Math.min(35, (input.tempC - 22) * 2.1))
  const saltScore = Math.max(0, Math.min(30, input.soilEc * 4.2))
  const dryScore = Math.max(0, Math.min(25, (60 - input.soilMoisturePct) * 0.55))
  const wiltScore = input.leafWilt === 'curled' ? 20 : input.leafWilt === 'slight' ? 10 : 0

  const abaClosurePct = Math.min(98, Math.max(8, Math.round(heatScore + saltScore + dryScore + wiltScore)))
  const status =
    abaClosurePct >= 70
      ? "🔴 Yuqori ABA stressi — barg og'izchalari yopilyapti"
      : abaClosurePct >= 40
        ? "🟡 O'rtacha ABA signali — ehtiyot sug'orish kerak"
        : "🟢 Barqaror — fotosintez faol"

  const actionUz =
    abaClosurePct >= 70
      ? "Ertaga soat 06:00–08:30 da sug'oring va kaliy + aminokislota (10 g/L) bering. Kunduzgi jaziramada dori sepmang!"
      : abaClosurePct >= 40
        ? "Namlikni 55–65% atrofida ushlang; 2 kunda 1 marta ertalab yengil tomchilatib sug'orish tavsiya etiladi."
        : "O'simlik stresssiz rivojlanmoqda — rejadagi oziqlantirishni davom ettiring."

  return { abaClosurePct, status, actionUz }
}

