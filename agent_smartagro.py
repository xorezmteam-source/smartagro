#!/usr/bin/env python3
"""
Smart Agro AI — O'zimizning Aider + Ollama + RAG Coding Agent
Faqat lokal Ollama (nomic-embed-text + qwen2.5-coder:3b / smartagro-ai) dan foydalanadi.
"""
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
import requests

OLLAMA_URL = os.getenv("OLLAMA_API_BASE", "http://127.0.0.1:11434")
EMBED_MODEL = os.getenv("OLLAMA_EMBED_MODEL", "nomic-embed-text")
CODING_MODEL = os.getenv("SMARTAGRO_CODING_MODEL", "ollama_chat/qwen2.5-coder:3b")

ROOT = Path(__file__).resolve().parent
RAG_FILE = ROOT / "data" / "rag_ollama_embeddings.json"
CONTEXT_MD = ROOT / "rag_context.md"
TARGET_FILES = [
    "lib/local-ai.ts",
    "lib/vision-diagnose.ts",
    "lib/agro-features.ts",
    "app/api/agronom/route.ts",
    "app/api/diagnose/route.ts",
]

os.chdir(ROOT)
os.environ["OLLAMA_API_BASE"] = OLLAMA_URL


def retrieve_context(task: str, top_k: int = 4):
    if not RAG_FILE.exists():
        print("RAG embeddings topilmadi, avval: python scripts/train_local_ai.py")
        return
    docs = json.loads(RAG_FILE.read_text(encoding="utf-8"))
    if not docs:
        return
    r = requests.post(
        f"{OLLAMA_URL}/api/embed",
        json={"model": EMBED_MODEL, "input": [f"search_query: {task}"]},
        timeout=60,
    )
    r.raise_for_status()
    q = np.array(r.json()["embeddings"][0])
    vecs = np.array([d["embedding"] for d in docs])
    scores = (vecs @ q) / (np.linalg.norm(vecs, axis=1) * np.linalg.norm(q) + 1e-12)
    idxs = np.argsort(scores)[-top_k:][::-1]
    parts = ["# Smart Agro AI — Retrieved Context"]
    for idx in idxs:
        d = docs[idx]
        parts.append(f"## {d['title_uz']} ({d['source_name']})\n{d['summary_uz']}")
    CONTEXT_MD.write_text("\n\n".join(parts), encoding="utf-8")
    print(f"[RAG] {len(idxs)} ta hujjat olindi -> {CONTEXT_MD.name}")


def find_aider():
    found = shutil.which("aider")
    if found:
        return found
    wsl_aider = Path("/home/xorezm/aider-ai/.venv/bin/aider")
    return str(wsl_aider) if wsl_aider.exists() else "aider"


def main():
    task = " ".join(sys.argv[1:]).strip()
    if not task:
        task = input("Smart Agro AI uchun vazifani yozing: ").strip()
    if not task:
        return

    retrieve_context(task)

    cmd = [
        find_aider(),
        "--model", CODING_MODEL,
        "--edit-format", "whole",
        "--map-tokens", "0",
        "--no-analytics",
        "--no-auto-commits",
        "--no-dirty-commits",
        "--disable-playwright",
        "--no-detect-urls",
        "--yes-always",
    ]
    if CONTEXT_MD.exists():
        cmd += ["--read", str(CONTEXT_MD)]
    cmd += ["--message", task, *TARGET_FILES]

    sys.exit(subprocess.run(cmd).returncode)


if __name__ == "__main__":
    main()
