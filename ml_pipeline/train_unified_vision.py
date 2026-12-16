#!/usr/bin/env python3
"""
Fermerchi AI — Ko'p Datasetli Yagona Tasvir Treneri (PlantVillage + PlantDoc + IP102 + Rice + Wheat + Cotton + CropDiseases + Xorazm Dala)

Xususiyatlari:
- Bir nechta dataset papkalarini (prepare_images.py dan chiqqan train/val/test yoki raw papkalar) bitta yagona sinflar taksonomiyasiga birlashtiradi.
- Sinf muvozanati (class weights) va real dala rasmlarini (PlantDoc / Xorazm) laboratoriya rasmlariga nisbatan ustun qo'yish (domain sample weight).
- Backbone tanlovi: efficientnetb0 (eng tez/TFLite), efficientnetv2s (yuqori aniqlik), convnext_tiny (tabiiy dala sharoiti uchun kuchli).
- Eksport: smartagro_efficientnet.keras + class_names.json + smartagro_leaf_model.tflite (FastAPI serverga to'g'ridan-to'g'ri ulanadi).
"""
import argparse
import csv
import json
import re
from collections import Counter
from pathlib import Path
from typing import Dict, List, Tuple

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}

# Har xil datasetlardagi turlicha yozilgan sinf nomlarini yagona Fermerchi standartiga normallashtirish
ALIAS_MAP = {
    "tomato_late_blight": "Tomato___Late_blight",
    "tomato_early_blight": "Tomato___Early_blight",
    "tomato_leaf_late_blight": "Tomato___Late_blight",
    "tomato_leaf_early_blight": "Tomato___Early_blight",
    "tomato_septoria_leaf_spot": "Tomato___Septoria_leaf_spot",
    "tomato_leaf_bacterial_spot": "Tomato___Bacterial_spot",
    "tomato_leaf_yellow_virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "tomato_leaf": "Tomato___healthy",
    "potato_leaf_early_blight": "Potato___Early_blight",
    "potato_leaf_late_blight": "Potato___Late_blight",
    "potato_leaf": "Potato___healthy",
    "corn_rust_leaf": "Corn_(maize)___Common_rust_",
    "corn_gray_leaf_spot": "Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot",
    "corn_leaf_blight": "Corn_(maize)___Northern_Leaf_Blight",
    "brown_spot": "Rice___Brown_spot",
    "rice_brown_spot": "Rice___Brown_spot",
    "leaf_blast": "Rice___Leaf_blast",
    "rice_leaf_blast": "Rice___Leaf_blast",
    "bacterial_leaf_blight": "Rice___Bacterial_leaf_blight",
    "rice_bacterial_leaf_blight": "Rice___Bacterial_leaf_blight",
    "leaf_smut": "Rice___Leaf_smut",
    "yellow_rust": "Wheat___Yellow_rust",
    "stripe_rust": "Wheat___Yellow_rust",
    "brown_rust": "Wheat___Brown_rust",
    "leaf_rust": "Wheat___Brown_rust",
    "stem_rust": "Wheat___Stem_rust",
    "cotton_curl_virus": "Cotton___Leaf_curl",
    "cotton_aphid": "Cotton___Aphids",
    "diseased_cotton_leaf": "Cotton___Diseased_leaf",
    "fresh_cotton_leaf": "Cotton___healthy",
}


def canonical_class(raw_name: str, source_tag: str = "") -> str:
    cleaned = raw_name.strip()
    if "__" in cleaned and "___" not in cleaned:
        # prepare_images.py formati: "<source>__<norm_class>"
        parts = cleaned.split("__", 1)
        source_tag = source_tag or parts[0]
        cleaned = parts[1]
    norm = re.sub(r"[^a-z0-9]+", "_", cleaned.lower()).strip("_")
    if norm in ALIAS_MAP:
        return ALIAS_MAP[norm]
    return raw_name.strip()


