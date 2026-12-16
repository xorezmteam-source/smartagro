#!/usr/bin/env bash
# ============================================================
# Fermerchi AI — 1-Buyruqli GPU / 128-Yadro Server Ishga Tushirgich
# Ishlatish:
#   bash scripts/deploy_gpu_server.sh --128core   # Katta 128 yadro / 200GB server (32B + AI Council + Vision)
#   bash scripts/deploy_gpu_server.sh --rtx4050   # MSI Thin B15 RTX 4050 (8B/7B + EfficientNetV2S)
# ============================================================
set -euo pipefail

MODE="${1:---rtx4050}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "[1/5] Ollama o'rnatilmoqda / tekshirilmoqda..."
if ! command -v ollama >/dev/null 2>&1; then
  curl -fsSL https://ollama.com/install.sh | sh
fi

export OLLAMA_HOST="0.0.0.0:11434"
export OLLAMA_ORIGINS="*"
export OLLAMA_MAX_LOADED_MODELS=2
nohup ollama serve >/tmp/ollama_fermerchi.log 2>&1 &
sleep 4

echo "[2/5] Modellar yuklanmoqda ($MODE)..."
ollama pull nomic-embed-text
ollama pull qwen2.5vl:7b

if [ "$MODE" = "--128core" ]; then
  ollama pull qwen3:32b
  ollama pull deepseek-r1:14b
  BASE_MODEL="qwen3:32b"
else
  ollama pull qwen3:8b
  ollama pull qwen3:4b-instruct
  BASE_MODEL="qwen3:8b"
fi

echo "[3/5] O'zimizning double-trained smartagro-ai yaratilmoqda..."
python3 -m pip install -q requests numpy tensorflow pillow fastapi uvicorn python-multipart
python3 scripts/train_local_ai.py --skip-eval || true
sed "s|^FROM .*|FROM $BASE_MODEL|" ai_model/Modelfile.generated > ai_model/Modelfile.server
ollama create smartagro-ai -f ai_model/Modelfile.server

echo "[4/5] Tasvir modeli o'qitilishi (agar images_clean tayyor bo'lsa)..."
DATA_DIR="${SMARTAGRO_DATA_DIR:-$HOME/smartagro_data}"
if [ -d "$DATA_DIR/images_clean/train" ]; then
  python3 ml_pipeline/train_unified_vision.py \
    --data-dirs "$DATA_DIR/images_clean/train" \
    --out-dir ml_pipeline/artifacts \
    --backbone efficientnetv2s \
    --epochs-head 6 --epochs-fine 8
else
  echo "[skip] $DATA_DIR/images_clean/train topilmadi. Keyin D diskdan nusxalab train_unified_vision.py ni yurgizing."
fi

echo "[5/5] FastAPI Vision Server + Cloudflare Tunnel ishga tushirilmoqda..."
nohup uvicorn ml_pipeline.fastapi_predict_server:app --host 0.0.0.0 --port 8000 >/tmp/fastapi_vision.log 2>&1 &
sleep 3

if ! command -v cloudflared >/dev/null 2>&1; then
  wget -q https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -O /usr/local/bin/cloudflared
  chmod +x /usr/local/bin/cloudflared
fi

nohup cloudflared tunnel --url http://127.0.0.1:11434 >/tmp/cf_ollama.log 2>&1 &
nohup cloudflared tunnel --url http://127.0.0.1:8000 >/tmp/cf_vision.log 2>&1 &
sleep 6

OLLAMA_PUBLIC=$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' /tmp/cf_ollama.log | head -n 1 || echo "check /tmp/cf_ollama.log")
VISION_PUBLIC=$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' /tmp/cf_vision.log | head -n 1 || echo "check /tmp/cf_vision.log")

echo "======================================================="
echo "Vercel -> Environment Variables ga qo'ying:"
echo "  OLLAMA_CLUSTER_URLS=$OLLAMA_PUBLIC"
echo "  ENABLE_AI_COUNCIL=true"
echo "  FASTAPI_VISION_URL=$VISION_PUBLIC"
echo "======================================================="
