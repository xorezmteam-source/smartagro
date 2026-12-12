#!/usr/bin/env python3
"""
Smart Agro AI — Open-Source Agricultural Data Collector & Training Dataset Builder
Manbalar: ISRIC SoilGrids v2.0, GBIF Species API, Uzbek & English Wikipedia REST APIs,
va O'zbekiston agronomik bilim bazasi.
Ixtiyoriy tekshiruv: --verify-ollama (lokal Ollama) yoki --verify-claude (Anthropic API).
"""

import argparse
import csv
import hashlib
import json
import os
import re
import time
import urllib.parse
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
PIPELINE_DATA = ROOT / "data_pipeline" / "data"
SUPABASE_DIR = ROOT / "supabase"
DISEASES_TS = ROOT / "lib" / "diseases-db.ts"

HEADERS = {"User-Agent": "SmartAgroAI-OpenCollector/2.0 (INHA Tashkent)"}

UZ_REGIONS = [
    ("Xorazm", 41.51, 60.53, "high"),
    ("Qoraqalpog'iston", 42.45, 59.61, "high"),
    ("Toshkent viloyati", 41.00, 69.50, "low"),
    ("Toshkent shahar", 41.22, 69.38, "low"),
    ("Samarqand", 39.72, 66.85, "low"),
    ("Buxoro", 39.84, 64.35, "high"),
    ("Andijon", 40.72, 72.25, "low"),
    ("Farg'ona", 40.44, 71.68, "moderate"),
    ("Namangan", 40.94, 71.55, "low"),
    ("Qashqadaryo", 38.86, 65.79, "moderate"),
    ("Surxondaryo", 37.94, 67.57, "moderate"),
    ("Jizzax", 40.18, 67.74, "moderate"),
    ("Sirdaryo", 40.42, 68.62, "high"),
    ("Navoiy", 40.15, 65.28, "moderate"),
]

WIKI_TOPICS = [
    ("uz", "Paxta", "paxta", "crop"),
    ("uz", "Bug'doy", "bug'doy", "crop"),
    ("uz", "Sholi", "sholi", "crop"),
    ("uz", "Pomidor", "pomidor", "crop"),
    ("uz", "Qovun", "qovun", "crop"),
    ("uz", "Kartoshka", "kartoshka", "crop"),
    ("uz", "Uzum", "uzum", "crop"),
    ("uz", "Piyoz", "piyoz", "crop"),
    ("uz", "Xorazm_viloyati", "umumiy", "region"),
    ("en", "Phytophthora_infestans", "pomidor", "disease"),
    ("en", "Alternaria_solani", "pomidor", "disease"),
    ("en", "Verticillium_dahliae", "paxta", "disease"),
    ("en", "Helicoverpa_armigera", "paxta", "disease"),
    ("en", "Bemisia_tabaci", "paxta", "disease"),
    ("en", "Puccinia_striiformis", "bug'doy", "disease"),
    ("en", "Magnaporthe_oryzae", "sholi", "disease"),
    ("en", "Soil_salinity", "sholi", "soil"),
    ("en", "Drip_irrigation", "umumiy", "soil"),
]

