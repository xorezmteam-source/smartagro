'use client'

import React, { createContext, useContext, useState, useEffect } from 'react'

export type Lang = 'uz' | 'ru' | 'en'

interface Dict {
  nav: { home: string; diagnose: string; agronom: string; community: string; market: string; tagline: string; aiActive: string; profile: string; admin: string; logout: string }
  showcase: {
    badge: string
    heroTitle1: string
    heroTitleAccent: string
    heroLead: string
    startFree: string
    signIn: string
    gyroBtn: string
    gyroActive: string
    navVision: string
    navYield: string
    navRegions: string
    scanHeader: string
    detectedLabel: string
    sampleDisease: string
    sampleRx: string
    sampleYield: string
    yieldEyebrow: string
    yieldTitle1: string
    yieldTitleSpan: string
    yieldTitle2: string
    selectParams: string
    cropLabel: string
    areaLabel: string
    salinityLabel: string
    aiForecast: string
    extraIncome: string
    openFullPlan: string
    regionsEyebrow: string
    regionsTitle1: string
    regionsTitleSpan: string
    regionsTitle2: string
    footerBadge: string
    footerTitle: string
    footerSub: string
    footerBtn: string
  }
  voice: {
    livePrefix: string
    idleTitle: string
    idleSub: string
    askVoice: string
    listening: string
  }
  home: {
    cockpitBadge: string
    cockpitTitle1: string
    cockpitTitleSpan: string
    cockpitTitle2: string
    cockpitDesc: string
    scanBtnTitle: string
    scanBtnSub: string
    yieldBtnTitle: string
    yieldBtnSub: string
    quickActions: string
    tasksTitle: string
    refresh: string
    knowledgeCenter: string
  }
  agronom: {
    titlePrefix: string
    titleAccent: string
    subtitle: string
    clear: string
    placeholder: string
    listen: string
    stopListen: string
    greeting: string
  }
  diagnose: {
    heroTitle1: string
    heroTitleEm: string
    heroDesc: string
    uploadTitle: string
    uploadSub: string
    galleryBtn: string
    cameraBtn: string
    scanningTitle: string
    scanningSub: string
    descTitle: string
    treatTitle: string
    prevTitle: string
    yieldTitle: string
    feedbackTitle: string
    yesRight: string
    noWrong: string
    newScan: string
    askAi: string
  }
  auth: {
    loginBtn: string
    signupBtn: string
    tabPwd: string
    tabEmail: string
    tabSms: string
    tabReset: string
    forgotLink: string
    createAccount: string
    alreadyHave: string
    emailLabel: string
    pwdLabel: string
    nameLabel: string
  }
}

