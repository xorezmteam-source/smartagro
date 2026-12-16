#!/usr/bin/env python3
"""
Smart Agro AI — Double Training & Custom Ollama Model Builder

1. Ochiq manbalar + JSONL trening datasi + Supabase 'feedback' (fermerlar tuzatishlari) ni birlashtiradi
2. 'ai_model/Modelfile.generated' ni yangi trening misollar bilan boyitadi (double training)
3. 'ollama create smartagro-ai -f ai_model/Modelfile.generated' orqali o'zimizning lokal modelni quradi
4. 'nomic-embed-text' bilan RAG embedding indeksini yangilaydi
5. Qwen/Llama LoRA fine-tuning uchun tayyor ChatML dataset ('data/smartagro_chatml_train.jsonl') chiqaradi
"""
import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
TRAIN_JSONL = ROOT / "data" / "smartagro_uz_train.jsonl"
CHATML_JSONL = ROOT / "data" / "smartagro_chatml_train.jsonl"
RAG_EMBED_JSON = ROOT / "data" / "rag_ollama_embeddings.json"
KNOWLEDGE_JSON = ROOT / "data" / "agro_knowledge.json"
MODELFILE_BASE = ROOT / "ai_model" / "Modelfile"
MODELFILE_GEN = ROOT / "ai_model" / "Modelfile.generated"

OLLAMA_URL = os.getenv("OLLAMA_API_BASE", "http://127.0.0.1:11434")
MODEL_NAME = os.getenv("SMARTAGRO_MODEL_NAME", "smartagro-ai")
EMBED_MODEL = os.getenv("OLLAMA_EMBED_MODEL", "nomic-embed-text")


def fetch_supabase_feedback() -> list[dict]:
    url = os.getenv("SUPABASE_URL") or os.getenv("NEXT_PUBLIC_SUPABASE_URL")
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("NEXT_PUBLIC_SUPABASE_ANON_KEY")
    if not url or not key or "your-project" in url:
        return []
    try:
        r = requests.get(
            f"{url.rstrip('/')}/rest/v1/feedback?select=crop,predicted_disease,is_correct,correct_disease,region&limit=200",
            headers={"apikey": key, "Authorization": f"Bearer {key}"},
            timeout=15,
        )
        if r.status_code == 200:
            rows = r.json()
            samples = []
            for row in rows:
                if row.get("is_correct") is False and row.get("correct_disease"):
                    crop = row.get("crop") or "ekin"
                    samples.append({
                        "instruction": f"{row.get('region') or 'O`zbekiston'} hududida {crop} da {row['correct_disease']} belgilari bo'lsa qanday tashxis qo'yish kerak?",
                        "input": f"Oldingi taxmin xato edi: {row.get('predicted_disease')}. To'g'ri tashxis: {row['correct_disease']}",
                        "output": f"To'g'ri tashxis: {row['correct_disease']} ({crop}). Fermer va agronom tasdiqlagan ma'lumot asosida tekshirildi.",
                        "source": "supabase_feedback_double_train",
                        "topic": "feedback_correction",
                    })
            return samples
    except Exception as exc:
        print(f"[warn] Supabase feedback olishda xato: {exc}")
    return []


def load_training_samples() -> list[dict]:
    samples = []
    if TRAIN_JSONL.exists():
        for line in TRAIN_JSONL.read_text(encoding="utf-8").splitlines():
            if line.strip():
                samples.append(json.loads(line))
    fb_samples = fetch_supabase_feedback()
    if fb_samples:
        print(f"[double-train] Supabase feedback'dan {len(fb_samples)} ta tuzatish qo'shildi!")
        samples.extend(fb_samples)
    return samples


def export_chatml_dataset(samples: list[dict]):
    sys_msg = (
        "Siz Smart Agro AI — O'zbekiston fermerlari uchun yaratilgan AI agronomisiz. "
        "Lotin va kirill o'zbek tilida qisqa, aniq va tasdiqlangan dori/doza bilan javob bering."
    )
    with CHATML_JSONL.open("w", encoding="utf-8") as f:
        for s in samples:
            user_content = s["instruction"] + (f"\nKontekst: {s['input']}" if s.get("input") else "")
            row = {
                "messages": [
                    {"role": "system", "content": sys_msg},
                    {"role": "user", "content": user_content},
                    {"role": "assistant", "content": s["output"]},
                ]
            }
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
    print(f"[dataset] {len(samples)} ta ChatML namuna saqlandi -> {CHATML_JSONL.name}")


def build_modelfile(samples: list[dict]):
    base = MODELFILE_BASE.read_text(encoding="utf-8").strip()
    # Eng muhim 5 ta turli mavzudagi (ayniqsa SmartAgro_Uzbek_Expert va feedback) namunani singdirish
    prioritized = sorted(
        samples,
        key=lambda s: 0 if s.get("source") in ("SmartAgro_Uzbek_Expert", "supabase_feedback_double_train") else 1,
    )
    selected = []
    seen_topics = set()
    for s in prioritized:
        t = s.get("topic", "")
        if t not in seen_topics:
            selected.append(s)
            seen_topics.add(t)
        if len(selected) >= 5:
            break

    blocks = [base, ""]
    for s in selected:
        q = s["instruction"].replace('"', "'")[:220]
        a = s["output"].replace('"', "'")[:320]
        blocks.append(f'MESSAGE user "{q}"')
        blocks.append(f'MESSAGE assistant "{a}"')

    MODELFILE_GEN.write_text("\n".join(blocks) + "\n", encoding="utf-8")
    print(f"[modelfile] {MODELFILE_GEN.name} yaratildi ({len(selected)} ta double-train misol bilan)")