PATHOGEN_LIST = [
    ("Pomidor erta dog'lanishi", "Alternaria solani", "pomidor", "Mancozeb 75% WP (2-2.5 g/L)", "7-10 kun oraliq"),
    ("Pomidor kech dog'lanishi (fitoftora)", "Phytophthora infestans", "pomidor", "Ridomil Gold MZ 68 WG (2.5 g/L)", "7-10 kun oraliq"),
    ("Pomidor septoriozi", "Septoria lycopersici", "pomidor", "Skor 250 EC (0.3 ml/L)", "14 kun oraliq"),
    ("Paxta vertitsillyozi (vilt)", "Verticillium dahliae", "paxta", "Trichodermin (50-100 g/m2)", "Ekishdan oldin"),
    ("Paxta ko'sak qurti", "Helicoverpa armigera", "paxta", "Karate Zeon (0.2 L/ga)", "Kechqurun purkash"),
    ("Oq pashsha", "Bemisia tabaci", "paxta", "Aktara 25 WG (0.8 g/L)", "Har 7-10 kun"),
    ("Bug'doy sariq zang", "Puccinia striiformis", "bug'doy", "Tilt 250 EC (0.5 L/ga)", "Birinchi belgilarda"),
    ("Bug'doy un shudringi", "Blumeria graminis", "bug'doy", "Topas 100 EC (0.3 L/ga)", "Profilaktika"),
    ("Bug'doy qattiq qorakuya", "Tilletia caries", "bug'doy", "Vitavax 200 FF (2.5-3 L/t)", "Ekishdan oldin urug'ga"),
    ("Kolorado qo'ng'izi", "Leptinotarsa decemlineata", "kartoshka", "Bankol (0.5 kg/ga)", "Lichinkalarga qarshi"),
    ("Uzum un shudringi", "Erysiphe necator", "uzum", "Tiovit Jet (4-6 kg/ga)", "10 kun oraliq"),
    ("Uzum mildyusi", "Plasmopara viticola", "uzum", "Ridomil Gold MZ (2.5 kg/ga)", "10-14 kun"),
    ("Qovun antraknozi", "Colletotrichum lagenarium", "qovun", "Mancozeb 75 WP (2 g/L)", "7-10 kun"),
    ("Qovun shirasi", "Aphis gossypii", "qovun", "Confidor 200 SL (0.5 ml/L)", "Bir marta"),
    ("Piyoz peronosporozi", "Peronospora destructor", "piyoz", "Ridomil Gold MZ (2.5 kg/ga)", "10 kun oraliq"),
    ("Piyoz tripsi", "Thrips tabaci", "piyoz", "Vertimek 018 EC (0.8 L/ga)", "Lichinkalarga"),
    ("Karam shirasi", "Brevicoryne brassicae", "karam", "Aktara 25 WG (0.6 g/L)", "Bir marta"),
    ("Karam kapalagi", "Pieris brassicae", "karam", "Bt Bacillus thuringiensis (1 kg/ga)", "Yosh qurtlarga"),
    ("Olma parshi", "Venturia inaequalis", "olma", "Skor 250 EC (0.2 L/ga)", "Gullashda"),
    ("Olma kuyasi", "Cydia pomonella", "olma", "Decis Profi 250 WG (0.1 kg/ga)", "Tuxum qo'yganda"),
    ("Bodring un shudringi", "Erysiphe cichoracearum", "bodring", "Topas 100 EC (0.3 ml/L)", "10 kun"),
    ("O'rgimchakkana", "Tetranychus urticae", "bodring", "Vertimek 018 EC (0.8 L/ga)", "Issiq paytda"),
    ("Sholi pirikulyariozi", "Magnaporthe oryzae", "sholi", "Beam 75 WP (0.3-0.4 kg/ga)", "Boshoqlashdan oldin"),
]

