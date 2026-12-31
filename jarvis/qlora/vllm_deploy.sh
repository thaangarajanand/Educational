#!/usr/bin/env bash
# Launch Seira-V4 (QLoRA + PEFT) with built-in PagedAttention + Prefix KV Cache on vLLM.
# Requires NVIDIA GPU (T4/L4/A100) and HF_TOKEN with Read access to mistralai/Mistral-7B-Instruct-v0.3
# and your private saieliteindia/Seira-V4 repo.
set -euo pipefail

export HF_TOKEN="${HF_TOKEN:?Set HF_TOKEN first (personal Gmail HF Read token)}"
BASE_MODEL="${BASE_MODEL:-mistralai/Mistral-7B-Instruct-v0.3}"
LORA_REPO="${LORA_REPO:-saieliteindia/Seira-V4}"
SERVED_NAME="${SERVED_NAME:-seira-v4}"
PORT="${PORT:-8000}"

pip install -q -U vllm

python -m vllm.entrypoints.openai.api_server \
  --model "$BASE_MODEL" \
  --enable-lora \
  --lora-modules "${SERVED_NAME}=${LORA_REPO}" \
  --max-lora-rank 16 \
  --enable-prefix-caching \
  --dtype auto \
  --max-model-len 4096 \
  --host 0.0.0.0 \
  --port "$PORT"
