#!/usr/bin/env python3
"""
Smart Agro AI — PlantVillage (38 sinf, 54,000+ rasm)
EfficientNetB0 Two-Stage Transfer Learning + TFLite Mobile Export
Google Colab T4 GPU da 20–40 daqiqada 92–95%+ aniqlik beradi.
"""
import argparse
import json
from pathlib import Path

def train_efficientnet(data_dir: str, out_dir: str, epochs_head: int = 8, epochs_fine: int = 6, batch_size: int = 32):
    import tensorflow as tf  # type: ignore

    data_path = Path(data_dir)
    out_path = Path(out_dir)
    out_path.mkdir(parents=True, exist_ok=True)

    img_size = (224, 224)
    train_ds = tf.keras.utils.image_dataset_from_directory(
        data_path,
        validation_split=0.2,
        subset="training",
        seed=42,
        image_size=img_size,
        batch_size=batch_size,
    )
    val_ds = tf.keras.utils.image_dataset_from_directory(
        data_path,
        validation_split=0.2,
        subset="validation",
        seed=42,
        image_size=img_size,
        batch_size=batch_size,
    )

    class_names = list(train_ds.class_names)
    (out_path / "class_names.json").write_text(json.dumps(class_names, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[dataset] {len(class_names)} ta sinf topildi -> class_names.json")

    autotune = tf.data.AUTOTUNE
    train_ds = train_ds.prefetch(buffer_size=autotune)
    val_ds = val_ds.prefetch(buffer_size=autotune)

    augment = tf.keras.Sequential([
        tf.keras.layers.RandomFlip("horizontal_and_vertical"),
        tf.keras.layers.RandomRotation(0.15),
        tf.keras.layers.RandomZoom(0.15),
        tf.keras.layers.RandomContrast(0.1),
    ])

    base = tf.keras.applications.EfficientNetB0(
        input_shape=(224, 224, 3),
        include_top=False,
        weights="imagenet",
    )
    base.trainable = False

    inputs = tf.keras.Input(shape=(224, 224, 3))
    x = augment(inputs)
    x = tf.keras.applications.efficientnet.preprocess_input(x)
    x = base(x, training=False)
    x = tf.keras.layers.GlobalAveragePooling2D()(x)
    x = tf.keras.layers.Dropout(0.3)(x)
    outputs = tf.keras.layers.Dense(len(class_names), activation="softmax")(x)
    model = tf.keras.Model(inputs, outputs)

    # 1-bosqich: Faqat klassifikator boshini o'qitish
    model.compile(
        optimizer=tf.keras.optimizers.Adam(1e-3),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    print("[stage 1] EfficientNetB0 head training...")
    model.fit(train_ds, validation_data=val_ds, epochs=epochs_head)

    # 2-bosqich: Fine-tuning (oxirgi 30 qatlam)
    base.trainable = True
    for layer in base.layers[:-30]:
        layer.trainable = False

    model.compile(
        optimizer=tf.keras.optimizers.Adam(1e-5),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    print("[stage 2] Fine-tuning oxirgi qatlamlar...")
    callbacks = [
        tf.keras.callbacks.ModelCheckpoint(str(out_path / "smartagro_efficientnet.keras"), save_best_only=True, monitor="val_accuracy"),
        tf.keras.callbacks.EarlyStopping(patience=3, restore_best_weights=True),
    ]
    model.fit(train_ds, validation_data=val_ds, epochs=epochs_fine, callbacks=callbacks)

    keras_path = out_path / "smartagro_efficientnet.keras"
    model.save(keras_path)
    print(f"[saved] {keras_path}")

    # 3-bosqich: Telefonda offline ishlash uchun TFLite export
    converter = tf.lite.TFLiteConverter.from_keras_model(model)
    converter.optimizations = [tf.lite.Optimize.DEFAULT]
    tflite_bytes = converter.convert()
    tflite_path = out_path / "smartagro_leaf_model.tflite"
    tflite_path.write_bytes(tflite_bytes)
    print(f"[tflite] Offline mobil model saqlandi -> {tflite_path} ({len(tflite_bytes) / 1e6:.2f} MB)")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description="SmartAgro EfficientNetB0 PlantVillage Trainer")
    p.add_argument("--data-dir", required=True, help="PlantVillage train papkasi")
    p.add_argument("--out-dir", default="./artifacts", help="Chiqish papkasi")
    p.add_argument("--epochs-head", type=int, default=8)
    p.add_argument("--epochs-fine", type=int, default=6)
    p.add_argument("--batch-size", type=int, default=32)
    args = p.parse_args()
    train_efficientnet(args.data_dir, args.out_dir, args.epochs_head, args.epochs_fine, args.batch_size)
