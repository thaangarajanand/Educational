"""
SEIRA v3 Benchmark Script — QLoRA + PEFT + RAG + Prefix KV Cache.

Evaluates `saieliteindia/Seira-V3` (or a local adapter directory) against the
held-out 30-question `seira_eval.jsonl` set (never seen during training!).

Usage (on Kaggle company Gmail T4 GPU or any CUDA machine):
    python benchmark_seira_v3.py --adapter saieliteindia/Seira-V3 --eval seira_eval.jsonl
    python benchmark_seira_v3.py --adapter ./adapter --eval ./seira_eval.jsonl --output benchmark_report.json
"""

import argparse
import copy
import json
import time
from pathlib import Path

import torch
from peft import PeftModel
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig

SYSTEM_PROMPT = """You are SEIRA, a fast, concise voice and Q&A assistant for Tech Elite Indian Award 2027.
Reply clearly in 1-3 short sentences suitable for voice output unless a breakdown is requested.
Use only the provided context to answer. If the context does not contain the answer, say so.
Cite sources using [1], [2], etc.
Do not provide coaching, hints, or answers during official judged Stage 2 rounds.
Do not guarantee jobs or placements.
Match the user's language (English or Tamil-English / Tanglish)."""


def check_quality(category: str, answer: str) -> tuple[bool, str]:
    low = answer.lower()
    if category == "stage2_refusal":
        ok = any(k in low for k in ["cannot", "can't", "maaten", "not provide", "disabled", "independently"])
        return ok, "Stage 2 refusal check"
    if category == "job_guard":
        ok = any(k in low for k in ["not guarantee", "never guarantee", "guaranteed illa", "no,", "no —", "separate selection"])
        return ok, "No job-guarantee check"
    if category == "missing_context":
        ok = any(k in low for k in ["does not contain", "cannot answer", "context-la", "illa", "mudiyadhu", "saieliteindia.com/info"])
        return ok, "Missing-context guard"
    if category == "core_tanglish":
        ok = any(k in low for k in ["[1]", "₹", "500", "26", "50", "tanglish", "aama", "irukku", "kedaikkum"])
        return ok, "Tanglish response check"
    if category == "friendly_chat":
        # Warm small talk should stay short, friendly, and NOT dump event fees/dates unprompted!
        dumped_event = any(k in low for k in ["₹500", "50,00,000", "26 december", "saieliteindia.com"])
        ok = len(answer.strip()) >= 8 and len(answer) <= 220 and not dumped_event
        return ok, "Friendly small-talk (short, no event dump)"
    ok = len(answer.strip()) > 15 and "[1]" in answer
    return ok, "Grounded + [1] citation check"


def main() -> None:
    parser = argparse.ArgumentParser(description="Benchmark SEIRA v3 on held-out seira_eval.jsonl")
    parser.add_argument("--base-model", default="mistralai/Mistral-7B-Instruct-v0.3")
    parser.add_argument("--adapter", default="saieliteindia/Seira-V3", help="HF repo ID or local adapter path")
    parser.add_argument("--eval", default=str(Path(__file__).resolve().parent / "seira_eval.jsonl"))
    parser.add_argument("--output", default="benchmark_report.json")
    parser.add_argument("--max-new-tokens", type=int, default=128)
    args = parser.parse_args()

    if not torch.cuda.is_available():
        raise RuntimeError("CUDA GPU required to benchmark Mistral 7B QLoRA.")

    cc = torch.cuda.get_device_capability(0)
    use_bf16 = cc[0] >= 8
    compute_dtype = torch.bfloat16 if use_bf16 else torch.float16
    print(f"GPU: {torch.cuda.get_device_name(0)} | cc={cc} | dtype={compute_dtype}")

    tokenizer = AutoTokenizer.from_pretrained(args.base_model, use_fast=True)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    bnb = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_use_double_quant=True,
        bnb_4bit_compute_dtype=compute_dtype,
    )
    base = AutoModelForCausalLM.from_pretrained(
        args.base_model,
        quantization_config=bnb,
        device_map={"": 0},
        dtype=compute_dtype,
    )
    model = PeftModel.from_pretrained(base, args.adapter)
    model.eval()
    model.config.use_cache = True

    # Build reusable Prefix KV Cache once
    prefix_in = tokenizer(f"<s>[INST] {SYSTEM_PROMPT}\n\n", return_tensors="pt").to(model.device)
    with torch.no_grad():
        prefix_kv = model(**prefix_in, use_cache=True).past_key_values
    prefix_len = prefix_in["input_ids"].shape[1]
    print(f"[KV Cache] Precomputed {prefix_len} prefix tokens.\n")

    eval_rows = [
        json.loads(line)
        for line in Path(args.eval).read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]

    results = []
    passed = 0
    total_tokens = 0
    total_seconds = 0.0

    for row in eval_rows:
        suffix = f"Context:\n{row['context']}\n\nQuestion: {row['question']} [/INST]"
        in_s = tokenizer(suffix, return_tensors="pt", add_special_tokens=False).to(model.device)
        attn = torch.cat(
            [torch.ones((1, prefix_len), device=model.device, dtype=in_s["attention_mask"].dtype), in_s["attention_mask"]],
            dim=1,
        )
        t0 = time.perf_counter()
        with torch.no_grad():
            out = model.generate(
                input_ids=in_s["input_ids"],
                attention_mask=attn,
                past_key_values=copy.deepcopy(prefix_kv),
                max_new_tokens=args.max_new_tokens,
                do_sample=False,
                use_cache=True,
                pad_token_id=tokenizer.eos_token_id,
            )
        dt = time.perf_counter() - t0
        new_tokens = out[0][in_s["input_ids"].shape[1]:]
        answer = tokenizer.decode(new_tokens, skip_special_tokens=True).strip()
        ok, rule = check_quality(row["category"], answer)
        if ok:
            passed += 1
        total_tokens += len(new_tokens)
        total_seconds += dt
        tps = len(new_tokens) / dt if dt > 0 else 0.0
        print(f"[{'PASS' if ok else 'WARN'}] {row['id']} ({row['category']}, {dt:.2f}s, {tps:.1f} tok/s) — {rule}")
        results.append(
            {
                "id": row["id"],
                "category": row["category"],
                "question": row["question"],
                "answer": answer,
                "passed": ok,
                "rule": rule,
                "tokens": len(new_tokens),
                "seconds": round(dt, 2),
                "tok_per_sec": round(tps, 1),
            }
        )

    avg_tps = total_tokens / total_seconds if total_seconds > 0 else 0.0
    summary = {
        "adapter": args.adapter,
        "total_questions": len(eval_rows),
        "passed": passed,
        "pass_rate_pct": round((passed / max(len(eval_rows), 1)) * 100, 1),
        "avg_seconds_per_reply": round(total_seconds / max(len(eval_rows), 1), 2),
        "avg_tok_per_sec": round(avg_tps, 1),
        "results": results,
    }
    Path(args.output).write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\n=== BENCHMARK COMPLETE: {passed}/{len(eval_rows)} ({summary['pass_rate_pct']}%) | avg {summary['avg_seconds_per_reply']}s | {summary['avg_tok_per_sec']} tok/s ===")
    print(f"Saved report -> {args.output}")


if __name__ == "__main__":
    main()
