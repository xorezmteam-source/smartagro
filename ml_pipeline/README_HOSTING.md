# Smart Agro AI — 100% O‘zimizniki, API Kalitsiz Multi-Server GPU Qo‘llanma

Noutbukda `7.6 GB RAM` bo‘lgani va tashqi tijorat API kalitlar ishlatmasligimiz uchun sayt **O‘zimizning Ko‘p Tugunli Ollama Klasteri (AI Kengashi / Mixture-of-Agents)** orqali ishlaydi.

## 1-variant: Kaggle 2x NVIDIA T4 GPU (`30 GB VRAM`, Haftasiga 30 soat $0, Karta va API kalit shart emas!)
Kaggle Notebooks bepul **2 ta T4 GPU (jami 30 GB VRAM)** beradi — bunga **`qwen2.5:32b-instruct-q4_K_M` (~19 GB)** YOKI **2–3 ta modeldan iborat AI Kengashi (`qwen2.5:14b` + `deepseek-r1:14b` + `qwen2.5vl:7b`)** bemalol sig‘adi!

1. Kaggle'da yangi Notebook oching → **Accelerator: GPU T4 x2** ni tanlang.
2. [SmartAgro_Colab_GPU_Server.ipynb](./SmartAgro_Colab_GPU_Server.ipynb) kataklarini run qiling (`qwen2.5:32b-instruct-q4_K_M` yoki `14B` + `deepseek-r1:14b` tortiladi).
3. Chiqqan `https://....trycloudflare.com` manzilini Vercel'da **`OLLAMA_CLUSTER_URLS`** ga yozing!

## 2-variant: Bir nechta GPU / Kompyuterlarni bitta miyyaga ulash (AI Kengashi)
Agar sizda **2 ta server** (masalan, 1 ta Kaggle `Node 1` + 1 ta Colab `Node 2` yoki Universitet/VPS GPU) bo‘lsa, ularni vergul bilan ulaysiz:
```env
OLLAMA_CLUSTER_URLS=https://node1.trycloudflare.com,https://node2.trycloudflare.com
ENABLE_AI_COUNCIL=true
```
Shunda [lib/local-ai.ts](../lib/local-ai.ts) har bir savolni **Fitopatolog** (1-tugun/model) va **Agro-Stratege** (2-tugun/model) ga parallel beradi, so‘ngra **Bosh Agronom Sintezatori** ikkalasini tekshirib bitta eng kuchli javobni chiqaradi!

## 3-variant: Doimiy 24/7 Self-Hosted Server (Sotuvga chiqqanda)
- **Vision (EfficientNetB0 38 sinf TFLite):** [Dockerfile](./Dockerfile) orqali **Hugging Face Spaces Free CPU (16 GB RAM)** da 24/7 bepul ishlaydi (`FASTAPI_VISION_URL`).
- **Chat AI (14B–32B Ollama):** Universitet lab serveri, Hetzner/OVH GPU serveri yoki Ubuntu VPS (masalan `A10G` 24GB VRAM / `A100`) da `ollama serve` + Cloudflare Tunnel orqali 100% o‘z nazoratingizda turadi.
