#!/usr/bin/env python3
"""
Xom rasm datasetlarini tozalash:
  - papka nomi = sinf (class)
  - RGB ga o'tkazish, uzun tomonini --size ga kichraytirish, JPEG q=85
  - aniq dublikatlarni olib tashlash
  - 80/10/10 train/val/test (hash bo'yicha, har safar bir xil)
  - manifest.csv yaratish
"""
import argparse
import csv
import hashlib
import io
import re
from pathlib import Path

from PIL import Image, UnidentifiedImageError

EXT = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", s.lower()).strip("_")


def split_of(h: str) -> str:
    v = int(h[:8], 16) % 100
    return "train" if v < 80 else "val" if v < 90 else "test"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default="data/images_raw")
    ap.add_argument("--dst", default="data/images_clean")
    ap.add_argument("--size", type=int, default=512)
    ap.add_argument("--max-per-class", type=int, default=0, help="0 = cheklovsiz")
    a = ap.parse_args()

    src, dst = Path(a.src), Path(a.dst)
    seen, per_class, rows = set(), {}, []
    bad = dup = 0

    for f in sorted(src.rglob("*")):
        if f.suffix.lower() not in EXT or not f.is_file():
            continue
        source = f.relative_to(src).parts[0]
        cls = norm(f.parent.name)
        key = (source, cls)
        if a.max_per_class and per_class.get(key, 0) >= a.max_per_class:
            continue
        try:
            im = Image.open(f).convert("RGB")
            im.thumbnail((a.size, a.size), Image.LANCZOS)
            buf = io.BytesIO()
            im.save(buf, "JPEG", quality=85)
        except (UnidentifiedImageError, OSError):
            bad += 1
            continue
        data = buf.getvalue()
        h = hashlib.md5(data).hexdigest()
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

    dst.mkdir(parents=True, exist_ok=True)
    with open(dst / "manifest.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["path", "source", "class", "split"])
        w.writerows(rows)

    print(f"Saqlandi: {len(rows)} rasm | buzuq: {bad} | dublikat: {dup}")
    print(f"Sinflar soni: {len(per_class)} | manifest: {dst / 'manifest.csv'}")


if __name__ == "__main__":
    main()
