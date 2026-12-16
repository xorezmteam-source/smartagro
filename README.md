<div align="center">

# 🌾 Fermerchi (`fermerchi.uz`)

**AI-Powered Agritech Ecosystem for Uzbekistan — Plant Vision Diagnostics, Scientific RAG, Self-Hosted LLM Council, Agro-FinTech & Telegram Bot**

[![Live Demo](https://img.shields.io/badge/Live_Demo-fermerchi.uz-10b981?style=for-the-badge&logo=vercel&logoColor=white)](https://smartagro-zeta.vercel.app)
[![Telegram Bot](https://img.shields.io/badge/Telegram-@SmartAgroUzBot-26A5E4?style=for-the-badge&logo=telegram&logoColor=white)](https://t.me/SmartAgroUzBot)
[![Next.js 14](https://img.shields.io/badge/Next.js_14-TypeScript-000000?style=for-the-badge&logo=nextdotjs)](https://nextjs.org/)
[![TensorFlow](https://img.shields.io/badge/Vision_ML-EfficientNetV2S_/_TFLite-FF6F00?style=for-the-badge&logo=tensorflow&logoColor=white)](ml_pipeline/train_unified_vision.py)

</div>

---

## 🎯 Why Fermerchi?

Farmers across Uzbekistan (especially high-salinity zones like **Khorezm & Karakalpakstan**) lose **20–35% of yield** annually to late blight, wheat yellow rust, rice blast, cotton bollworm, and miscalculated irrigation/salinity leaching.

**Fermerchi** delivers instant agronomy intelligence with **zero friction**:
- **0 MB Web Demo:** Try instant leaf diagnosis directly on `/` (`/api/demo-diagnose`) without creating an account.
- **Telegram-Native AI (`@SmartAgroUzBot`):** Farmers send a **leaf photo**, **GPS location pin**, or **voice/text** inside Telegram and receive diagnosis, verified dosage, live weather/spray windows, and `$0` 6-digit OTP web login.
- **100% Uzbek-First UX (UZ / RU / EN):** Plain-language guidance, 1-tap visual soil salinity presets + `1:5` home salinity formula, and interactive `!` explanations.

---

## 🧠 AI & Machine Learning Architecture

```text
Farmer (Web / PWA / Expo Android / @SmartAgroUzBot)
   │
   ├──► 1. Live Field Context
   │       ├─ Open-Meteo (16-day forecast, wind, FAO-56 ET₀)
   │       └─ ISRIC SoilGrids v2.0 (14 Uzbekistan regions: pH, clay, sand, salinity risk)
   │
   ├──► 2. Hybrid Scientific RAG (118 verified entries · 146 training pairs)
   │       ├─ PubMed E-utilities (21 peer-reviewed crop protection studies)
   │       ├─ arXiv Atom API & OpenAlex (FAO / CABI-indexed open literature)
   │       └─ UCI Plant Biology & Agronomy (Seeds, Abscisic Acid Stress, 100 Leaves, Folio)
   │
   └──► 3. Multi-Model Inference & Double-Training Loop
           ├─ EfficientNetV2S / B0 / ConvNeXt-Tiny unified classifier (Keras + offline TFLite)
           ├─ UCI Seeds Wheat Geometry Classifier (93.3% accuracy across Kama / Rosa / Canadian)
           ├─ Abscisic Acid (ABA) Stomatal Drought-Closure Stress Model (300 bio-simulations)
           ├─ Self-hosted Ollama AI Council + FastAPI Vision microservice (zero external AI keys)
           └─ Agronomist verification (/admin) -> Supabase feedback -> Jenkins auto-retraining
```

---

## ✨ Core Modules (36 Production Routes)

| Module | Route / File | Capabilities |
|---|---|---|
| **Cinematic Landing + Live Demo** | `app/page.tsx`, `/api/demo-diagnose` | Local `/videos/*.mp4` drone flyovers, 6DoF Gyroscope 3D scanner, unauthenticated leaf photo test, interactive yield & `1:5` salinity simulator |
| **3-Mode Agro Laboratoriya** | `app/(main)/diagnose/page.tsx` | **1)** Leaf/pest scanner (800px client compression + offline queue + `<70%` uncertainty gate) · **2)** Wheat Seed Quality ML grader (`93.3%`) · **3)** ABA Drought & Stomatal Stress predictor |
| **Telegram AI Agronomist** | `/api/telegram`, `/api/auth/telegram-otp` | Photo & uncompressed file diagnosis, GPS live irrigation/spray windows, regional epidemic radar, `$0` 6-digit OTP login |
| **AI Agronomist Chat** | `app/(main)/agronom/page.tsx` | Bilingual Latin/Cyrillic Uzbek Q&A grounded in RAG citations + voice input |
| **Community & Epidemic Radar** | `app/(main)/community/page.tsx` | Anonymous pest outbreak map, group-buy co-ops, gamified farmer leaderboard |
| **Marketplace & Traceability** | `app/(main)/market/page.tsx` | Crop listings, Polygon QR batch passport, Payme/Click payment orders |
| **Agronomist Review Panel** | `app/(main)/admin/page.tsx` | Human-in-the-loop verification of farmer corrections for double training |
| **Mobile App & Pitch** | `mobile/`, `app/pitch/page.tsx` | React Native (Expo) Android APK build + 2026 investor deck & unit economics |

---

## 📊 Datasets & Training Pipeline

| Pipeline | Details | Script |
|---|---|---|
| **Multi-Dataset Downloader** | License-gated catalog across **PlantVillage** (54,284), **PlantDoc** (2,555), **100 Leaf Species** (1,600), **Folio** (637), **Rice**, **Wheat Rust**, **Cotton**, **CropDiseases**, **Fruits-360**, **UCI Seeds**, **ABA Signaling**, **Iris**, **Oxford-102** (+ R&D opt-in for **IP102**, **PlantWild**, **Cassava**, **AI Challenger**) | [`data_pipeline/download_data.py`](data_pipeline/download_data.py) |
| **Image Sanitizer & Splitter** | Multi-threaded RGB normalization, MD5 deduplication (`59,076` clean images across `198` source folders, `0` corrupt), deterministic `80/10/10` `train/val/test` split | [`data_pipeline/prepare_images.py`](data_pipeline/prepare_images.py) |
| **Unified Vision Trainer** | Merges datasets into **102 unified classes** (`46,290` training images verified), upweights field photos (`PlantDoc`), exports `.keras` & quantized `.tflite` | [`ml_pipeline/train_unified_vision.py`](ml_pipeline/train_unified_vision.py) |
| **FastAPI Vision Server** | Independent `/predict`, `/classes`, `/health` microservice with confidence threshold (`0.70`) | [`ml_pipeline/fastapi_predict_server.py`](ml_pipeline/fastapi_predict_server.py) |
| **Scientific & UCI RAG** | Live PubMed + arXiv + OpenAlex + UCI ML Repo ingestion, 384-d embeddings, Ollama `Modelfile.generated` & ChatML LoRA dataset | [`scripts/collect_scientific_rag.py`](scripts/collect_scientific_rag.py), [`scripts/collect_uci_biology_data.py`](scripts/collect_uci_biology_data.py) |
| **Automated CI / Retraining** | Jenkins pipeline (`Jenkinsfile`) + GitHub Actions TypeScript/build checks | [`Jenkinsfile`](Jenkinsfile), [`.github/workflows/ci.yml`](.github/workflows/ci.yml) |

---

## 🛡️ Security & Production Hardening

- **Edge Rate-Limiting & DDoS Shield** (`lib/rate-limit.ts`, Upstash Redis + in-memory fallback)
- **Scanner & Probe Blocker** (blocks `.env`, `.git`, `wp-login.php`, `.php`, `.sql`, `.bak` at Edge middleware)
- **Strict CSRF Origin Enforcement** on mutating API routes + constant-time HMAC verification (`telegram`, Payme/Click webhooks)
- **Hardened CSP Headers** (`next.config.js`), Supabase Row-Level Security (RLS), and zero client-exposed secrets

---

## ⚙️ Local Development

```bash
# 1. Clone & install
git clone https://github.com/xorezmteam-source/smartagro.git
cd smartagro
npm install

# 2. Configure environment
cp .env.example .env.local
# Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, TELEGRAM_BOT_TOKEN

# 3. Run web app
npm run dev

# 4. Run ML & Scientific RAG pipeline (optional)
python data_pipeline/download_data.py catalog
python scripts/collect_scientific_rag.py
python scripts/collect_uci_biology_data.py
python scripts/build_rag_vectors.py
```

---

<div align="center">
Built by <strong>Xojanazarov Javohir</strong> (<a href="https://github.com/xorezmteam-source">@xorezmteam-source</a>) · Tashkent & Khorezm, Uzbekistan
</div>
