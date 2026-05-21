# 🌱 Smart Agro AI

> O'zbekistondagi birinchi AI agronom platformasi — fermerlar uchun

**Tech stack:** Next.js 14 (App Router) · TypeScript · Tailwind CSS · Supabase · Claude Sonnet 4 (Anthropic API) · Open-Meteo

---

## 🚀 Deploy yo'l-yo'rig'i (qadam-baqadam)

Bu yo'riq O'zbek tilida. Texnik tajriba shart emas — har bir qadamga rioya qiling.

### ✅ 1-qadam: Loyihani lokal yuklab oling

ZIP fayldagi `smartagro` papkasini ish stolingizga (yoki Hujjatlarga) chiqaring.

### ✅ 2-qadam: GitHub'ga yuklash

1. GitHub'da yangi repository yarating:
   - https://github.com/new
   - Repository name: `smartagro`
   - Public yoki Private — farqi yo'q
   - **"Add a README"** ni belgilamang (bizda allaqachon bor)
   - "Create repository" bosing

2. Terminal/Komand prompt'ni oching va loyiha papkasiga kiring:

   **Windows:**
   ```cmd
   cd C:\Users\Sizning_Ismingiz\Desktop\smartagro
   ```

   **Mac:**
   ```bash
   cd ~/Desktop/smartagro
   ```

