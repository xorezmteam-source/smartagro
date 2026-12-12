# Smart Agro AI - Data Pipeline (Tekshirilgan)

## O'rnatish
```bash
pip install -r requirements.txt
```

## Buyruqlar
| # | Buyruq | Nima qiladi |
|---|---|---|
| 1 | `python download_data.py weather` | Open-Meteo 2015–bugun + 16 kunlik prognoz (5 ta Xorazm dala nuqtasi) |
| 2 | `python download_data.py nasa` | NASA POWER agroiqlim (5 ta Xorazm dala nuqtasi) |
| 3 | `python download_data.py soil` | SoilGrids 3 chuqurlikdagi tuproq tahlili (real dala koordinatalari) |
| 4 | `python download_data.py fao` | FAOSTAT ishlab chiqarish va narxlar — faqat O'zbekiston qatorlari |
| 5 | `python download_data.py images` | PlantDoc (git) + PlantVillage, Cotton, Rice, Fruits-360 (Kaggle) |
| 6 | `python prepare_images.py` | Rasmlarni tozalash, kichraytirish, dublikat olish, train/val/test |
| 7 | `python download_data.py status` | 10 GB byudjet nazorati |
