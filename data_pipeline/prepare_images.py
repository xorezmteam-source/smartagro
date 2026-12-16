#!/usr/bin/env python3
"""
Xom rasm datasetlarini tozalash:
  - papka nomi = sinf (class), .git va yashirin papkalarni chetlab o'tish
  - RGB ga o'tkazish, uzun tomonini --size ga kichraytirish, JPEG q=85
  - aniq dublikatlarni olib tashlash
  - 80/10/10 train/val/test (hash bo'yicha, har safar bir xil)
  - manifest.csv yaratish (ko'p oqimli tez ishlovchi versiya)
"""
import argparse
import csv
import hashlib
import io
import os
import re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, UnidentifiedImageError

EXT = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", s.lower()).strip("_")


def split_of(h: str) -> str:
    v = int(h[:8], 16) % 100
    return "train" if v < 80 else "val" if v < 90 else "test"


def iter_source_images(src: Path):
    for root, dirs, files in os.walk(src):
        dirs[:] = sorted(d for d in dirs if not d.startswith(".") and d != "__pycache__")
        root_path = Path(root)
        for fname in sorted(files):
            p = root_path / fname
            if p.suffix.lower() in EXT:
                rel_parts = p.relative_to(src).parts
                if len(rel_parts) >= 3:
                    yield p, rel_parts[0], norm(p.parent.name)


def process_one(item, size: int):
    f, source, cls = item
    try:
        with Image.open(f) as raw_im:
            im = raw_im.convert("RGB")
            im.thumbnail((size, size), Image.LANCZOS)
            buf = io.BytesIO()
            im.save(buf, "JPEG", quality=85)
        data = buf.getvalue()
        h = hashlib.md5(data).hexdigest()
        return ("ok", source, cls, h, data)
    except (UnidentifiedImageError, OSError):
        return ("bad", source, cls, "", b"")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default="data/images_raw")
    ap.add_argument("--dst", default="data/images_clean")
    ap.add_argument("--size", type=int, default=512)
    ap.add_argument("--max-per-class", type=int, default=0, help="0 = cheklovsiz")
    ap.add_argument("--workers", type=int, default=8)
    a = ap.parse_args()

    src, dst = Path(a.src), Path(a.dst)
    candidates = list(iter_source_images(src))
    print(f"[prepare] {len(candidates)} ta nomzod rasm topildi, {a.workers} oqimda ishlanmoqda...")

    seen, per_class, rows = set(), {}, []
    bad = dup = 0

    with ThreadPoolExecutor(max_workers=max(1, a.workers)) as pool:
        for idx, res in enumerate(pool.map(lambda it: process_one(it, a.size), candidates, chunksize=64), 1):
            status, source, cls, h, data = res
            if status != "ok":
                bad += 1
                continue
            key = (source, cls)
            if a.max_per_class and per_class.get(key, 0) >= a.max_per_class:
                continue
            if h in seen:
                dup += 1
                continue
            seen.add(h)
            sp = split_of(h)
            out = dst / sp / f"{source}__{cls}" / f"{h}.jpg"
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_bytes(data)
            per_class[key] = per_class.get(key, 0) + 1
            rows.append([str(out.relative_to(dst)), source, cls, sp])
            if idx % 5000 == 0:
                print(f"  [{idx}/{len(candidates)}] saqlandi: {len(rows)} | dublikat: {dup} | buzuq: {bad}", flush=True)

    dst.mkdir(parents=True, exist_ok=True)
    with open(dst / "manifest.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["path", "source", "class", "split"])
        w.writerows(rows)

    print(f"Saqlandi: {len(rows)} rasm | buzuq: {bad} | dublikat: {dup}")
    print(f"Sinflar soni: {len(per_class)} | manifest: {dst / 'manifest.csv'}")


if __name__ == "__main__":
    main()
