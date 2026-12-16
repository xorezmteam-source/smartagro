#!/usr/bin/env python3
"""
Fermerchi AI — Ochiq Ilmiy Adabiyotlar (PubMed, arXiv, OpenAlex/FAO/CABI-open) RAG To'plovchisi

Muhim qoida: Google Scholar CAPTCHA yoki pullik CABI CPC paywall'ini chetlab o'tmaydi;
faqat rasmiy ochiq ilmiy API'lardan (NCBI PubMed E-utilities, arXiv Atom API, OpenAlex) foydalanadi.
Natijani to'g'ridan-to'g'ri data/agro_knowledge.json va data/smartagro_uz_train.jsonl ga qo'shadi.
"""
import hashlib
import json
import re
import time
import urllib.parse
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Tuple

import requests

ROOT = Path(__file__).resolve().parent.parent
KNOWLEDGE_PATH = ROOT / "data" / "agro_knowledge.json"
TRAIN_PATH = ROOT / "data" / "smartagro_uz_train.jsonl"
HEADERS = {"User-Agent": "FermerchiAI-ResearchRAG/1.0 (https://fermerchi.uz)"}

PUBMED_TOPICS: List[Tuple[str, str, str, str, str]] = [
    ("Phytophthora infestans tomato late blight management", "pomidor", "Toshkent", "Pomidor fitoftorasi (Phytophthora infestans)", "disease"),
    ("Alternaria solani tomato early blight management", "pomidor", "Toshkent", "Pomidor erta dog'lanishi (Alternaria solani)", "disease"),
    ("Puccinia striiformis wheat yellow rust control", "bug'doy", "Samarqand", "Bug'doy sariq zang kasalligi (Puccinia striiformis)", "disease"),
    ("Magnaporthe oryzae rice blast disease control", "sholi", "Xorazm", "Sholi pirikulariozi (Magnaporthe oryzae)", "disease"),
    ("Verticillium dahliae cotton wilt management", "paxta", "Buxoro", "Paxta vilt kasalligi (Verticillium dahliae)", "disease"),
    ("Helicoverpa armigera cotton integrated pest management", "paxta", "Farg'ona", "Paxta ko'sak qurti va IPM kurashi", "pest"),
    ("soil salinity leaching irrigation Central Asia rice cotton", "sholi", "Xorazm", "Sho'rlangan tuproqlarni yuvish va sug'orish (Xorazm/Orol)", "soil"),
    ("Erysiphe necator grapevine powdery mildew control", "uzum", "Samarqand", "Uzum un shudring kasalligi (Erysiphe necator)", "disease"),
]

ARXIV_TOPICS: List[Tuple[str, str, str]] = [
    ("PlantDoc PlantVillage leaf disease classification", "umumiy", "PlantVillage va PlantDoc tasvir AI aniqligi"),
    ("IP102 insect pest recognition deep learning", "paxta", "IP102 102-sinfli zararkunanda tasvir modeli"),
    ("PlantWild plant disease in the wild", "umumiy", "PlantWild tabiiy dala sharoiti tasvir benchmarki"),
    ("wheat rust rice leaf disease CNN", "bug'doy", "Bug'doy zangi va sholi bargi neyron tarmoq tahlili"),
]

OPENALEX_TOPICS: List[Tuple[str, str, str, str]] = [
    ("FAO crop evapotranspiration FAO-56 irrigation scheduling salinity", "umumiy", "Xorazm", "FAO-56 sug'orish va tuproq sho'rligi boshqaruvi"),
    ("CABI PlantwisePlus tomato wheat cotton pest management", "umumiy", "Toshkent", "CABI / PlantwisePlus ekin himoyasi bo'yicha ilmiy tavsiyalar"),
    ("cotton drip irrigation Uzbekistan Aral Sea water productivity", "paxta", "Xorazm", "O'zbekiston va Orol bo'yida tomchilatib sug'orish samaradorligi"),
]


def clean_text(raw: str, max_len: int = 440) -> str:
    txt = re.sub(r"\s+", " ", (raw or "")).strip()
    if len(txt) <= max_len:
        return txt
    cut = txt[:max_len].rsplit(" ", 1)[0]
    return f"{cut}..."


def make_slug(prefix: str, unique_key: str) -> str:
    digest = hashlib.md5(unique_key.encode("utf-8")).hexdigest()[:10]
    return f"{prefix}-{digest}"


def decode_openalex_abstract(inv_index: dict | None) -> str:
    if not inv_index or not isinstance(inv_index, dict):
        return ""
    words: Dict[int, str] = {}
    for word, positions in inv_index.items():
        if isinstance(positions, list):
            for pos in positions:
                words[int(pos)] = str(word)
    if not words:
        return ""
    return " ".join(words[i] for i in sorted(words.keys()))