export const TRANSLATIONS: Record<Lang, Dict> = {
  uz: {
    nav: {
      home: 'Bosh sahifa',
      diagnose: 'Barg Tashxisi',
      agronom: 'AI Agronom',
      community: 'Hamjamiyat',
      market: 'Agro-Bozor',
      tagline: 'AQLLI DEHQONCHILIK',
      aiActive: 'AI FAOL',
      profile: 'Profil va Kredit Reytingi',
      admin: 'Agronom Tasdiqlash (/admin)',
      logout: 'Chiqish',
    },
    showcase: {
      badge: 'SMART AGRO AI · O‘ZBEKISTON',
      heroTitle1: 'O‘zbekiston Dalalari',
      heroTitleAccent: 'Yangi Avlod AI',
      heroLead:
        'Barg rasmini yuklang — mahalliy tasvir tahlili kasallikni aniqlaydi, aniq dori dozasini beradi, sun’iy yo‘ldosh dalangizni tekshiradi va hosildorlikni +35% gacha oshiradi.',
      startFree: 'Bepul Boshlash',
      signIn: 'Tizimga kirish',
      gyroBtn: 'Giraskop 3D',
      gyroActive: '3D Faol',
      navVision: 'Tasvir AI',
      navYield: 'Hosildorlik',
      navRegions: 'Hududlar',
      scanHeader: 'TASVIR TAHLILI · 3D',
      detectedLabel: 'ANIQLANGAN TASHXIS',
      sampleDisease: "Pomidor kech dog'lanishi",
      sampleRx: 'Ridomil Gold MZ 68 WG: 2.5 g/L suv, 7–10 kun oraliq.',
      sampleYield: 'Hosil himoyasi: +28% hosil saqlab qolinadi.',
      yieldEyebrow: 'HOSILDORLIK HISOBLAGICHI',
      yieldTitle1: 'Dalangiz uchun',
      yieldTitleSpan: 'hosildorlikni',
      yieldTitle2: 'hisoblang',
      selectParams: 'Dala parametrlarini tanlang',
      cropLabel: 'Ekin turi',
      areaLabel: 'Maydon (gektar)',
      salinityLabel: "Tuproq sho'rlanishi EC",
      aiForecast: 'AI PROGNOZ NATIJASI',
      extraIncome: "QO'SHIMCHA DAROMAD",
      openFullPlan: "To'liq rejani ochish →",
      regionsEyebrow: "O'ZBEKISTON BO'YLAB",
      regionsTitle1: 'Har bir hudud uchun',
      regionsTitleSpan: 'maxsus',
      regionsTitle2: 'agronomiya',
      footerBadge: "O'ZIMIZNING AI + SUN'IY YO'LDOSH + PAYME / CLICK",
      footerTitle: 'Bugun hosildorligingizni oshirishni boshlang',
      footerSub: 'Email, SMS yoki Telegram orqali 1 daqiqada hisob oching.',
      footerBtn: "Bepul Ro'yxatdan O'tish",
    },
    voice: {
      livePrefix: 'JONLI OVOZ',
      idleTitle: 'AI OVOZLI TAQDIMOT',
      idleSub: "SmartAgro AI imkoniyatlarini toza o'zbekcha ovozda eshiting yoki savol bering",
      askVoice: 'Ovozli Savol',
      listening: 'Eshitilmoqda...',
    },
    home: {
      cockpitBadge: 'Tasvir AI + Bilim Bazasi',
      cockpitTitle1: 'Kasallikni rasm orqali',
      cockpitTitleSpan: 'aniqlang',
      cockpitTitle2: 'va hosilni oshiring',
      cockpitDesc:
        "O'zimizning sun'iy intellekt bargni skanerlaydi, tasdiqlangan dori dozasini beradi va +25–45% hosildorlik rejasini tuzadi.",
      scanBtnTitle: 'Bargni Skanerlash',
      scanBtnSub: 'Rasmli AI tashxis',
      yieldBtnTitle: 'Hosildorlik +35%',
      yieldBtnSub: 'AI reja va foyda',
      quickActions: 'Tezkor harakatlar',
      tasksTitle: 'Vazifalar',
      refresh: 'Yangilash',
      knowledgeCenter: 'Bilim Markazi',
    },
    agronom: {
      titlePrefix: 'AI',
      titleAccent: 'Agronom',
      subtitle: "Ovozli savol + O'zbekiston va Xorazm tuproq konteksti",
      clear: 'Tozalash',
      placeholder: "Savolingizni yozing yoki ovozli so'rang...",
      listen: '🔊 Eshitish',
      stopListen: "⏹️ To'xtatish",
      greeting:
        "Assalomu alaykum! Men Smart Agro AI — sizning aqlli agronomingizman. Pomidor, sholi, paxta, bug'doy, meva-sabzavot kasalliklari, o'g'itlash, hosildorlikni oshirish yoki bozorga sotish bo'yicha istalgan savolingizni yozing!",
    },
    diagnose: {
      heroTitle1: 'Bargni surat',
      heroTitleEm: 'oling',
      heroDesc: "Tasvir AI kasallikni aniqlaydi, dori dozasini beradi va hosilni saqlaydi",
      uploadTitle: 'Suratni yuklang',
      uploadSub: 'yoki kameradan oling (avtomatik tezlashtiriladi)',
      galleryBtn: '📁 Galereyadan',
      cameraBtn: '📷 Kameradan',
      scanningTitle: "Tasvir AI suratni o'qimoqda...",
      scanningSub: 'Barg belgilari, kasallik va hosildorlik rejasi hisoblanmoqda',
      descTitle: '📋 Tavsif',
      treatTitle: '💊 Davolash',
      prevTitle: '🛡️ Oldini olish',
      yieldTitle: '📈 Hosildorlikni Saqlash va Oshirish',
      feedbackTitle: "📊 Tashxis to'g'rimi? (AI ni o'qitish uchun)",
      yesRight: "👍 Ha, to'g'ri",
      noWrong: "👎 Yo'q, xato",
      newScan: '🔄 Yangi tahlil',
      askAi: "💬 AI dan so'rash",
    },
    auth: {
      loginBtn: 'Tizimga kirish →',
      signupBtn: 'Hisob ochish →',
      tabPwd: '🔑 Parol',
      tabEmail: '✉️ Email',
      tabSms: '📱 SMS/TG',
      tabReset: '🔄 Tiklash',
      forgotLink: 'Parolni unutdingizmi?',
      createAccount: 'Yangi hisob ochish (Bepul)',
      alreadyHave: 'ALLAQACHON HISOB BOR',
      emailLabel: 'Email manzil',
      pwdLabel: 'Parol',
      nameLabel: 'Ismingiz',
    },
  },
  ru: {
    nav: {
      home: 'Главная',
      diagnose: 'Диагностика',
      agronom: 'ИИ Агроном',
      community: 'Сообщество',
      market: 'Агро-Маркет',
      tagline: 'УМНОЕ ЗЕМЛЕДЕЛИЕ',
      aiActive: 'ИИ АКТИВЕН',
      profile: 'Профиль и Кредитный Рейтинг',
      admin: 'Панель Агронома (/admin)',
      logout: 'Выйти',
    },
    showcase: {
      badge: 'SMART AGRO AI · УЗБЕКИСТАН',
      heroTitle1: 'Поля Узбекистана',
      heroTitleAccent: 'под защитой ИИ',
      heroLead:
        'Загрузите фото листа — локальный Vision ИИ определит болезнь, подберёт точную дозировку препаратов, проверит поле со спутника и повысит урожайность до +35%.',
      startFree: 'Начать бесплатно',
      signIn: 'Войти',
      gyroBtn: 'Гироскоп 3D',
      gyroActive: '3D Включён',
      navVision: 'Vision ИИ',
      navYield: 'Урожайность',
      navRegions: 'Регионы',
      scanHeader: 'ВИДЕО-СКАНЕР · 3D',
      detectedLabel: 'ДИАГНОЗ',
      sampleDisease: 'Фитофтороз томата',
      sampleRx: 'Ридомил Голд МЦ: 2.5 г/л воды, каждые 7–10 дней.',
      sampleYield: 'Защита урожая: сохраняет +28% урожая.',
      yieldEyebrow: 'КАЛЬКУЛЯТОР УРОЖАЙНОСТИ',
      yieldTitle1: 'Рассчитайте',
      yieldTitleSpan: 'потенциал урожая',
      yieldTitle2: 'для вашего поля',
      selectParams: 'Параметры участка',
      cropLabel: 'Культура',
      areaLabel: 'Площадь (га)',
      salinityLabel: 'Засоление почвы EC',
      aiForecast: 'ПРОГНОЗ ИИ',
      extraIncome: 'ДОП. ДОХОД',
      openFullPlan: 'Открыть полный план →',
      regionsEyebrow: 'ПО ВСЕМУ УЗБЕКИСТАНУ',
      regionsTitle1: 'Точная агрономия для',
      regionsTitleSpan: 'каждого',
      regionsTitle2: 'региона',
      footerBadge: 'СОБСТВЕННЫЙ ИИ + COPERNICUS NDVI + PAYME / CLICK',
      footerTitle: 'Увеличьте урожайность уже сегодня',
      footerSub: 'Регистрация по Email, SMS или Telegram за 1 минуту.',
      footerBtn: 'Создать аккаунт бесплатно',
    },
    voice: {
      livePrefix: 'ЖИВОЙ ГОЛОС',
      idleTitle: 'ГОЛОСОВАЯ ПРЕЗЕНТАЦИЯ ИИ',
      idleSub: 'Послушайте возможности SmartAgro AI или задайте вопрос голосом',
      askVoice: 'Голосовой вопрос',
      listening: 'Слушаю...',
    },
    home: {
      cockpitBadge: 'Vision ИИ + База знаний',
      cockpitTitle1: 'Определите болезнь',
      cockpitTitleSpan: 'по фото',
      cockpitTitle2: 'и увеличьте урожай',
      cockpitDesc:
        'Локальный ИИ сканирует листья, назначает проверенные препараты и строит план роста урожайности на +25–45%.',
      scanBtnTitle: 'Сканировать лист',
      scanBtnSub: 'Vision ИИ диагноз',
      yieldBtnTitle: 'Урожайность +35%',
      yieldBtnSub: 'ИИ план и доход',
      quickActions: 'Быстрые действия',
      tasksTitle: 'Задачи',
      refresh: 'Сбросить',
      knowledgeCenter: 'Центр знаний',
    },
    agronom: {
      titlePrefix: 'ИИ',
      titleAccent: 'Агроном',
      subtitle: 'Голосовой ввод + данные почв Узбекистана и Хорезма',
      clear: 'Очистить',
      placeholder: 'Напишите вопрос или задайте голосом...',
      listen: '🔊 Озвучить',
      stopListen: '⏹️ Стоп',
      greeting:
        'Здравствуйте! Я Smart Agro AI — ваш цифровой агроном. Спрашивайте о болезнях томата, риса, хлопка, пшеницы, удобрениях, повышении урожайности или сбыте урожая!',
    },
    diagnose: {
      heroTitle1: 'Сфотографируйте',
      heroTitleEm: 'лист',
      heroDesc: 'Vision ИИ определит болезнь, даст дозировку и план защиты урожая',
      uploadTitle: 'Загрузите фото',
      uploadSub: 'или сделайте снимок камерой (сжимается автоматически)',
      galleryBtn: '📁 Из галереи',
      cameraBtn: '📷 Камера',
      scanningTitle: 'Vision ИИ анализирует снимок...',
      scanningSub: 'Определяем симптомы, дозировку и план урожайности',
      descTitle: '📋 Описание',
      treatTitle: '💊 Лечение',
      prevTitle: '🛡️ Профилактика',
      yieldTitle: '📈 Сохранение и рост урожайности',
      feedbackTitle: '📊 Диагноз верный? (Для обучения ИИ)',
      yesRight: '👍 Да, верно',
      noWrong: '👎 Нет, ошибка',
      newScan: '🔄 Новый анализ',
      askAi: '💬 Спросить ИИ',
    },
    auth: {
      loginBtn: 'Войти в систему →',
      signupBtn: 'Создать аккаунт →',
      tabPwd: '🔑 Пароль',
      tabEmail: '✉️ Email',
      tabSms: '📱 SMS/TG',
      tabReset: '🔄 Сброс',
      forgotLink: 'Забыли пароль?',
      createAccount: 'Создать аккаунт (Бесплатно)',
      alreadyHave: 'УЖЕ ЕСТЬ АККАУНТ',
      emailLabel: 'Электронная почта',
      pwdLabel: 'Пароль',
      nameLabel: 'Ваше имя',
    },
  },
  en: {
    nav: {
      home: 'Home',
      diagnose: 'Vision Scan',
      agronom: 'AI Agronomist',
      community: 'Community',
      market: 'Market',
      tagline: 'PRECISION FARMING AI',
      aiActive: 'AI LIVE',
      profile: 'Profile & Credit Score',
      admin: 'Agronomist Review (/admin)',
      logout: 'Sign out',
    },
    showcase: {
      badge: 'SMART AGRO AI · UZBEKISTAN',
      heroTitle1: 'Uzbekistan Farms',
      heroTitleAccent: 'Powered by AI',
      heroLead:
        'Upload a leaf photo — our local Vision AI detects diseases, prescribes verified dosages, scans fields via satellite NDVI, and boosts yield up to +35%.',
      startFree: 'Start Free',
      signIn: 'Sign In',
      gyroBtn: 'Gyro 3D',
      gyroActive: '3D Active',
      navVision: 'Vision AI',
      navYield: 'Yield Engine',
      navRegions: 'Regions',
      scanHeader: 'VISION SCANNER · 3D',
      detectedLabel: 'DETECTED DIAGNOSIS',
      sampleDisease: 'Tomato Late Blight',
      sampleRx: 'Ridomil Gold MZ 68 WG: 2.5 g/L, 7–10 day interval.',
      sampleYield: 'Yield protection: saves +28% harvest.',
      yieldEyebrow: 'INTELLIGENT YIELD ENGINE',
      yieldTitle1: 'Calculate your',
      yieldTitleSpan: 'harvest boost',
      yieldTitle2: 'potential',
      selectParams: 'Configure field parameters',
      cropLabel: 'Crop type',
      areaLabel: 'Area (hectares)',
      salinityLabel: 'Soil salinity EC',
      aiForecast: 'AI YIELD FORECAST',
      extraIncome: 'EXTRA REVENUE',
      openFullPlan: 'Open full plan →',
      regionsEyebrow: 'ACROSS UZBEKISTAN',
      regionsTitle1: 'Tailored agronomy for',
      regionsTitleSpan: 'every',
      regionsTitle2: 'region',
      footerBadge: 'SELF-OWNED AI + COPERNICUS NDVI + PAYME / CLICK',
      footerTitle: 'Start boosting your harvest today',
      footerSub: 'Sign up in 1 minute with Email, SMS, or Telegram.',
      footerBtn: 'Create Free Account',
    },
    voice: {
      livePrefix: 'LIVE VOICE',
      idleTitle: 'AI VOICE DEMONSTRATION',
      idleSub: 'Listen to the SmartAgro AI tour or ask a farming question by voice',
      askVoice: 'Ask by Voice',
      listening: 'Listening...',
    },
    home: {
      cockpitBadge: 'Vision AI + Knowledge RAG',
      cockpitTitle1: 'Detect crop diseases',
      cockpitTitleSpan: 'by photo',
      cockpitTitle2: 'and boost yield',
      cockpitDesc:
        'Our local Vision AI inspects leaves, recommends verified treatments, and builds a +25–45% yield optimization plan.',
      scanBtnTitle: 'Scan Leaf',
      scanBtnSub: 'Vision AI diagnosis',
      yieldBtnTitle: 'Yield Boost +35%',
      yieldBtnSub: 'AI plan & ROI',
      quickActions: 'Quick actions',
      tasksTitle: 'Tasks',
      refresh: 'Reset',
      knowledgeCenter: 'Knowledge Hub',
    },
    agronom: {
      titlePrefix: 'AI',
      titleAccent: 'Agronomist',
      subtitle: 'Voice enabled + Uzbekistan & Khorezm soil context',
      clear: 'Clear',
      placeholder: 'Ask a question or speak...',
      listen: '🔊 Listen',
      stopListen: '⏹️ Stop',
      greeting:
        'Hello! I am Smart Agro AI — your digital agronomist. Ask me about tomato, rice, cotton, or wheat diseases, fertilizer plans, boosting yield, or growing market demand!',
    },
    diagnose: {
      heroTitle1: 'Capture a',
      heroTitleEm: 'leaf photo',
      heroDesc: 'Vision AI diagnoses diseases, prescribes doses, and protects yield',
      uploadTitle: 'Upload photo',
      uploadSub: 'or take a photo (auto-compressed to WebP)',
      galleryBtn: '📁 Gallery',
      cameraBtn: '📷 Camera',
      scanningTitle: 'Vision AI is inspecting image...',
      scanningSub: 'Analyzing leaf spots, treatment doses, and yield protection',
      descTitle: '📋 Description',
      treatTitle: '💊 Treatment',
      prevTitle: '🛡️ Prevention',
      yieldTitle: '📈 Yield Protection & Boost',
      feedbackTitle: '📊 Is this diagnosis accurate? (For AI training)',
      yesRight: '👍 Yes, accurate',
      noWrong: '👎 No, wrong',
      newScan: '🔄 New scan',
      askAi: '💬 Ask AI',
    },
    auth: {
      loginBtn: 'Sign In →',
      signupBtn: 'Create Account →',
      tabPwd: '🔑 Password',
      tabEmail: '✉️ Email',
      tabSms: '📱 SMS/TG',
      tabReset: '🔄 Reset',
      forgotLink: 'Forgot password?',
      createAccount: 'Create Account (Free)',
      alreadyHave: 'ALREADY REGISTERED',
      emailLabel: 'Email address',
      pwdLabel: 'Password',
      nameLabel: 'Full name',
    },
  },
}