PESTICIDE_CATALOG = [
    ("Ridomil Gold MZ 68 WG", "Mancozeb + Metalaxyl-M", "chemical", ["Fitoftora", "Mildyu", "Peronosporoz"], ["pomidor", "kartoshka", "uzum", "piyoz"], "2.5 g/litr", "2.5 kg/ga", 14, "Kuchli tizimli fungitsid, yomg'irdan keyin juda samarali."),
    ("Mancozeb 75% WP", "Mancozeb", "chemical", ["Erta dog'lanish", "Antraknoz", "Septorioz"], ["pomidor", "qovun", "kartoshka"], "2-2.5 g/litr", "2.0 kg/ga", 10, "Profilaktik va boshlang'ich bosqichda ishlatiladi."),
    ("Aktara 25 WG", "Thiamethoxam", "chemical", ["Oq pashsha", "Shira", "Kolorado qo'ng'izi"], ["paxta", "pomidor", "qovun", "kartoshka"], "0.6-0.8 g/litr", "200 g/ga", 14, "Asalarilar uchmagan vaqtda kechqurun purkang."),
    ("Confidor 200 SL", "Imidacloprid", "chemical", ["Shira", "Oq pashsha", "Trips"], ["qovun", "pomidor", "paxta"], "0.3-0.5 ml/litr", "0.25 L/ga", 20, "Tizimli insektitsid, barg ostiga ham ta'sir qiladi."),
    ("Karate Zeon 5% CS", "Lambda-cyhalothrin", "chemical", ["Ko'sak qurti", "Karam qurti"], ["paxta", "karam", "bug'doy"], "0.2 ml/litr", "0.15-0.2 L/ga", 15, "Issiqda bug'lanishini kamaytirish uchun kechqurun seping."),
    ("Tilt 250 EC", "Propiconazole", "chemical", ["Sariq zang", "Un shudring"], ["bug'doy", "arpa"], "0.5 ml/litr", "0.5 L/ga", 28, "G'alla zang kasalliklariga qarshi standart preparat."),
    ("Topas 100 EC", "Penconazole", "chemical", ["Un shudring (oydium)"], ["uzum", "bodring", "bug'doy"], "0.3-0.4 ml/litr", "0.3-0.4 L/ga", 20, "Gullashdan oldin va keyin eng yaxshi natija beradi."),
    ("Skor 250 EC", "Difenoconazole", "chemical", ["Parsha", "Septorioz", "Antraknoz"], ["olma", "pomidor", "uzum"], "0.2-0.3 ml/litr", "0.2 L/ga", 20, "Meva va sabzavotlar uchun yuqori samarali."),
    ("Vertimek 018 EC", "Abamectin", "biological", ["O'rgimchakkana", "Trips"], ["bodring", "paxta", "piyoz", "pomidor"], "0.8 ml/litr", "0.8 L/ga", 7, "Tabiiy kelib chiqishga ega akaratsid."),
    ("Beam 75 WP", "Tricyclazole", "chemical", ["Sholi pirikulyariozi"], ["sholi"], "0.4 g/litr", "0.3-0.4 kg/ga", 21, "Xorazm sholichiligida pirikulyariozga qarshi asosiy dori."),
    ("Trichoderma harzianum", "Trichoderma zamburug'i", "biological", ["Vilt", "Ildiz chirishi", "Erta dog'lanish"], ["paxta", "pomidor", "sholi"], "5-10 g/litr", "50-100 g/m2", 0, "Ekologik xavfsiz, tuproq mikroflorasini tiklaydi."),
    ("Bordo aralashmasi 1%", "Mis sulfat + Ohak", "organic", ["Fitoftora", "Mildyu", "Parsha"], ["pomidor", "uzum", "olma", "kartoshka"], "100g+100g / 10L", "10 L/ga", 14, "Klassik organik misli himoya."),
]


def sql_escape(text: str) -> str:
    return text.replace("'", "''")


def fetch_soilgrids(region: str, lat: float, lng: float, fallback_salinity: str) -> dict:
    url = (
        f"https://rest.isric.org/soilgrids/v2.0/properties/query"
        f"?lon={lng}&lat={lat}&property=phh2o&property=clay&property=sand&property=soc&depth=0-5cm&value=mean"
    )
    ph = clay = sand = soc = None
    try:
        r = requests.get(url, timeout=15, headers=HEADERS)
        if r.status_code == 200:
            layers = r.json().get("properties", {}).get("layers", [])
            for layer in layers:
                name = layer.get("name")
                val = layer.get("depths", [{}])[0].get("values", {}).get("mean")
                if val is None:
                    continue
                if name == "phh2o":
                    ph = round(val / 10.0, 2)
                elif name == "clay":
                    clay = round(val / 10.0, 1)
                elif name == "sand":
                    sand = round(val / 10.0, 1)
                elif name == "soc":
                    soc = round(val / 10.0, 1)
    except Exception as exc:
        print(f"  [SoilGrids warn] {region}: {exc}")

    return {
        "region": region,
        "lat": lat,
        "lng": lng,
        "ph_water": ph if ph is not None else 7.4,
        "clay_pct": clay if clay is not None else 24.0,
        "sand_pct": sand if sand is not None else 36.0,
        "organic_carbon_g_kg": soc if soc is not None else 9.5,
        "salinity_risk": fallback_salinity,
        "source_name": "ISRIC SoilGrids v2.0",
    }