def fetch_pubmed() -> Tuple[List[dict], List[dict]]:
    knowledge_rows: List[dict] = []
    train_rows: List[dict] = []
    for query, crop, region, uz_topic, cat in PUBMED_TOPICS:
        try:
            esearch = requests.get(
                "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi",
                params={"db": "pubmed", "term": query, "retmax": 3, "retmode": "json", "sort": "relevance"},
                headers=HEADERS,
                timeout=20,
            )
            esearch.raise_for_status()
            ids = esearch.json().get("esearchresult", {}).get("idlist", [])
            if not ids:
                continue

            efetch = requests.get(
                "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi",
                params={"db": "pubmed", "id": ",".join(ids), "retmode": "xml"},
                headers=HEADERS,
                timeout=25,
            )
            efetch.raise_for_status()
            root = ET.fromstring(efetch.text)
            for art in root.findall(".//PubmedArticle"):
                pmid = art.findtext(".//MedlineCitation/PMID", default="").strip()
                title = clean_text(art.findtext(".//ArticleTitle", default=""), 180)
                abs_parts = [clean_text("".join(ab.itertext()), 1000) for ab in art.findall(".//Abstract/AbstractText")]
                abstract = clean_text(" ".join(abs_parts), 420)
                year = art.findtext(".//JournalIssue/PubDate/Year", default="") or art.findtext(".//MedlineDate", default="")
                if not title or len(abstract) < 60:
                    continue

                slug = make_slug(f"pubmed-{crop}", pmid or title)
                summary_uz = f"[PubMed {year}] {uz_topic} bo'yicha ilmiy tadqiqot ({title}): {abstract}"
                knowledge_rows.append({
                    "slug": slug,
                    "category": cat,
                    "crop": crop,
                    "region": region,
                    "title_uz": f"Ilmiy tadqiqot: {uz_topic} ({year or 'PubMed'})",
                    "scientific_name": title[:120],
                    "summary_uz": summary_uz,
                    "treatments": [],
                    "source_name": f"PubMed PMID:{pmid}",
                    "source_url": f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/" if pmid else "https://pubmed.ncbi.nlm.nih.gov/",
                    "verified_by": "pubmed-eutils",
                })
                train_rows.append({
                    "instruction": f"{uz_topic} bo'yicha xalqaro ilmiy tadqiqotlarda qanday usullar samarali deb topilgan?",
                    "input": f"Ekin: {crop} | Hudud: {region} | Manba: PubMed PMID:{pmid}",
                    "output": f"{uz_topic} bo'yicha PubMed ilmiy xulosasi ({title}): {abstract}",
                    "source": "PubMed_Scientific_RAG",
                    "topic": f"pubmed_{crop}_{pmid}",
                })
            time.sleep(0.4)
        except Exception as exc:
            print(f"[pubmed warn] {query}: {exc}")
    return knowledge_rows, train_rows


def fetch_arxiv() -> Tuple[List[dict], List[dict]]:
    knowledge_rows: List[dict] = []
    train_rows: List[dict] = []
    for query, crop, uz_topic in ARXIV_TOPICS:
        try:
            r = requests.get(
                "https://export.arxiv.org/api/query",
                params={"search_query": f"all:{query}", "start": 0, "max_results": 2},
                headers=HEADERS,
                timeout=25,
            )
            r.raise_for_status()
            ns = {"a": "http://www.w3.org/2005/Atom"}
            root = ET.fromstring(r.text)
            for entry in root.findall("a:entry", ns):
                link = (entry.findtext("a:id", default="", namespaces=ns) or "").strip()
                title = clean_text(entry.findtext("a:title", default="", namespaces=ns), 170)
                abstract = clean_text(entry.findtext("a:summary", default="", namespaces=ns), 400)
                if not title or len(abstract) < 60:
                    continue
                arxiv_id = link.rsplit("/", 1)[-1]
                slug = make_slug("arxiv-cv", arxiv_id or title)
                knowledge_rows.append({
                    "slug": slug,
                    "category": "ai_vision",
                    "crop": crop,
                    "region": "O'zbekiston",
                    "title_uz": f"arXiv AI maqola: {uz_topic} ({arxiv_id})",
                    "scientific_name": title[:120],
                    "summary_uz": f"[arXiv] {uz_topic}: {title}. Natija: {abstract}",
                    "treatments": [],
                    "source_name": f"arXiv:{arxiv_id}",
                    "source_url": link or "https://arxiv.org/",
                    "verified_by": "arxiv-atom-api",
                })
                train_rows.append({
                    "instruction": f"{uz_topic} uchun qaysi kompyuter ko'rishi (AI vision) yondashuvlari yaxshi ishlaydi?",
                    "input": f"Dataset / mavzu: {query}",
                    "output": f"arXiv tadqiqoti ({title}) xulosasi: {abstract}",
                    "source": "arXiv_AgTech_RAG",
                    "topic": f"arxiv_{arxiv_id}",
                })
            time.sleep(0.4)
        except Exception as exc:
            print(f"[arxiv warn] {query}: {exc}")
    return knowledge_rows, train_rows


