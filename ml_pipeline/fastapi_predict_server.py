#!/usr/bin/env python3
"""
Smart Agro AI — FastAPI Vision Inference Server (EfficientNetB0 / TFLite)
Railway.app, Hugging Face Spaces yoki VPS da mustaqil ishlaydi.
POST /predict -> 38 ta PlantVillage sinfi + O'zbek tilidagi davo tavsiyasi
"""
import io
import json
import time
from pathlib import Path
from typing import Any, Dict, List

import numpy as np
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image

BASE_DIR = Path(__file__).resolve().parent.parent
DISEASE_PATH = BASE_DIR / "data" / "plantvillage_uz_diseases.json"
ARTIFACTS_DIR = BASE_DIR / "ml_pipeline" / "artifacts"
CLASS_NAMES_PATH = ARTIFACTS_DIR / "class_names.json"
KERAS_MODEL_PATH = ARTIFACTS_DIR / "smartagro_efficientnet.keras"
TFLITE_MODEL_PATH = ARTIFACTS_DIR / "smartagro_leaf_model.tflite"

CONFIDENCE_THRESHOLD = 0.70
MAX_UPLOAD_BYTES = 8 * 1024 * 1024
ALLOWED_MIME_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}

app = FastAPI(title="Smart Agro AI Vision Engine", version="2026.3")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

DISEASE_INFO: Dict[str, Any] = json.loads(DISEASE_PATH.read_text(encoding="utf-8")) if DISEASE_PATH.exists() else {}
CLASS_NAMES: List[str] = (
    json.loads(CLASS_NAMES_PATH.read_text(encoding="utf-8"))
    if CLASS_NAMES_PATH.exists()
    else list(DISEASE_INFO.keys())
)

_keras_model = None
_tflite_interpreter = None


def _load_model():
    global _keras_model, _tflite_interpreter
    if _keras_model is not None or _tflite_interpreter is not None:
        return
    if KERAS_MODEL_PATH.exists():
        import tensorflow as tf  # type: ignore

        _keras_model = tf.keras.models.load_model(KERAS_MODEL_PATH)
    elif TFLITE_MODEL_PATH.exists():
        try:
            import tflite_runtime.interpreter as tflite  # type: ignore

            _tflite_interpreter = tflite.Interpreter(model_path=str(TFLITE_MODEL_PATH))
        except ImportError:
            import tensorflow as tf  # type: ignore

            _tflite_interpreter = tf.lite.Interpreter(model_path=str(TFLITE_MODEL_PATH))
        _tflite_interpreter.allocate_tensors()


def _predict_probs(arr: np.ndarray) -> np.ndarray:
    _load_model()
    if _keras_model is not None:
        return _keras_model.predict(arr, verbose=0)[0]
    if _tflite_interpreter is not None:
        inp = _tflite_interpreter.get_input_details()[0]
        out = _tflite_interpreter.get_output_details()[0]
        _tflite_interpreter.set_tensor(inp["index"], arr.astype(np.float32))
        _tflite_interpreter.invoke()
        return _tflite_interpreter.get_tensor(out["index"])[0]
    raise RuntimeError("EfficientNetB0/TFLite model fayli hali ml_pipeline/artifacts ichida yo'q.")


@app.get("/health")
def health():
    return {
        "status": "ok",
        "classes": len(CLASS_NAMES),
        "confidence_threshold": CONFIDENCE_THRESHOLD,
        "keras_loaded": KERAS_MODEL_PATH.exists(),
        "tflite_loaded": TFLITE_MODEL_PATH.exists(),
    }


@app.get("/classes")
def list_classes():
    return {
        "count": len(CLASS_NAMES),
        "classes": [
            {
                "id": cls_id,
                "crop_uz": DISEASE_INFO.get(cls_id, {}).get("crop_uz", cls_id.split("___")[0]),
                "name_uz": DISEASE_INFO.get(cls_id, {}).get("name_uz", cls_id),
                "is_healthy": bool(DISEASE_INFO.get(cls_id, {}).get("is_healthy", False)),
            }
            for cls_id in CLASS_NAMES
        ],
    }


@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    if file.content_type and file.content_type.lower() not in ALLOWED_MIME_TYPES:
        raise HTTPException(status_code=415, detail="Faqat JPG, PNG yoki WebP barg rasmi yuboring.")

    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Bo'sh fayl yuborildi.")
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Rasm hajmi 8 MB dan oshmasligi kerak.")

    started = time.perf_counter()
    try:
        img = Image.open(io.BytesIO(raw)).convert("RGB").resize((224, 224))
        arr = np.expand_dims(np.asarray(img, dtype=np.float32), axis=0)
        probs = _predict_probs(arr)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Rasmni o'qishda xatolik: {exc}")

    inference_ms = round((time.perf_counter() - started) * 1000, 1)
    idx = int(np.argmax(probs))
    confidence = float(probs[idx])
    cls_key = CLASS_NAMES[idx] if idx < len(CLASS_NAMES) else "Tomato___Late_blight"
    info = DISEASE_INFO.get(cls_key, {})
    is_uncertain = confidence < CONFIDENCE_THRESHOLD

    if is_uncertain:
        return {
            "class_id": cls_key,
            "is_uncertain": True,
            "confidence": round(confidence, 4),
            "threshold": CONFIDENCE_THRESHOLD,
            "plant_type": info.get("crop_uz", cls_key.split("___")[0]),
            "disease_name": "Aniq emas — qayta suratga oling",
            "message_uz": f"Ishonch darajasi {round(confidence * 100)}% (<70%). Iltimos, bargni yorug' joyda, yaqinroqdan va tiniq fokus bilan qayta suratga oling.",
            "suspected_name_uz": info.get("name_uz", cls_key),
            "treatment": [],
            "prevention": info.get("prevention_uz", ""),
            "inference_ms": inference_ms,
            "engine": "EfficientNetB0-PlantVillage-38",
        }

    return {
        "class_id": cls_key,
        "is_uncertain": False,
        "plant_type": info.get("crop_uz", cls_key.split("___")[0]),
        "disease_name": info.get("name_uz", cls_key),
        "disease_sci": info.get("name_sci", ""),
        "is_healthy": bool(info.get("is_healthy", False)),
        "severity": info.get("severity", "moderate"),
        "confidence": round(confidence, 4),
        "treatment": info.get("treatment_uz", []),
        "prevention": info.get("prevention_uz", ""),
        "inference_ms": inference_ms,
        "engine": "EfficientNetB0-PlantVillage-38",
    }
