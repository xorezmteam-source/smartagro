// ============================================================
// I18N — O'zbek tilidagi matnlar
// ============================================================
export const L = {
  appName: "Smart Agro AI",
  appTagline: "O'zbekistonning birinchi AI agronom platformasi",
  home: "Bosh",
  diagnose: "Tashxis",
  agronom: "Agronom",
  community: "Hamjamiyat",
  market: "Bozor",
  
  // Auth
  signIn: "Kirish",
  signUp: "Ro'yxatdan o'tish",
  signOut: "Chiqish",
  email: "Email",
  password: "Parol",
  fullName: "To'liq ism",
  emailPlaceholder: "siz@example.com",
  passwordPlaceholder: "kamida 6 ta belgi",
  haveAccount: "Akkauntingiz bormi?",
  noAccount: "Akkaunt yo'qmi?",
  signInWithEmail: "Email bilan kirish",
  createAccount: "Akkaunt yaratish",
  loadingAuth: "Kutib turing...",
  authError: "Xatolik yuz berdi. Qaytadan urinib ko'ring.",
  emailExists: "Bu email allaqachon ishlatilgan",
  invalidLogin: "Email yoki parol noto'g'ri",
  
  // Weather
  feels: "sezgi",
  wind: "Shamol",
  humidity: "Namlik",
  rain: "Yog'in",
  
  // Quick actions
  quickActions: "Tezkor harakatlar",
  qaScan: "Skanerla",
  qaWater: "Suv",
  qaPest: "Zararkunanda",
  qaMarket: "Sotish",
  qaCarbon: "Carbon",
  qaRotation: "Almashlab",
  qaGroup: "Birga ol",
  qaTwin: "Dala",
  
  // Diagnose
  diagTitle: "Bargni surat oling",
  diagDesc: "AI 50+ kasallikni 92%+ aniqlik bilan aniqlaydi",
  uploadZoneTitle: "Suratni yuklang",
  uploadZoneSub: "yoki kameradan oling",
  chooseFile: "Galereyadan",
  useCam: "Kameradan",
  diagnosing: "Tahlil qilinmoqda...",
  diseaseDetected: "Kasallik aniqlandi",
  plantHealthy: "Sog'lom o'simlik",
  confidence: "Ishonchlilik",
  description: "Tavsif",
  treatment: "Davolash",
  prevention: "Oldini olish",
  newDiagnosis: "Yangi tashxis",
  recentDiagnoses: "So'nggi tashxislar",
  noResultsYet: "Hali tashxislar yo'q",
  
  // Chat
  chatGreeting: "Assalomu alaykum! Men Smart Agro AI — sizning AI agronomingiz. Pomidor, paxta, bug'doy, sabzavotlar — qaysi ekin bo'yicha yordam kerak?",
  chatPlaceholder: "Savolingizni yozing yoki ovozli so'rang...",
  listenStart: "Eshitilmoqda...",
  micUnavail: "Mikrofon ruxsat berilmadi",
  suggestions: [
    "Pomidor barglari sariqaribdi",
    "Paxtaga qachon sug'orish kerak?",
    "Bugun preparatlash kerakmi?",
    "Hosildorlikni qanday oshiraman?"
  ],
  
  // Community
  pestMap: "Zararkunanda xaritasi",
  pestMapDesc: "Fermerlar real-vaqtda hisobot beradi. Yaqin atrofda nima xavf borligini biling.",
  reportPest: "Hisobot berish",
  recentReports: "So'nggi hisobotlar",
  groupBuy: "Birga sotib olish",
  groupBuyDesc: "Fermerlar birlashib ulgurji narxda urug', o'g'it, dori oladi.",
  join: "Qo'shilish",
  joined: "Qo'shildingiz ✓",
  full: "To'ldi",
  
  // Market
  sell: "Sotish",
  buy: "Sotib olish",
  prices: "Narxlar",
  yourListings: "Sizning mahsulotlaringiz",
  addProduct: "+ Qo'shish",
  priceTitle: "Narx bashorati",
  bestSellDay: "Eng yaxshi sotuv kuni",
  
  // Misc
  loading: "Yuklanmoqda...",
  error: "Xatolik",
  retry: "Qaytadan urinish",
  cancel: "Bekor qilish",
  save: "Saqlash",
  submit: "Yuborish",
  
  weatherCodes: {
    0: "Quyoshli", 1: "Asosan oydin", 2: "Qisman bulutli", 3: "Bulutli",
    45: "Tumanli", 48: "Tumanli", 51: "Yengil yomg'ir", 53: "Yomg'ir",
    55: "Kuchli yomg'ir", 61: "Yomg'ir", 63: "O'rta yomg'ir", 65: "Kuchli yomg'ir",
    71: "Qor", 73: "Qor", 75: "Kuchli qor", 80: "Yomg'ir tushadi",
    81: "Sel", 82: "Kuchli sel", 95: "Momaqaldiroq"
  } as Record<number, string>,
  weatherIcon: {
    0: "☀️", 1: "🌤️", 2: "⛅", 3: "☁️", 45: "🌫️", 48: "🌫️",
    51: "🌦️", 53: "🌧️", 55: "🌧️", 61: "🌧️", 63: "🌧️", 65: "🌧️",
    71: "🌨️", 73: "🌨️", 75: "❄️", 80: "🌦️", 81: "⛈️", 82: "⛈️", 95: "⛈️"
  } as Record<number, string>,
}

