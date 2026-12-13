#!/usr/bin/env python3
"""
3-bosqich (3.2 - 3.3): Hujjatlarni 300-500 so'zli bo'laklarga bo'lish,
384-o'lchamli embedding hisoblash va disease_reference jadvaliga SQL tayyorlash.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
KNOWLEDGE_JSON = ROOT / "data" / "agro_knowledge.json"
OUT_CHUNKS = ROOT / "data" / "rag_chunks.jsonl"
OUT_SQL = ROOT / "supabase" / "SEED_DISEASE_VECTORS.sql"


def chunk_words(text: str, min_words: int = 300, max_words: int = 450, overlap: int = 50):
    words = text.split()
    if len(words) <= max_words:
        return [text]
    chunks = []
    start = 0
    while start < len(words):
        end = min(len(words), start + max_words)
        chunks.append(" ".join(words[start:end]))
        if end == len(words):
            break
        start = max(start + min_words, end - overlap)
    return chunks


def trigram_embed_384(text: str) -> list[float]:
    """Deterministic 384-d unit vector fallback when no external embedding model is passed."""
    vec = [0.0] * 384
    clean = text.lower()
    for i in range(max(1, len(clean) - 2)):
        tri = clean[i:i + 3]
        h = int(hashlib.md5(tri.encode("utf-8")).hexdigest()[:8], 16)
        vec[h % 384] += 1.0
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [round(v / norm, 6) for v in vec]


def get_embedder(model_name: str):
    if model_name == "multilingual-e5":
        try:
            from sentence_transformers import SentenceTransformer
            m = SentenceTransformer("intfloat/multilingual-e5-small")
            return lambda texts: [v.tolist() for v in m.encode(["passage: " + t for t in texts], normalize_embeddings=True)]
        except Exception as exc:
            print(f"[warn] sentence-transformers topilmadi ({exc}), 384-d trigram embedding ishlatiladi.")
    return lambda texts: [trigram_embed_384(t) for t in texts]


def sqlesc(s: str) -> str:
    return str(s).replace("'", "''")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--embedder", default="trigram", choices=["trigram", "multilingual-e5"])
    args = ap.parse_args()

    bundle = json.loads(KNOWLEDGE_JSON.read_text(encoding="utf-8"))
    embed_fn = get_embedder(args.embedder)

    raw_chunks = []
    for rec in bundle.get("knowledge", []):
        treats = ", ".join(
            f"{t.get('name', '')} ({t.get('frequency', '')})"
            for t in rec.get("treatments", [])
        )
        full_text = f"{rec['title_uz']} ({rec.get('scientific_name', '')}). {rec['summary_uz']}"
        if treats:
            full_text += f" Tasdiqlangan dori: {treats}."

        for idx, ch in enumerate(chunk_words(full_text)):
            raw_chunks.append({
                "slug": f"{rec['slug']}-c{idx}",
                "crop": rec.get("crop", "umumiy"),
                "disease_name": rec["title_uz"],
                "chunk_index": idx,
                "content": ch,
                "verified_dose": treats or None,
                "source_name": rec.get("source_name", "UzAgro"),
                "verified_by_agronom": rec.get("category") == "disease",
            })

    vectors = embed_fn([c["content"] for c in raw_chunks])

    OUT_CHUNKS.parent.mkdir(parents=True, exist_ok=True)
    with OUT_CHUNKS.open("w", encoding="utf-8") as f:
        for c, v in zip(raw_chunks, vectors):
            f.write(json.dumps({**c, "embedding": v}, ensure_ascii=False) + "\n")

    sql_lines = ["-- Stage 3.3: disease_reference chunks + 384-d vectors", ""]
    for c, v in zip(raw_chunks, vectors):
        vec_str = "[" + ",".join(str(x) for x in v) + "]"
        vdose = "NULL" if not c["verified_dose"] else f"'{sqlesc(c['verified_dose'])}'"
        vflag = "true" if c["verified_by_agronom"] else "false"
        sql_lines.append(
            "insert into disease_reference (slug, crop, disease_name, chunk_index, content, verified_dose, source_name, verified_by_agronom, embedding) "
            f"values ('{sqlesc(c['slug'])}', '{sqlesc(c['crop'])}', '{sqlesc(c['disease_name'])}', {c['chunk_index']}, '{sqlesc(c['content'])}', {vdose}, '{sqlesc(c['source_name'])}', {vflag}, '{vec_str}'::vector) "
            "on conflict (slug) do update set content=excluded.content, embedding=excluded.embedding, verified_dose=excluded.verified_dose;"
        )

    OUT_SQL.write_text("\n".join(sql_lines) + "\n", encoding="utf-8")
    print(f"Tayyor: {len(raw_chunks)} chunk -> {OUT_CHUNKS.name} & {OUT_SQL.name}")


if __name__ == "__main__":
    main()
