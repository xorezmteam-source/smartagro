# Smart Agro AI — Bepul ($0) va Arzon Bulut Hosting Qo‘llanmasi (7.6 GB RAM Noutbuklar Uchun)

Noutbukda `32B` model sig‘magani uchun loyihaga **Bulutli Open-Weight Router** qo‘shildi. Quyidagi uchta variantdan birini tanlang:

## 1-variant ($0/oy, 2 daqiqada doimiy ishlaydi — ENG TAVSIYA ETILGAN)
Noutbukni umuman ishlatmasdan, Vercel environment variables ga **bepul ochiq-vaznli (open-weight)** bulut kalitini qo‘ying (`lib/local-ai.ts` va `lib/leaf-vision-local.ts` avtomatik ulanadi):
- **Groq (bepul tarif, karta shart emas, 200ms javob):**
  - Sayt: https://console.groq.com
  - Vercel Env: `GROQ_API_KEY=gsk_...`
  - Avtomatik ishlaydigan modellar: **Llama-3.3-70B** (chat) + **Llama-4-Scout-17B Vision** (barg rasmi).
- **Hugging Face Router (bepul oylik kredit, Qwen 72B!):**
  - Sayt: https://huggingface.co/settings/tokens
  - Vercel Env: `HF_TOKEN=hf_...`
  - Avtomatik ishlaydigan modellar: **`Qwen/Qwen2.5-72B-Instruct`** + **`Qwen/Qwen2.5-VL-7B-Instruct`**.
- **OpenRouter Free Tier:**
  - Vercel Env: `OPENROUTER_API_KEY=sk-or-...` (`meta-llama/llama-3.3-70b-instruct:free`).

## 2-variant ($0/oy Doimiy FastAPI Vision Server — Hugging Face Spaces)
PlantVillage (38 sinf) EfficientNetB0 / TFLite modelini doimiy 24/7 host qilish:
1. Hugging Face -> New Space -> **Docker** tanlang.
2. `ml_pipeline/Dockerfile`, `ml_pipeline/fastapi_predict_server.py`, `ml_pipeline/requirements-ml.txt`, `data/plantvillage_uz_diseases.json` va train qilingan `ml_pipeline/artifacts/` ni yuklang (16 GB RAM CPU Space bepul).
3. Space URL'ini Vercel'da **`FASTAPI_VISION_URL=https://sizning-space.hf.space`** deb saqlang.

## 3-variant ($0 Bepul T4 GPU — Google Colab)
Test va katta trening uchun `ml_pipeline/SmartAgro_Colab_GPU_Server.ipynb` ni Google Colab'da oching (*T4 GPU*), 3 ta katakni run qiling va chiqqan `https://....trycloudflare.com` manzilini Vercel'dagi `OLLAMA_API_BASE` ga qo‘ying.