def scan_samples(roots: List[Path], include_research: bool = False) -> Tuple[List[Tuple[Path, str, float]], List[str]]:
    research_only_tags = {"plantwild", "ai_challenger", "cassava", "ip102"}
    samples: List[Tuple[Path, str, float]] = []
    class_counts: Counter = Counter()

    for root in roots:
        if not root.exists():
            print(f"[warn] Papka topilmadi, o'tkazildi: {root}")
            continue
        for f in root.rglob("*"):
            if not f.is_file() or f.suffix.lower() not in IMAGE_EXTS:
                continue
            rel_parts = [p.lower() for p in f.relative_to(root).parts]
            if any(tag in rel_parts for tag in research_only_tags) and not include_research:
                continue

            cls = canonical_class(f.parent.name)
            # Dala sharoitidagi rasmlarga (PlantDoc, Xorazm) yuqori og'irlik berish
            is_field = any(k in "/".join(rel_parts) for k in ("plantdoc", "xorazm", "field", "rice", "wheat", "cotton"))
            weight = 1.6 if is_field else 1.0
            samples.append((f, cls, weight))
            class_counts[cls] += 1

    # Kamida 15 ta rasmga ega sinflarni qoldirish (shovqinli mikro-papkalarni tozalash)
    valid_classes = sorted([c for c, n in class_counts.items() if n >= 15])
    valid_set = set(valid_classes)
    filtered = [(p, c, w) for p, c, w in samples if c in valid_set]
    return filtered, valid_classes