interface LangContextValue {
  lang: Lang
  setLang: (l: Lang) => void
  t: Dict
}

const LangContext = createContext<LangContextValue>({
  lang: 'uz',
  setLang: () => {},
  t: TRANSLATIONS.uz,
})

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('uz')

  useEffect(() => {
    try {
      const saved = localStorage.getItem('smartagro_lang')
      if (saved === 'uz' || saved === 'ru' || saved === 'en') {
        setLangState(saved)
      }
    } catch {
      // ignore
    }
  }, [])

  const setLang = (next: Lang) => {
    setLangState(next)
    try {
      localStorage.setItem('smartagro_lang', next)
    } catch {
      // ignore
    }
  }

  return (
    <LangContext.Provider value={{ lang, setLang, t: TRANSLATIONS[lang] }}>
      {children}
    </LangContext.Provider>
  )
}

export function useLanguage() {
  return useContext(LangContext)
}

export function LanguageSwitcher({ dark = false }: { dark?: boolean }) {
  const { lang, setLang } = useLanguage()
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 2,
        padding: 3,
        borderRadius: 10,
        background: dark ? 'rgba(255,255,255,0.09)' : '#f1f5f9',
        border: dark ? '1px solid rgba(110,231,183,0.2)' : '1px solid #e2e8f0',
      }}
      role="group"
      aria-label="Tilni tanlash"
    >
      {(['uz', 'ru', 'en'] as Lang[]).map((code) => {
        const active = lang === code
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLang(code)}
            style={{
              padding: '4px 8px',
              borderRadius: 7,
              border: 'none',
              fontSize: 10.5,
              fontFamily: 'var(--mono)',
              fontWeight: 700,
              cursor: 'pointer',
              textTransform: 'uppercase',
              background: active ? '#10b981' : 'transparent',
              color: active ? '#fff' : dark ? 'rgba(248,250,252,0.75)' : '#475569',
              transition: 'all 0.2s ease',
            }}
          >
            {code}
          </button>
        )
      })}
    </div>
  )
}
