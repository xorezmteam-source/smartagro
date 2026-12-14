#!/usr/bin/env python3
"""
Smart Agro AI — Sealed Real-Field Test Evaluator & Latency Benchmark (Weeks 24 & 42)
- Har sinf bo'yicha precision / recall va confusion matrix hisoblaydi
- Ishonch chegarasi (< 0.70 "Aniq emas") qamrovini o'lchaydi
- 1 ta rasm uchun bashorat tezligi (< 2000 ms) ni tekshiradi
"""
import argparse
import json
import time
from pathlib import Path
from typing import Dict, List


def evaluate(test_dir: str, model_path: str, class_names_path: str, out_json: str, threshold: float = 0.70):
    import numpy as np
    import tensorflow as tf  # type: ignore
    from PIL import Image

    test_root = Path(test_dir)
    class_names: List[str] = json.loads(Path(class_names_path).read_text(encoding="utf-8"))
    model = tf.keras.models.load_model(model_path)

    y_true: List[int] = []
    y_pred: List[int] = []
    confs: List[float] = []
    latencies_ms: List[float] = []

    for cls_idx, cls_name in enumerate(class_names):
        cls_dir = test_root / cls_name
        if not cls_dir.exists():
            continue
        for img_path in cls_dir.glob("*"):
            if img_path.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp"}:
                continue
            t0 = time.perf_counter()
            img = Image.open(img_path).convert("RGB").resize((224, 224))
            arr = np.expand_dims(np.asarray(img, dtype=np.float32), axis=0)
            probs = model.predict(arr, verbose=0)[0]
            latencies_ms.append((time.perf_counter() - t0) * 1000)
            pred_idx = int(np.argmax(probs))
            y_true.append(cls_idx)
            y_pred.append(pred_idx)
            confs.append(float(probs[pred_idx]))

    total = len(y_true)
    if total == 0:
        raise RuntimeError(f"Test rasmlari topilmadi: {test_root}")

    correct_all = sum(1 for yt, yp in zip(y_true, y_pred) if yt == yp)
    confident_indices = [i for i, c in enumerate(confs) if c >= threshold]
    correct_conf = sum(1 for i in confident_indices if y_true[i] == y_pred[i])

    per_class: Dict[str, Dict[str, float]] = {}
    for cls_idx, cls_name in enumerate(class_names):
        tp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == cls_idx and yp == cls_idx)
        fp = sum(1 for yt, yp in zip(y_true, y_pred) if yt != cls_idx and yp == cls_idx)
        fn = sum(1 for yt, yp in zip(y_true, y_pred) if yt == cls_idx and yp != cls_idx)
        if tp + fp + fn == 0:
            continue
        prec = tp / (tp + fp) if (tp + fp) else 0.0
        rec = tp / (tp + fn) if (tp + fn) else 0.0
        per_class[cls_name] = {"precision": round(prec, 4), "recall": round(rec, 4), "support": tp + fn}

    report = {
        "total_images": total,
        "overall_accuracy": round(correct_all / total, 4),
        "confidence_threshold": threshold,
        "uncertain_rate": round((total - len(confident_indices)) / total, 4),
        "confident_accuracy": round(correct_conf / len(confident_indices), 4) if confident_indices else 0.0,
        "avg_latency_ms": round(sum(latencies_ms) / len(latencies_ms), 2),
        "meets_85_target": (correct_all / total) >= 0.85,
        "meets_2s_latency": (sum(latencies_ms) / len(latencies_ms)) < 2000,
        "per_class": per_class,
    }
    Path(out_json).write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: v for k, v in report.items() if k != "per_class"}, indent=2))


if __name__ == "__main__":
    p = argparse.ArgumentParser(description="Evaluate SmartAgro Vision model on sealed test set")
    p.add_argument("--test-dir", required=True)
    p.add_argument("--model", default="./ml_pipeline/artifacts/smartagro_efficientnet.keras")
    p.add_argument("--classes", default="./ml_pipeline/artifacts/class_names.json")
    p.add_argument("--out", default="./ml_pipeline/artifacts/eval_report.json")
    p.add_argument("--threshold", type=float, default=0.70)
    args = p.parse_args()
    evaluate(args.test_dir, args.model, args.classes, args.out, args.threshold)