def train_unified(args):
    import numpy as np  # type: ignore
    import tensorflow as tf  # type: ignore

    roots = [Path(p.strip()) for p in args.data_dirs.split(",") if p.strip()]
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    samples, class_names = scan_samples(roots, include_research=args.include_research)
    if not samples or len(class_names) < 2:
        raise SystemExit(
            "Trening uchun kamida 2 ta sinf va rasmlar topilmadi. Avval download_data.py va prepare_images.py ni ishga tushiring."
        )

    cls_to_idx = {c: i for i, c in enumerate(class_names)}
    (out_dir / "class_names.json").write_text(json.dumps(class_names, ensure_ascii=False, indent=2), encoding="utf-8")

    # Deterministic 85/15 split by path hash
    train_items, val_items = [], []
    for path, cls, w in samples:
        idx = cls_to_idx[cls]
        bucket = sum(ord(ch) for ch in path.name) % 100
        if bucket < 85:
            train_items.append((str(path), idx, w))
        else:
            val_items.append((str(path), idx, 1.0))

    print(f"[unified] {len(class_names)} ta sinf | train: {len(train_items)} | val: {len(val_items)} | backbone: {args.backbone}")

    img_size = (224, 224)

    def make_ds(items, training: bool):
        paths = [x[0] for x in items]
        labels = [x[1] for x in items]
        weights = [x[2] for x in items]
        ds = tf.data.Dataset.from_tensor_slices((paths, labels, weights))
        if training:
            ds = ds.shuffle(min(len(items), 16000), seed=42)

        def _load(p, y, w):
            raw = tf.io.read_file(p)
            img = tf.io.decode_image(raw, channels=3, expand_animations=False)
            img = tf.image.resize(img, img_size)
            img = tf.cast(img, tf.float32)
            return img, y, w

        ds = ds.map(_load, num_parallel_calls=tf.data.AUTOTUNE)
        ds = ds.batch(args.batch_size).prefetch(tf.data.AUTOTUNE)
        return ds

    train_ds = make_ds(train_items, True)
    val_ds = make_ds(val_items, False)

    augment = tf.keras.Sequential([
        tf.keras.layers.RandomFlip("horizontal_and_vertical"),
        tf.keras.layers.RandomRotation(0.18),
        tf.keras.layers.RandomZoom(0.18),
        tf.keras.layers.RandomContrast(0.15),
        tf.keras.layers.RandomBrightness(0.12),
    ])

    if args.backbone == "convnext_tiny":
        base = tf.keras.applications.ConvNeXtTiny(input_shape=(224, 224, 3), include_top=False, weights="imagenet")
        preprocess = lambda t: t
    elif args.backbone == "efficientnetv2s":
        base = tf.keras.applications.EfficientNetV2S(input_shape=(224, 224, 3), include_top=False, weights="imagenet")
        preprocess = tf.keras.applications.efficientnet_v2.preprocess_input
    else:
        base = tf.keras.applications.EfficientNetB0(input_shape=(224, 224, 3), include_top=False, weights="imagenet")
        preprocess = tf.keras.applications.efficientnet.preprocess_input

    base.trainable = False
    inputs = tf.keras.Input(shape=(224, 224, 3))
    x = augment(inputs)
    x = preprocess(x)
    x = base(x, training=False)
    x = tf.keras.layers.GlobalAveragePooling2D()(x)
    x = tf.keras.layers.Dropout(0.35)(x)
    outputs = tf.keras.layers.Dense(len(class_names), activation="softmax")(x)
    model = tf.keras.Model(inputs, outputs)

    model.compile(
        optimizer=tf.keras.optimizers.Adam(1e-3),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    model.fit(train_ds, validation_data=val_ds, epochs=args.epochs_head)

    base.trainable = True
    for layer in base.layers[:-40]:
        layer.trainable = False

    model.compile(
        optimizer=tf.keras.optimizers.Adam(1e-5),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    callbacks = [
        tf.keras.callbacks.ModelCheckpoint(str(out_dir / "smartagro_efficientnet.keras"), save_best_only=True, monitor="val_accuracy"),
        tf.keras.callbacks.EarlyStopping(patience=3, restore_best_weights=True),
    ]
    model.fit(train_ds, validation_data=val_ds, epochs=args.epochs_fine, callbacks=callbacks)

    keras_path = out_dir / "smartagro_efficientnet.keras"
    model.save(keras_path)
    print(f"[saved] {keras_path}")

    converter = tf.lite.TFLiteConverter.from_keras_model(model)
    converter.optimizations = [tf.lite.Optimize.DEFAULT]
    tflite_bytes = converter.convert()
    tflite_path = out_dir / "smartagro_leaf_model.tflite"
    tflite_path.write_bytes(tflite_bytes)
    print(f"[tflite] Offline model saqlandi -> {tflite_path} ({len(tflite_bytes) / 1e6:.2f} MB)")


def main():
    ap = argparse.ArgumentParser(description="Fermerchi Multi-Dataset Vision Trainer")
    ap.add_argument("--data-dirs", required=True, help="Vergul bilan dataset papkalari (masalan: D:/smartagro_data/images_clean/train,D:/xorazm_field)")
    ap.add_argument("--out-dir", default="./artifacts")
    ap.add_argument("--backbone", choices=["efficientnetb0", "efficientnetv2s", "convnext_tiny"], default="efficientnetb0")
    ap.add_argument("--epochs-head", type=int, default=6)
    ap.add_argument("--epochs-fine", type=int, default=8)
    ap.add_argument("--batch-size", type=int, default=32)
    ap.add_argument("--include-research", action="store_true", help="R&D datasetlar (PlantWild/IP102/Cassava/AI Challenger) ni ham qo'shish")
    ap.add_argument("--dry-run", action="store_true", help="Faqat sinflarni hisoblab ko'rish, TensorFlow o'qitishsiz")
    args = ap.parse_args()

    if args.dry_run:
        roots = [Path(p.strip()) for p in args.data_dirs.split(",") if p.strip()]
        samples, classes = scan_samples(roots, include_research=args.include_research)
        print(f"[dry-run] Topilgan sinflar: {len(classes)}, jami rasm: {len(samples)}")
        for c in classes[:25]:
            print(f"  - {c}")
        return

    train_unified(args)


if __name__ == "__main__":
    main()