// ============================================================
// CROP ROTATION KNOWLEDGE
// ============================================================
export const ROTATION_DB: Record<string, { next: string; icon: string; reason: string }> = {
  "paxta": { next: "bug'doy", icon: "🌾", reason: "Paxta tuproqdagi azotni sezilarli kamaytiradi. Bug'doy chuqur ildiz tarqatib, tuproq strukturasini tiklaydi va organik moddalarni qaytaradi." },
  "bug'doy": { next: "loviya", icon: "🫛", reason: "Bug'doydan keyin dukkakli ekinlar (loviya, mosh) tuproqqa azotni qaytaradi. Bu tabiiy 'yashil o'g'it' usuli." },
  "pomidor": { next: "sarimsoq", icon: "🧄", reason: "Pomidor — solanaceous oilasi, tuproq kasalliklari to'playdi. Sarimsoq va piyozdoshlar tabiiy fungitsid bo'lib, tuproqni sterilizatsiya qiladi." },
  "kartoshka": { next: "karam", icon: "🥬", reason: "Kartoshka tuproqdan kaliyni ko'p oladi. Krestoguldoshlar (karam, salat) boshqa oziq elementlardan foydalanib, tuproqni 'dam oldiradi'." },
  "qovun": { next: "javdar", icon: "🌿", reason: "Qovun tuproqdan ko'p suv va organik moddani oladi. Javdar yoki arpa siderat sifatida tuproqni boyitadi." },
  "piyoz": { next: "pomidor", icon: "🍅", reason: "Piyozdan keyin solanaceous yaxshi o'sadi. Piyoz qoldirgan fitontsidlar pomidor kasalliklarini kamaytiradi." }
}

export const CROP_OPTIONS = [
  { id: "paxta", name: "Paxta", icon: "☁️" },
  { id: "bug'doy", name: "Bug'doy", icon: "🌾" },
  { id: "pomidor", name: "Pomidor", icon: "🍅" },
  { id: "kartoshka", name: "Kartoshka", icon: "🥔" },
  { id: "qovun", name: "Qovun", icon: "🍈" },
  { id: "piyoz", name: "Piyoz", icon: "🧅" },
  { id: "uzum", name: "Uzum", icon: "🍇" },
  { id: "sabzi", name: "Sabzi", icon: "🥕" }
]

// Water needs per crop (mm/week baseline)
export const CROP_WATER: Record<string, number> = {
  "paxta": 55, "bug'doy": 35, "pomidor": 50, "kartoshka": 40,
  "qovun": 45, "piyoz": 38, "uzum": 30, "sabzi": 42
}

export const SOIL_COEF: Record<string, number> = {
  "sandy": 1.25, "loamy": 1.0, "clay": 0.8
}

// ============================================================
// FALLBACK DISEASE DB (used when Claude Vision unavailable)
// ============================================================
export const FALLBACK_DISEASES = [
  {
    name: "Pomidor erta dog'lanish",
    sci: "Alternaria solani",
    severity: "moderate",
    description: "Tuproqdagi zamburug'lar barglarda jigarrang konsentrik dog'lar hosil qiladi.",
    treatment: [
      { name: "Mancozeb 75% WP", method: "2 g/litr suv, 7 kunda bir 3 marta" },
      { name: "Bordo aralashmasi 1%", method: "Ekologik variant" }
    ],
    prevention: ["3 yil ekin almashlab ekish", "Tomchilatib sug'orish"]
  }
]
