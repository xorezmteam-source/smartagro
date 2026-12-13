#!/usr/bin/env python3
"""
7-bosqich: Xorazm / PlantDoc test datasetida Claude Vision aniqligi, tezligi va narxini o'lchash.

Ishlatish:
  ANTHROPIC_API_KEY=sk-ant-... python scripts/benchmark_diagnose.py --manifest D:/smartagro_data/images_clean/manifest.csv --limit 20
"""
import argparse
import base64
import csv
import json
import os
import time
from pathlib import Path

import requests


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", default="/mnt/d/smartagro_data/images_clean/manifest.csv")
    ap.add_argument("--split", default="test")
    ap.add_argument("--limit", type=int, default=20)
    args = ap.parse_args()

    key = os.getenv("ANTHROPIC_API_KEY", "")
    mpath = Path(args.manifest)
    if not mpath.exists():
        print(f"Manifest topilmadi: {mpath}. Avval prepare_images.py ishga tushiring.")
        return

    with mpath.open("r", encoding="utf-8") as f:
        rows = [r for r in csv.DictReader(f) if r.get("split") == args.split][:args.limit]

    if not rows:
        print("Test rasmlar topilmadi.")
        return

    latencies = []
    hits = 0
    total_cost_usd = 0.0

    for idx, row in enumerate(rows, 1):
        img_path = mpath.parent / row["path"]
        if not img_path.exists():
            continue
        b64 = base64.b64encode(img_path.read_bytes()).decode("ascii")
        expected = row["class"].replace("_", " ").lower()

        if not key:
            print(f"[{idx}/{len(rows)}] {row['class']} (API key yo'q -> quruq tekshiruv)")
            continue

        t0 = time.monotonic()
        r = requests.post(
            "https://api.anthropic.com/v1/messages",
            headers={
                "Content-Type": "application/json",
                "x-api-key": key,
                "anthropic-version": "2023-06-01",
            },
            json={
                "model": "claude-sonnet-4-6",
                "max_tokens": 300,
                "messages": [{
                    "role": "user",
                    "content": [
                        {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": b64}},
                        {"type": "text", "text": 'Identify the crop and disease in JSON: {"crop": "...", "disease": "..."}'},
                    ],
                }],
            },
            timeout=45,
        )
        dt = time.monotonic() - t0
        latencies.append(dt)
        data = r.json()
        usage = data.get("usage", {})
        cost = (usage.get("input_tokens", 1200) * 3.0 + usage.get("output_tokens", 120) * 15.0) / 1_000_000
        total_cost_usd += cost

        txt = data.get("content", [{}])[0].get("text", "").lower()
        ok = any(tok in txt for tok in expected.split() if len(tok) > 3)
        if ok:
            hits += 1
        print(f"[{idx}/{len(rows)}] expected={expected} | match={ok} | {dt:.2f}s | ${cost:.4f}")

    if latencies:
        print(f"\nNatija: Accuracy={hits}/{len(latencies)} ({hits/len(latencies)*100:.1f}%), Avg={sum(latencies)/len(latencies):.2f}s, Cost=${total_cost_usd:.4f}")


if __name__ == "__main__":
    main()
