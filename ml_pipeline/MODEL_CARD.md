# Model Card — Smart Agro AI Vision (`v1.0` / `v2.0`)

## 1. Umumiy Ma’lumot
- **Nomi:** SmartAgro EfficientNetB0 Leaf Disease Classifier + Qwen/Llama Multimodal Fallback
- **Arxitektura:** EfficientNetB0 (`224x224x3` RGB) Two-Stage Transfer Learning + `.tflite` (INT8/FP16 dinamik kvantlash)
- **Til:** O‘zbek (asosiy), Rus, Ingliz (`data/plantvillage_uz_diseases.json`)

## 2. Qamrab Olingan Ekinlar va Ma’lumotlar
- **Boshlang‘ich v1 bazasi:** PlantVillage (54,306 ta laboratoriya barg rasmi, 38 sinf: Pomidor 10 sinf, Kartoshka 3 sinf, Uzum 4 sinf, Olma 4 sinf, Qalampir 2 sinf, Makkajo‘xori 4 sinf va boshqalar).
- **Maqsadli v2 (O‘zbekiston Dala Ma’lumoti):**
  - *Eslatma:* PlantVillage ichida **Paxta (G‘o‘za)**, **Bug‘doy** va **Sholi** sinflari yo‘q — ular uchun faqat `data_room/FIELD_COLLECTION_PROTOCOL.md` asosida agronom tasdiqlagan mahalliy dala rasmlari (har sinf kamida 150+ rasm) ishlatiladi.

## 3. Ishonch Chegarasi («Aniq emas» Rejimi)
- Agar eng yuqori ehtimollik **`< 0.70` (70%)** bo‘lsa, API va mobil ilova noto‘g‘ri tashxis va xavfli kimyoviy dori tavsiya qilmaslik uchun avtomatik **`is_uncertain: true`** (`"Aniq emas — iltimos, bargni yorug' joyda yaqinroqdan qayta suratga oling"`) holatiga o‘tadi.

## 4. Baholash va Tezlik Standarti
- Baholash skripti: [`evaluate_model.py`](./evaluate_model.py) — muhrlangan (*sealed*) test to‘plamida per-class precision/recall o‘lchaydi.
- Kutilayotgan maqsad: PlantVillage validatsiyada `>= 90%`, haqiqiy O‘zbekiston dala rasmlarida `>= 85%`, 1 ta rasm uchun kechikish `< 2000 ms`.

## 5. Cheklovlar va Xavfsizlik
- Qorong‘i, xira yoki bir nechta kasallik ustma-ust tushgan rasmlarda aniqlik pasayishi mumkin.
- **Pestitsid dozalari qoidasi:** Preparat nomlari va me’yorlari sun’iy neyron tarmoqdan emas, faqat agronom tasdiqlagan [`plantvillage_uz_diseases.json`](../data/plantvillage_uz_diseases.json) va `DISEASES_BY_CROP` jadvalidan olinadi.