def fetch_openalex() -> Tuple[List[dict], List[dict]]:
    knowledge_rows: List[dict] = []
    train_rows: List[dict] = []
    for query, crop, region, uz_topic in OPENALEX_TOPICS:
        try:
            r = requests.get(
                "https://api.openalex.org/works",
                params={"search": query, "filter": "is_oa:true", "per-page": 3},
                headers=HEADERS,
                timeout=25,
            )
            r.raise_for_status()
            for work in r.json().get("results", []):
                title = clean_text(work.get("display_name", ""), 170)
                abstract = clean_text(decode_openalex_abstract(work.get("abstract_inverted_index")), 420)
                year = work.get("publication_year", "")
                doi = work.get("doi") or work.get("id") or "https://openalex.org/"
                if not title or len(abstract) < 60:
                    continue
                slug = make_slug("openalex", doi)
                knowledge_rows.append({
                    "slug": slug,
                    "category": "fao_cabi_open",
                    "crop": crop,
                    "region": region,
                    "title_uz": f"FAO / Xalqaro tadqiqot: {uz_topic} ({year})",
                    "scientific_name": title[:120],
                    "summary_uz": f"[OpenAlex {year}] {uz_topic} ({title}): {abstract}",
                    "treatments": [],
                    "source_name": "OpenAlex Open Agronomy (FAO/CABI-indexed)",
                    "source_url": doi,
                    "verified_by": "openalex-oa-api",
                })
                train_rows.append({
                    "instruction": f"{uz_topic} bo'yicha xalqaro FAO va ochiq ilmiy maqolalarda qanday tavsiya berilgan?",
                    "input": f"Hudud: {region} | Ekin: {crop}",
                    "output": f"Ochiq xalqaro tadqiqot ({title}, {year}): {abstract}",
                    "source": "OpenAlex_FAO_RAG",
                    "topic": f"openalex_{year}_{crop}",
                })
            time.sleep(0.3)
        except Exception as exc:
            print(f"[openalex warn] {query}: {exc}")
    return knowledge_rows, train_rows


def merge_and_save(new_k: List[dict], new_t: List[dict]):
    bundle = json.loads(KNOWLEDGE_PATH.read_text(encoding="utf-8"))
    existing_k: List[dict] = bundle.get("knowledge", [])
    seen_slugs = {item.get("slug") for item in existing_k if item.get("slug")}

    added_k = 0
    for row in new_k:
        if row["slug"] not in seen_slugs:
            existing_k.append(row)
            seen_slugs.add(row["slug"])
            added_k += 1

    existing_t: List[dict] = []
    seen_instr = set()
    if TRAIN_PATH.exists():
        for line in TRAIN_PATH.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            obj = json.loads(line)
            existing_t.append(obj)
            seen_instr.add((obj.get("instruction", ""), obj.get("topic", "")))

    added_t = 0
    for row in new_t:
        key = (row.get("instruction", ""), row.get("topic", ""))
        if key not in seen_instr:
            existing_t.append(row)
            seen_instr.add(key)
            added_t += 1

    with TRAIN_PATH.open("w", encoding="utf-8") as fh:
        for obj in existing_t:
            fh.write(json.dumps(obj, ensure_ascii=False) + "\n")

    bundle["generated_at"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    bundle["knowledge"] = existing_k
    bundle.setdefault("stats", {})
    bundle["stats"]["knowledge_count"] = len(existing_k)
    bundle["stats"]["training_samples_count"] = len(existing_t)
    KNOWLEDGE_PATH.write_text(json.dumps(bundle, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"[done] +{added_k} yangi ilmiy RAG yozuv qo'shildi (Jami knowledge: {len(existing_k)})")
    print(f"[done] +{added_t} yangi trening namuna qo'shildi (Jami training samples: {len(existing_t)})")


def main():
    print("[rag-collector] PubMed, arXiv va OpenAlex (FAO/CABI ochiq manbalar) dan yig'ilmoqda...")
    pk, pt = fetch_pubmed()
    print(f"  PubMed: {len(pk)} maqola")
    ak, at = fetch_arxiv()
    print(f"  arXiv: {len(ak)} maqola")
    ok, ot = fetch_openalex()
    print(f"  OpenAlex/FAO-open: {len(ok)} maqola")

    merge_and_save(pk + ak + ok, pt + at + ot)


if __name__ == "__main__":
    main()