3. Quyidagi buyruqlarni navbati bilan kiriting (GITHUB-USERNAME ni o'zingiznikiga almashtiring):

   ```bash
   git init
   git add .
   git commit -m "Smart Agro AI — initial commit"
   git branch -M main
   git remote add origin https://github.com/GITHUB-USERNAME/smartagro.git
   git push -u origin main
   ```

   Agar `git` topilmasa, [git-scm.com](https://git-scm.com/downloads) dan o'rnating.

### ✅ 3-qadam: Vercel'da deploy qilish

1. https://vercel.com/new ga kiring (GitHub bilan kirgan bo'lishingiz kerak)

2. "Import Git Repository" — yuqorida yaratgan `smartagro` repo'ni tanlang → **Import**

3. **"Configure Project"** ekrani ochiladi:
   - Framework Preset: **Next.js** (avtomatik aniqlanadi)
   - Root Directory: `./` (o'zgartirmang)
   - Build Command: avtomatik
   - Output Directory: avtomatik

4. **Environment Variables** bo'limi — bu yerga quyidagi 3 ta o'zgaruvchini qo'shing:

   | Name | Value |
   |------|-------|
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://your-project.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `sb_publishable_xxxxx` (Supabase dashboard'dan) |
   | `ANTHROPIC_API_KEY` | `sk-ant-api03-...` (Anthropic console'dan) |

   Har bir `Add` bosib qo'shing. **Service role key kerak emas!**

5. **Deploy** tugmasini bosing → 2-3 daqiqa kuting

6. Tayyor! Sizga `smartagro-xxxxx.vercel.app` ko'rinishida URL beriladi.

### ✅ 4-qadam: Subdomain (ixtiyoriy)

URL'ni `smartagro.vercel.app` ga o'zgartirish uchun:

1. Vercel dashboard → Sizning loyihangiz → **Settings → Domains**
2. **Edit** → `smartagro` deb yozing → **Save**
3. Agar band bo'lsa, boshqa nom tanlang: `smartagro-uz`, `smartagro-app`, va h.k.

### ✅ 5-qadam: Supabase Auth sozlamalari

Email tasdiqlashni o'chirish (demo uchun qulay):

1. Supabase Dashboard → loyihangiz → **Authentication → Settings**
2. **Email Auth** bo'limida:
   - **Confirm email** — `OFF` (o'chiring)
3. **Site URL** ni qo'shing: `https://smartagro.vercel.app` (yoki sizning URL)
4. **Redirect URLs** ga ham qo'shing: `https://smartagro.vercel.app/**`

Bu sozlama bilan foydalanuvchilar email tasdiqlamasdan darhol kirishlari mumkin.

### ✅ 6-qadam: Test qilish

1. `smartagro.vercel.app` ga kiring
2. **"Ro'yxatdan o'tish"** → akkaunt yarating
3. Bosh sahifa ochilishi kerak — ob-havo, tezkor harakatlar
4. **🌱 Agronom** → "Pomidor barglari sariqaribdi" deb yozing → Claude javob beradi
5. **🔬 Tashxis** → barg surati yuklang → AI kasallikni aniqlaydi
6. **👥 Hamjamiyat** → zararkunanda hisoboti bering — xaritada paydo bo'ladi

---

## 🛠 Mahalliy ishga tushirish (development)

```bash
npm install
cp .env.example .env.local
# .env.local ichida real qiymatlarni yozing
npm run dev
# http://localhost:3000 ochiladi
```

---

## 📁 Loyiha tuzilishi

```
smartagro/
├── app/
│   ├── (main)/             # Auth-talab sahifalar
│   │   ├── page.tsx        # Bosh sahifa
│   │   ├── diagnose/       # AI kasallik tashxisi
│   │   ├── agronom/        # AI chat
│   │   ├── community/      # Zararkunanda xaritasi + birga sotib olish
│   │   ├── market/         # Bozor + narxlar
│   │   ├── profile/        # Foydalanuvchi profili
│   │   └── layout.tsx      # Asosiy layout (TopBar + BotNav)
│   ├── api/
│   │   ├── agronom/        # POST /api/agronom — Claude chat
│   │   └── diagnose/       # POST /api/diagnose — Claude Vision
│   ├── login/              # Tizimga kirish
│   ├── signup/             # Ro'yxatdan o'tish
│   ├── globals.css         # Design system
│   └── layout.tsx          # Root layout
├── components/
│   ├── modals/             # 5 ta modal (sug'orish, almashlab ekish, va h.k.)
│   ├── BotNav.tsx          # Pastki navigatsiya
│   ├── HomeClient.tsx      # Bosh sahifa (client)
│   ├── Toast.tsx           # Toast bildirishnomalari
│   ├── TopBar.tsx          # Yuqori panel
│   └── WeatherCard.tsx     # Real ob-havo kartochkasi
├── lib/
│   ├── anthropic.ts        # Claude client + system prompts
│   ├── constants.ts        # I18N + ekin/tuproq DB
│   └── supabase/
│       ├── client.ts       # Browser client
│       ├── middleware.ts   # Auth refresh
│       └── server.ts       # Server client
├── middleware.ts           # Auth route protection
├── next.config.js
├── package.json
├── tailwind.config.ts
└── tsconfig.json
```

---

## 🧠 AI arxitekturasi

### Disease Detection (Tashxis)
- **Model:** Claude Sonnet 4 Vision (`claude-sonnet-4-20250514`)
- **Input:** Foydalanuvchi rasm yuklaydi (max 5MB)
- **Process:** Frontend → base64 → `/api/diagnose` → Anthropic Vision API
- **Output:** Strukturali JSON (kasallik nomi, jiddiyligi, ishonchlilik, davolash, oldini olish)
- **Storage:** Tashxislar `diagnoses` jadvalida saqlanadi

### AI Agronom (Chat)
- **Model:** Claude Sonnet 4 (`claude-sonnet-4-20250514`)
- **Context window:** so'nggi 20 ta xabar
- **System prompt:** O'zbek tilida, qisqa va aniq, mahalliy preparatlarni biluvchi agronom
- **Voice input:** Web Speech API (uz-UZ → ru-RU fallback)
- **Voice output:** Web Speech Synthesis (qisqa javoblar uchun)
- **Storage:** Suhbatlar `chat_messages` jadvalida saqlanadi

### Why Claude over ML model?
Capstone uchun "Bring Your Own ML" o'rniga foundation model afzalliklari:
- ✅ 50+ kasallikni hech qanday train qilmasdan aniqlaydi
- ✅ O'zbek tilida native javob
- ✅ Kontekst — nafaqat kasallik, balki davolash strategiyasi
- ✅ Kam infrastructure (GPU server kerak emas)
- ✅ Test qilingan, ishonchli

---

## 💰 Narx (Anthropic API)

- **Bitta tashxis:** ~$0.003-0.005 (~40-60 so'm)
- **Bitta chat javobi:** ~$0.001-0.002 (~15-25 so'm)
- **$20 kredit bilan:** taxminan 4000-5000 ta operatsiya

Premium tier (kelajakda) bilan bu narxlar fermerlardan qoplanadi.

---

## 🔒 Xavfsizlik

- ✅ Row Level Security (RLS) Supabase'da yoqilgan — har bir foydalanuvchi faqat o'zining ma'lumotlarini ko'radi
- ✅ Service role key faqat backend'da, frontend'ga oshkor qilinmagan
- ✅ Anthropic API key faqat server-side route'larda
- ✅ Middleware barcha protected route'larni himoya qiladi
- ✅ Auth tokenlar HTTP-only cookie'larda

---

## 📊 Database sxemasi

| Jadval | Tavsif |
|--------|--------|
| `profiles` | Foydalanuvchi ma'lumotlari (auto-yaratiladi signup'da) |
| `diagnoses` | AI tashxislari tarixi |
| `chat_messages` | AI suhbatlar |
| `pest_reports` | Zararkunanda hisobotlari (jamoaviy) |
| `group_buys` | Birga sotib olish takliflari |
| `group_buy_members` | Kim qaysi guruhga qo'shilgan |
| `marketplace_listings` | Bozordagi e'lonlar |

---

## 🐛 Muammolar va yechimlari

### "Failed to fetch" xatosi
→ Environment variables noto'g'ri. Vercel → Settings → Environment Variables ni tekshiring.

### Tashxis ishlamayapti
→ `ANTHROPIC_API_KEY` to'g'ri kiritilganligini tekshiring. Console.anthropic.com'da kreditni tekshiring.

### Signup'da "Email confirmation required"
→ Supabase → Authentication → Settings → "Confirm email" ni o'chiring.

### Build xatolari
→ Vercel Logs'ni ko'ring. Ko'p hollarda environment variables yo'qligi sabab.

---

## 🎓 INHA University Tashkent — Capstone Project

**Loyiha nomi:** Smart Agro AI Platform  
**Yo'nalish:** Computer Science / AI Applications  
**Asosiy texnologiya:** Foundation Model (Claude Sonnet 4) + Real-time data fusion

### Capstone uchun muhim nuqtalar:
1. **Real ishlaydigan platform** — demo emas, production-ready
2. **Multi-modal AI** — text (chat) + vision (disease detection) + voice (input/output)
3. **Real ma'lumotlar:** Open-Meteo (ob-havo), Sentinel-2 (sun'iy yo'ldosh - kelajakda)
4. **Lokalizatsiya:** O'zbek tili native, mahalliy preparatlar, viloyatlar, ekinlar
5. **Hamjamiyat asosida:** Jamoaviy zararkunanda hisobotlari, birga sotib olish — network effect
6. **Iqtisodiy model:** Bepul tier + Premium (kelajakda) + Carbon credit (uzoq muddatli)

---

## 📞 Aloqa

INHA University Tashkent · 2026

**Repository:** [GitHub](https://github.com/xorezmteam-source/smartagro)  
**Live demo:** [smartagro-zeta.vercel.app](https://smartagro-zeta.vercel.app)

---

🌱 *Made with care for O'zbekiston farmers*