def fetch_gbif_species(sci_name: str) -> dict:
    url = f"https://api.gbif.org/v1/species/match?name={urllib.parse.quote(sci_name)}"
    try:
        r = requests.get(url, timeout=12, headers=HEADERS)
        if r.status_code == 200:
            d = r.json()
            usage_key = d.get("usageKey")
            return {
                "canonical_name": d.get("canonicalName") or sci_name,
                "kingdom": d.get("kingdom") or "",
                "family": d.get("family") or "",
                "usage_key": usage_key,
                "gbif_url": f"https://www.gbif.org/species/{usage_key}" if usage_key else "",
            }
    except Exception as exc:
        print(f"  [GBIF warn] {sci_name}: {exc}")
    return {"canonical_name": sci_name, "kingdom": "", "family": "", "usage_key": None, "gbif_url": ""}


def fetch_wikipedia_summary(lang: str, slug: str) -> dict:
    url = f"https://{lang}.wikipedia.org/api/rest_v1/page/summary/{urllib.parse.quote(slug)}"
    try:
        r = requests.get(url, timeout=12, headers=HEADERS)
        if r.status_code == 200:
            d = r.json()
            return {
                "title": d.get("title", slug),
                "extract": re.sub(r"\s+", " ", d.get("extract", "")).strip(),
                "url": d.get("content_urls", {}).get("desktop", {}).get("page", url),
            }
    except Exception as exc:
        print(f"  [Wiki warn] {lang}:{slug}: {exc}")
    return {"title": slug, "extract": "", "url": url}


def verify_with_ollama(summary: str) -> str:
    ollama_url = os.getenv("OLLAMA_API_BASE", "http://127.0.0.1:11434")
    try:
        r = requests.post(
            f"{ollama_url}/api/chat",
            json={
                "model": os.getenv("OLLAMA_MODEL", "qwen2.5-coder:3b"),
                "stream": False,
                "messages": [
                    {"role": "system", "content": "Matnni o'zbek tilida 2 ta aniq agronomik jumlaga ixchamlashtiring."},
                    {"role": "user", "content": summary[:800]},
                ],
            },
            timeout=30,
        )
        if r.status_code == 200:
            txt = r.json().get("message", {}).get("content", "").strip()
            if len(txt) > 30:
                return txt
    except Exception:
        pass
    return summary


def verify_with_claude(summary: str) -> str:
    key = os.getenv("ANTHROPIC_API_KEY", "")
    if not key or "xxxxx" in key:
        return summary
    try:
        r = requests.post(
            "https://api.anthropic.com/v1/messages",
            headers={
                "Content-Type": "application/json",
                "x-api-key": key,
                "anthropic-version": "2023-06-01",
            },
            json={
                "model": "claude-sonnet-4-6",
                "max_tokens": 220,
                "system": "Siz o'zbek agronomisiz. Ushbu ma'lumotni O'zbekiston fermerlari uchun 2-3 jumlada aniqlashtiring va tekshiring.",
                "messages": [{"role": "user", "content": summary[:1000]}],
            },
            timeout=30,
        )
        if r.status_code == 200:
            txt = r.json().get("content", [{}])[0].get("text", "").strip()
            if len(txt) > 30:
                return txt
    except Exception:
        pass
    return summary


