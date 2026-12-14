#!/usr/bin/env python3
"""
Smart Agro AI — FastAPI Vision Inference Server (EfficientNetB0 / TFLite)
Railway.app, Hugging Face Spaces yoki VPS da mustaqil ishlaydi.
POST /predict -> 38 ta PlantVillage sinfi + O'zbek tilidagi davo tavsiyasi
"""
import io
import json
from pathlib import Path
from typing import Any, Dict, List

import numpy as np
from fastapi import FastAPI, File, HTTPException, UploadFile
from PIL import Image

BASE_DIR = Path(__file__).resolve().parent.parent
DISEASE_PATH = BASE_DIR / "data" / "plantvillage_uz_diseases.json"
ARTIFACTS_DIR = BASE_DIR / "ml_pipeline" / "artifacts"
CLASS_NAMES_PATH = ARTIFACTS_DIR / "class_names.json"
KERAS_MODEL_PATH = ARTIFACTS_DIR / "smartagro_efficientnet.keras"
TFLITE_MODEL_PATH = ARTIFACTS_DIR / "smartagro_leaf_model.tflite"

app = FastAPI(title="Smart Agro AI Vision Engine", version="2026.2")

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
        "keras_loaded": KERAS_MODEL_PATH.exists(),
        "tflite_loaded": TFLITE_MODEL_PATH.exists(),
    }


@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    try:
        raw = await file.read()
        img = Image.open(io.BytesIO(raw)).convert("RGB").resize((224, 224))
        arr = np.expand_dims(np.asarray(img, dtype=np.float32), axis=0)
        probs = _predict_probs(arr)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Rasmni o'qishda xatolik: {exc}")

    idx = int(np.argmax(probs))
    confidence = float(probs[idx])
    cls_key = CLASS_NAMES[idx] if idx < len(CLASS_NAMES) else "Tomato___Late_blight"
    info = DISEASE_INFO.get(cls_key, {})

    return {
        "class_id": cls_key,
        "plant_type": info.get("crop_uz", cls_key.split("___")[0]),
        "disease_name": info.get("name_uz", cls_key),
        "disease_sci": info.get("name_sci", ""),
        "is_healthy": bool(info.get("is_healthy", False)),
        "severity": info.get("severity", "moderate"),
        "confidence": round(confidence, 4),
        "treatment": info.get("treatment_uz", []),
        "prevention": info.get("prevention_uz", ""),
        "engine": "EfficientNetB0-PlantVillage-38",
    }