def build_ollama_rag_embeddings():
    if not KNOWLEDGE_JSON.exists():
        return
    bundle = json.loads(KNOWLEDGE_JSON.read_text(encoding="utf-8"))
    records = bundle.get("knowledge", [])
    if not records:
        return
    texts = [f"search_document: {r['title_uz']} ({r.get('crop', '')}, {r.get('region', '')}): {r['summary_uz']}" for r in records]
    embedded = []
    for i in range(0, len(texts), 16):
        batch = texts[i:i + 16]
        r = requests.post(
            f"{OLLAMA_URL}/api/embed",
            json={"model": EMBED_MODEL, "input": batch},
            timeout=120,
        )
        r.raise_for_status()
        vecs = r.json()["embeddings"]
        for rec, vec in zip(records[i:i + 16], vecs):
            embedded.append({
                "slug": rec["slug"],
                "title_uz": rec["title_uz"],
                "crop": rec.get("crop", ""),
                "region": rec.get("region", ""),
                "summary_uz": rec["summary_uz"],
                "source_name": rec.get("source_name", ""),
                "embedding": vec,
            })
    RAG_EMBED_JSON.write_text(json.dumps(embedded, ensure_ascii=False), encoding="utf-8")
    print(f"[rag] {len(embedded)} ta hujjat {EMBED_MODEL} orqali vektorga o'tkazildi -> {RAG_EMBED_JSON.name}")


def create_ollama_model():
    print(f"[ollama] '{MODEL_NAME}' modeli yaratilmoqda...")
    res = subprocess.run(
        ["ollama", "create", MODEL_NAME, "-f", str(MODELFILE_GEN)],
        capture_output=True,
        text=True,
    )
    print(res.stdout + res.stderr)
    if res.returncode != 0:
        sys.exit(res.returncode)

    vision_mf = ROOT / "ai_model" / "Modelfile.vision"
    if vision_mf.exists():
        lst = subprocess.run(["ollama", "list"], capture_output=True, text=True).stdout
        if "qwen3-vl:2b-instruct" in lst:
            print("[ollama] 'smartagro-vision' multimodal modeli yaratilmoqda...")
            vres = subprocess.run(
                ["ollama", "create", "smartagro-vision", "-f", str(vision_mf)],
                capture_output=True,
                text=True,
            )
            print(vres.stdout + vres.stderr)


def rag_lookup(query: str, top_k: int = 3) -> str:
    import numpy as np  # type: ignore

    if not RAG_EMBED_JSON.exists():
        return ""
    docs = json.loads(RAG_EMBED_JSON.read_text(encoding="utf-8"))
    if not docs:
        return ""
    r = requests.post(
        f"{OLLAMA_URL}/api/embed",
        json={"model": EMBED_MODEL, "input": f"search_query: {query}"},
        timeout=60,
    )
    r.raise_for_status()
    q_vec = np.array(r.json()["embeddings"][0], dtype=np.float32)
    q_norm = np.linalg.norm(q_vec) + 1e-9
    scored = []
    for d in docs:
        v = np.array(d["embedding"], dtype=np.float32)
        sim = float(np.dot(q_vec, v) / (q_norm * (np.linalg.norm(v) + 1e-9)))
        scored.append((sim, d))
    scored.sort(key=lambda x: x[0], reverse=True)
    return "\n".join(f"- [{d['title_uz']}]: {d['summary_uz']}" for _, d in scored[:top_k])


def evaluate_model():
    tests = [
        "Pomidor barglarida qo'ng'ir konsentrik dog'lar chiqdi, nima sepish kerak?",
        "Xorazm tuprog'i sho'rlangan (EC 5.5), sholi uchun nima maslahat berasiz?",
    ]
    for q in tests:
        ctx = rag_lookup(q, top_k=2)
        prompt = f"RAG KONTEKST:\n{ctx}\n\nFERMER SAVOLI: {q}" if ctx else q
        r = requests.post(
            f"{OLLAMA_URL}/api/chat",
            json={
                "model": MODEL_NAME,
                "stream": False,
                "options": {"temperature": 0.4, "repeat_penalty": 1.18, "repeat_last_n": 128, "num_predict": 180},
                "messages": [{"role": "user", "content": prompt}],
            },
            timeout=180,
        )
        r.raise_for_status()
        ans = r.json().get("message", {}).get("content", "").strip()
        print(f"\n[TEST Q] {q}\n[SMARTAGRO-AI] {ans}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--skip-ollama", action="store_true", help="Faqat dataset va Modelfile yaratish")
    ap.add_argument("--skip-eval", action="store_true")
    args = ap.parse_args()

    samples = load_training_samples()
    export_chatml_dataset(samples)
    build_modelfile(samples)

    if not args.skip_ollama:
        create_ollama_model()
        build_ollama_rag_embeddings()
        if not args.skip_eval:
            evaluate_model()


if __name__ == "__main__":
    main()