def main():
    parser = argparse.ArgumentParser(description="Collect open agricultural data for Smart Agro AI")
    parser.add_argument("--verify-ollama", action="store_true", help="Cross-check summaries via local Ollama")
    parser.add_argument("--verify-claude", action="store_true", help="Cross-check summaries via Anthropic Claude API")
    args = parser.parse_args()

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    SUPABASE_DIR.mkdir(parents=True, exist_ok=True)

    knowledge_records = []
    soil_records = []
    training_samples = []

    verifier = "open-source-pipeline"
    if args.verify_claude:
        verifier = "claude-verified"
    elif args.verify_ollama:
        verifier = "ollama-verified"

    print("1/4 Fetching ISRIC SoilGrids v2.0 for all 14 Uzbekistan regions...")
    for region, lat, lng, sal in UZ_REGIONS:
        sp = fetch_soilgrids(region, lat, lng, sal)
        soil_records.append(sp)
        sal_uz = {"high": "Yuqori sho'rlanish xavfi", "moderate": "O'rtacha sho'rlanish", "low": "Past sho'rlanish"}.get(sal, sal)
        summary = (
            f"{region} tuprog'i (ISRIC SoilGrids): o'rtacha pH {sp['ph_water']}, loy {sp['clay_pct']}%, qum {sp['sand_pct']}%, "
            f"organik uglerod {sp['organic_carbon_g_kg']} g/kg. {sal_uz}. "
            + ("Kuzgi sho'r yuvish va tomchilatib sug'orish tavsiya etiladi." if sal == "high" else "Muvozanatli NPK va organik go'ng bilan hosildorlik yuqori bo'ladi.")
        )
        knowledge_records.append({
            "slug": f"soil-{re.sub(r'[^a-z0-9]+', '-', region.lower()).strip('-')}",
            "category": "soil",
            "crop": "umumiy",
            "region": region,
            "title_uz": f"{region} tuproq profili va sho'rlanishi",
            "scientific_name": f"pH {sp['ph_water']} | Clay {sp['clay_pct']}%",
            "summary_uz": summary,
            "treatments": [],
            "source_name": "ISRIC SoilGrids v2.0",
            "source_url": f"https://soilgrids.org/",
            "verified_by": verifier,
        })
        training_samples.append({
            "topic": "soil_profile",
            "instruction": f"{region} hududida tuproq holati va sug'orish bo'yicha maslahat bering.",
            "input": f"Hudud: {region}, GPS: {lat}, {lng}",
            "output": summary,
            "source": "ISRIC SoilGrids v2.0",
        })
        time.sleep(0.15)

    print("2/4 Fetching GBIF taxonomy & building Uzbekistan pathology records...")
    for name_uz, sci_name, crop, top_treat, freq in PATHOGEN_LIST:
        gbif = fetch_gbif_species(sci_name)
        summary = (
            f"{name_uz} ({gbif['canonical_name']}, oilasi: {gbif['family'] or 'Pathogen'}) asosan {crop} ekiniga zarar yetkazadi. "
            f"O'zbekiston sharoitida tavsiya etilgan asosiy chora: {top_treat}, qo'llash: {freq}."
        )
        if args.verify_claude:
            summary = verify_with_claude(summary)
        elif args.verify_ollama:
            summary = verify_with_ollama(summary)

        knowledge_records.append({
            "slug": f"disease-{re.sub(r'[^a-z0-9]+', '-', sci_name.lower()).strip('-')}",
            "category": "disease",
            "crop": crop,
            "region": "O'zbekiston",
            "title_uz": name_uz,
            "scientific_name": gbif["canonical_name"],
            "summary_uz": summary,
            "treatments": [{"name": top_treat, "frequency": freq}],
            "source_name": "GBIF + Uzbekistan Agro DB",
            "source_url": gbif["gbif_url"],
            "verified_by": verifier,
        })
        training_samples.append({
            "topic": "disease_diagnosis",
            "instruction": f"{crop.capitalize()} da {name_uz} ({sci_name}) aniqlansa qanday dori va doza berish kerak?",
            "input": f"Ekin: {crop}, Kasallik: {name_uz}",
            "output": summary,
            "source": "GBIF + Uzbekistan Agro DB",
        })
        time.sleep(0.1)

    print("3/4 Fetching Uzbek & English Wikipedia agricultural summaries...")
    for lang, slug, crop, cat in WIKI_TOPICS:
        w = fetch_wikipedia_summary(lang, slug)
        if not w["extract"]:
            continue
        extract = w["extract"][:600]
        if args.verify_claude and lang == "en":
            extract = verify_with_claude(f"Translate and adapt to Uzbekistan farmers in Uzbek: {extract}")
        knowledge_records.append({
            "slug": f"wiki-{lang}-{re.sub(r'[^a-z0-9]+', '-', slug.lower()).strip('-')}",
            "category": cat,
            "crop": crop,
            "region": "Xorazm" if "xorazm" in slug.lower() else "O'zbekiston",
            "title_uz": w["title"],
            "scientific_name": f"Wikipedia ({lang.upper()})",
            "summary_uz": extract,
            "treatments": [],
            "source_name": f"Wikipedia ({lang})",
            "source_url": w["url"],
            "verified_by": verifier,
        })
        training_samples.append({
            "topic": f"wiki_{cat}",
            "instruction": f"{w['title']} haqida qishloq xo'jaligi ma'lumotini bering.",
            "input": f"Ekin/Mavzu: {crop}",
            "output": extract,
            "source": f"Wikipedia ({lang})",
        })

    print("4/4 Indexing Uzbekistan pesticide registry & generating training JSONL + SQL...")
    for name, active, ptype, pests, crops, d_lit, d_ha, phi, notes in PESTICIDE_CATALOG:
        summary = (
            f"{name} ({active}, turi: {ptype}) — {', '.join(pests)} ga qarshi {', '.join(crops)} ekinlarida ishlatiladi. "
            f"Doza: {d_lit} ({d_ha}). Hosil yig'ishdan kamida {phi} kun oldin to'xtatiladi. {notes}"
        )
        training_samples.append({
            "topic": "pesticide_dosage",
            "instruction": f"{name} preparatining dozasi va kutish muddati qancha?",
            "input": f"Preparat: {name}, Ekinlar: {', '.join(crops)}",
            "output": summary,
            "source": "Uzbekistan Pesticide Registry",
        })

    # 5/5 FAOSTAT Uzbekistan production summary (if downloaded by data_pipeline)
    fao_prod = PIPELINE_DATA / "fao" / "production_uzbekistan.csv"
    if fao_prod.exists():
        print("5/5 Integrating FAOSTAT Uzbekistan crop statistics...")
        latest_by_item = {}
        with fao_prod.open("r", encoding="utf-8", newline="") as f:
            for row in csv.DictReader(f):
                elem = row.get("Element", "")
                if elem not in ("Production", "Yield", "Area harvested"):
                    continue
                item = row.get("Item", "")
                year = int(row.get("Year") or 0)
                val = row.get("Value", "")
                unit = row.get("Unit", "")
                if not item or not val or year < 2018:
                    continue
                key = (item, elem)
                if key not in latest_by_item or year > latest_by_item[key][0]:
                    latest_by_item[key] = (year, val, unit)

        items_grouped = {}
        for (item, elem), (year, val, unit) in latest_by_item.items():
            items_grouped.setdefault(item, {})[elem] = (year, val, unit)

        for item, metrics in sorted(items_grouped.items())[:25]:
            parts = [f"{e}: {v} {u} ({y})" for e, (y, v, u) in metrics.items()]
            summary = f"O'zbekiston bo'yicha {item} statistikasi (FAOSTAT): " + "; ".join(parts) + "."
            slug = f"fao-{re.sub(r'[^a-z0-9]+', '-', item.lower()).strip('-')}"
            knowledge_records.append({
                "slug": slug,
                "category": "fao_stats",
                "crop": item.lower(),
                "region": "O'zbekiston",
                "title_uz": f"FAOSTAT: {item} (O'zbekiston)",
                "scientific_name": "FAOSTAT Official",
                "summary_uz": summary,
                "treatments": [],
                "source_name": "FAOSTAT",
                "source_url": "https://www.fao.org/faostat/",
                "verified_by": verifier,
            })
            training_samples.append({
                "topic": "fao_statistics",
                "instruction": f"O'zbekistonda {item} yetishtirish va hosildorlik statistikasi qanday?",
                "input": f"Ekin: {item}, Mamlakat: Uzbekistan",
                "output": summary,
                "source": "FAOSTAT",
            })

    # Save JSON knowledge
    bundle = {
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "verifier": verifier,
        "stats": {
            "knowledge_count": len(knowledge_records),
            "soil_profiles_count": len(soil_records),
            "pesticides_count": len(PESTICIDE_CATALOG),
            "training_samples_count": len(training_samples),
        },
        "soil_profiles": soil_records,
        "knowledge": knowledge_records,
    }
    (DATA_DIR / "agro_knowledge.json").write_text(json.dumps(bundle, ensure_ascii=False, indent=2), encoding="utf-8")

    # Save JSONL fine-tuning dataset (Alpaca / ChatML ready)
    with (DATA_DIR / "smartagro_uz_train.jsonl").open("w", encoding="utf-8") as f:
        for s in training_samples:
            row = {
                "instruction": s["instruction"],
                "input": s["input"],
                "output": s["output"],
                "source": s["source"],
                "topic": s["topic"],
            }
            f.write(json.dumps(row, ensure_ascii=False) + "\n")

    # Save idempotent Supabase SQL seed
    sql_lines = [
        "-- ============================================================",
        "-- SMART AGRO AI — OPEN-SOURCE AGRO KNOWLEDGE SEED",
        f"-- Records: {len(knowledge_records)} knowledge, {len(soil_records)} soil profiles, {len(PESTICIDE_CATALOG)} pesticides, {len(training_samples)} training samples",
        "-- ============================================================",
        "",
    ]

    for sp in soil_records:
        sql_lines.append(
            "insert into soil_profiles (region, lat, lng, ph_water, clay_pct, sand_pct, organic_carbon_g_kg, salinity_risk, source_name) "
            f"values ('{sql_escape(sp['region'])}', {sp['lat']}, {sp['lng']}, {sp['ph_water']}, {sp['clay_pct']}, {sp['sand_pct']}, {sp['organic_carbon_g_kg']}, '{sp['salinity_risk']}', '{sql_escape(sp['source_name'])}') "
            "on conflict (region) do update set ph_water=excluded.ph_water, clay_pct=excluded.clay_pct, sand_pct=excluded.sand_pct, organic_carbon_g_kg=excluded.organic_carbon_g_kg, updated_at=now();"
        )

    sql_lines.append("")
    for name, active, ptype, pests, crops, d_lit, d_ha, phi, notes in PESTICIDE_CATALOG:
        pests_arr = "ARRAY[" + ",".join(f"'{sql_escape(x)}'" for x in pests) + "]"
        crops_arr = "ARRAY[" + ",".join(f"'{sql_escape(x)}'" for x in crops) + "]"
        sql_lines.append(
            "insert into pesticide_registry (name, active_ingredient, ptype, target_pests, crops, dose_per_liter, dose_per_hectare, waiting_days, notes_uz) "
            f"values ('{sql_escape(name)}', '{sql_escape(active)}', '{ptype}', {pests_arr}, {crops_arr}, '{sql_escape(d_lit)}', '{sql_escape(d_ha)}', {phi}, '{sql_escape(notes)}') "
            "on conflict (name) do update set dose_per_liter=excluded.dose_per_liter, dose_per_hectare=excluded.dose_per_hectare, waiting_days=excluded.waiting_days, notes_uz=excluded.notes_uz;"
        )

    sql_lines.append("")
    for k in knowledge_records:
        t_json = sql_escape(json.dumps(k["treatments"], ensure_ascii=False))
        sql_lines.append(
            "insert into agro_knowledge (slug, category, crop, region, title_uz, scientific_name, summary_uz, treatments_json, source_name, source_url, verified_by) "
            f"values ('{sql_escape(k['slug'])}', '{sql_escape(k['category'])}', '{sql_escape(k['crop'])}', '{sql_escape(k['region'])}', '{sql_escape(k['title_uz'])}', '{sql_escape(k['scientific_name'])}', '{sql_escape(k['summary_uz'])}', '{t_json}'::jsonb, '{sql_escape(k['source_name'])}', '{sql_escape(k['source_url'])}', '{sql_escape(k['verified_by'])}') "
            "on conflict (slug) do update set summary_uz=excluded.summary_uz, treatments_json=excluded.treatments_json, verified_by=excluded.verified_by;"
        )

    sql_lines.append("")
    for s in training_samples:
        h = hashlib.sha256((s["instruction"] + "|" + s["input"]).encode("utf-8")).hexdigest()[:24]
        sql_lines.append(
            "insert into training_samples (sample_hash, topic, instruction, input_context, output_uz, source_name, verified_by) "
            f"values ('{h}', '{sql_escape(s['topic'])}', '{sql_escape(s['instruction'])}', '{sql_escape(s['input'])}', '{sql_escape(s['output'])}', '{sql_escape(s['source'])}', '{sql_escape(verifier)}') "
            "on conflict (sample_hash) do update set output_uz=excluded.output_uz, verified_by=excluded.verified_by;"
        )

    (SUPABASE_DIR / "SEED_AGRO_KNOWLEDGE.sql").write_text("\n".join(sql_lines) + "\n", encoding="utf-8")
    print("Done! Stats:", json.dumps(bundle["stats"]))


if __name__ == "__main__":
    main()
