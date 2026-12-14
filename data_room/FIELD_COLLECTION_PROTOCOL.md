# Dala Rasmlarini Yig‘ish Protokoli (Trek C · 1,000+ Real Rasm)

> **Muhim eslatma:** PlantVillage bazasida **Paxta (G‘o‘za)**, **Bug‘doy** va **Sholi** yo‘q — shuning uchun O‘zbekiston dalalaridagi ushbu asosiy ekinlar uchun 100% o‘z datasetimizni yig‘amiz (har bir kasallik sinfi va sog‘lom bargdan kamida **150 ta rasm**).

## 1. Suratga olish qoidalari (har rasm uchun)
1. **Masofa:** Barg yoki shikastlangan poyadan **15–25 sm** masofada tuting (butun barg yoki zararlangan joy kadrning 60–80% qismini egallasin).
2. **Fokus:** Ekranga bosib fokuslang — xira rasmlar avtomatik rad etiladi.
3. **3 xil yorug‘lik:**
   - Ertalabki quyosh (`08:00–10:30`)
   - Soya / bulutli sharoit
   - Bargning **oldi** va **orqa** tomoni (ayniqsa shira, kana va un-shudring barg ostida bo‘ladi).
4. **Kontrast:** Fon sifatida faqat tuproq yoki tabiiy dala foni tursin (oq qog‘ozga uzib qo‘yish majburiy emas — real dala sharoiti modelni kuchaytiradi).

## 2. Har bir rasmga yoziladigan metadata
Fayl nomi yoki Google Sheets/Supabase jadvalida quyidagilar saqlanadi:
- `ekin`: (`pomidor` / `paxta` / `sholi` / `bugdoy`)
- `sana`: `YYYY-MM-DD`
- `viloyat_tuman`: masalan `Xorazm, Urganch tumani`
- `shahid_kasallik`: fermer fikri + **Agronom tasdig‘i (`verified_by_agronom=true`)** (`/admin` sahifasida).

## 3. Muhrlangan Test Set qoidasi (39–40 haftalar)
- Yig‘ilgan rasmlarning **20% qismi** (kamida 200+ rasm) **Train to‘plamiga HECH QACHON kirmaydi** — faqat [`ml_pipeline/evaluate_model.py`](../ml_pipeline/evaluate_model.py) orqali `>= 85%` real aniqlikni isbotlash uchun muhrlanadi.
