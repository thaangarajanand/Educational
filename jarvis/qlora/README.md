# SEIRA Architecture — QLoRA + PEFT + RAG + KV Cache + Monthly Super Admin Ranking

This folder implements SEIRA's full **Mistral 7B (`mistralai/Mistral-7B-Instruct-v0.3`)** architecture:

```text
Student Voice / Text
   │
   ▼
RAG (Supabase pgvector `match_jarvis_rag_chunks`)
   │  retrieved rules, dates, prizes + approved top concepts
   ▼
Prefix KV Cache (`seira_inference_kv.py` — `use_cache=True` / `past_key_values`)
   │  reuses cached attention tensors for the system prompt & 34-concept index
   ▼
QLoRA + PEFT Mistral 7B (`train_qlora_mistral7b.py`)
   │  trained on ALL 34 Superpower-to-AI concepts + Stage 2 rules + rubric scoring
   ▼
Voice Assistant Reply (auto-spoken in `SeiraChatWidget.tsx`)

Monthly Super Admin Loop (STRICTLY SUPER ADMIN ONLY):
New Student Ideas ──► `monthly_idea_validator.py` (or SEIRA Admin Portal)
   ──► Score /100 (5-criterion rubric) + Tier (`Top Class`, etc.)
   ──► Saved ONLY in Super Admin Portal (RLS-locked Supabase + Super Admin API)
   ──► Super Admin approves Top Class ideas
   ──► Export JSONL ──► Next monthly QLoRA + PEFT incremental fine-tune
```

> **Safety & model-quality note:** SEIRA does **not** blindly auto-retrain on unverified student submissions (which risks poisoning, spam, or Stage 2 fairness violations). Super Admin reviews and approves `Top Class` ideas inside the **SEIRA Admin** tab before exporting them for the monthly QLoRA + PEFT training cycle.

## Key Files
- `prepare_dataset.mjs` — Generates `seira_mistral_train.jsonl` (all 34 AI concepts + Tanglish + Stage 2 refusals + rubric ranking examples).
- `train_qlora_mistral7b.py` — 4-bit NF4 QLoRA + PEFT trainer (auto `float16` on Tesla T4 / `bfloat16` on Ampere+).
- `seira_inference_kv.py` — Inference engine with **PEFT adapter + Prefix KV Cache** (`use_cache=True`).
- `monthly_idea_validator.py` — Batch CLI monthly idea validator, ranker & Top Class QLoRA exporter.
- `Modelfile` — Ollama config for serving merged GGUF locally.
- `../sql/003_seira_super_admin_rankings.sql` — Supabase tables locked strictly to `service_role` (zero public policies).

## Quick Commands
```bash
# 1. Regenerate training dataset (all 34 concepts + validation rubric)
node jarvis/qlora/prepare_dataset.mjs

# 2. Train QLoRA + PEFT adapter on GPU (Colab T4 / RunPod)
pip install -r jarvis/qlora/requirements.txt
python jarvis/qlora/train_qlora_mistral7b.py --merge

# 3. Test fast inference with Prefix KV Cache
python jarvis/qlora/seira_inference_kv.py \
  --adapter ./outputs/seira-mistral7b-qlora-adapter \
  --question "Explain concept 09 for Stage 2"

# 4. Run monthly idea validation batch (CLI)
python jarvis/qlora/monthly_idea_validator.py \
  --input ideas.json \
  --month 2026-12 \
  --output rankings_2026-12.json \
  --export-qlora approved_2026-12.jsonl
```
