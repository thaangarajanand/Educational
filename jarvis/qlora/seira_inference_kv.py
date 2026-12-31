"""
SEIRA Inference Engine: QLoRA + PEFT + RAG + Prefix KV Cache (Mistral 7B).

Features:
- Loads base `mistralai/Mistral-7B-Instruct-v0.3` in 4-bit NF4 (auto float16 on T4, bfloat16 on Ampere+).
- Attaches the trained PEFT QLoRA adapter (`adapter_config.json`).
- Enables KV caching (`use_cache=True`) and precomputes a reusable prefix KV cache
  for SEIRA's static system prompt + 34-concept summary so repeated voice/chat turns
  avoid recomputing prefix attention tensors.

Usage:
    python seira_inference_kv.py --adapter ./outputs/seira-mistral7b-qlora-adapter --question "Explain concept 09"
"""

import argparse
import copy
import time
from pathlib import Path

import torch
from peft import PeftModel
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig

SYSTEM_PROMPT = """You are SEIRA, a training, Q&A, and project-validation assistant for Tech Elite Indian Award 2027.
You are powered by QLoRA + PEFT (trained on all 34 Superpower-to-AI concepts), RAG, and KV caching.
Use only the provided context to answer factual event questions. Cite sources using [1], [2], etc.
Do not provide coaching, hints, or answers during official judged Stage 2 rounds.
Do not guarantee jobs or placements.
Be clear, concise, and encouraging."""


class SeiraKVCacheEngine:
    def __init__(self, base_model: str, adapter_path: str):
        cc = torch.cuda.get_device_capability(0) if torch.cuda.is_available() else (0, 0)
        use_bf16 = torch.cuda.is_available() and cc[0] >= 8
        compute_dtype = torch.bfloat16 if use_bf16 else torch.float16

        self.tokenizer = AutoTokenizer.from_pretrained(base_model, use_fast=True)
        if self.tokenizer.pad_token is None:
            self.tokenizer.pad_token = self.tokenizer.eos_token

        bnb_config = BitsAndBytesConfig(
            load_in_4bit=True,
            bnb_4bit_quant_type="nf4",
            bnb_4bit_use_double_quant=True,
            bnb_4bit_compute_dtype=compute_dtype,
        )

        base = AutoModelForCausalLM.from_pretrained(
            base_model,
            quantization_config=bnb_config,
            device_map="auto",
            dtype=compute_dtype,
        )
        self.model = PeftModel.from_pretrained(base, adapter_path)
        self.model.eval()
        self.model.config.use_cache = True

        self._prefix_kv_cache = None
        self._prefix_len = 0

    def build_prefix_kv_cache(self, prefix_text: str) -> None:
        """Precompute reusable KV cache for the static system prompt / 34-concept summary."""
        inputs = self.tokenizer(prefix_text, return_tensors="pt").to(self.model.device)
        with torch.no_grad():
            outputs = self.model(
                input_ids=inputs["input_ids"],
                attention_mask=inputs["attention_mask"],
                use_cache=True,
            )
        self._prefix_kv_cache = outputs.past_key_values
        self._prefix_len = inputs["input_ids"].shape[1]
        print(f"[KV Cache] Precomputed prefix cache for {self._prefix_len} tokens.")

    def _clone_kv_cache(self):
        return copy.deepcopy(self._prefix_kv_cache)

    def generate(
        self,
        context: str,
        question: str,
        max_new_tokens: int = 128,
        do_sample: bool = False,
    ) -> str:
        if self._prefix_kv_cache is None:
            prefix = f"<s>[INST] {SYSTEM_PROMPT}\n\n"
            self.build_prefix_kv_cache(prefix)

        user_segment = f"Context:\n{context}\n\nQuestion: {question} [/INST]"
        suffix_inputs = self.tokenizer(
            user_segment, return_tensors="pt", add_special_tokens=False
        ).to(self.model.device)

        full_attention_mask = torch.cat(
            [
                torch.ones((1, self._prefix_len), device=self.model.device, dtype=suffix_inputs["attention_mask"].dtype),
                suffix_inputs["attention_mask"],
            ],
            dim=1,
        )

        gen_kwargs = dict(
            input_ids=suffix_inputs["input_ids"],
            attention_mask=full_attention_mask,
            past_key_values=self._clone_kv_cache(),
            max_new_tokens=max_new_tokens,
            do_sample=do_sample,
            use_cache=True,
            pad_token_id=self.tokenizer.eos_token_id,
        )
        if do_sample:
            gen_kwargs["temperature"] = 0.15

        start = time.perf_counter()
        with torch.no_grad():
            generated = self.model.generate(**gen_kwargs)
        elapsed = time.perf_counter() - start
        new_tokens = generated[0][suffix_inputs["input_ids"].shape[1]:]
        reply = self.tokenizer.decode(new_tokens, skip_special_tokens=True).strip()
        tps = len(new_tokens) / elapsed if elapsed > 0 else 0.0
        print(f"[KV Cache] {len(new_tokens)} tokens in {elapsed:.2f}s ({tps:.1f} tok/s)")
        return reply


def main() -> None:
    parser = argparse.ArgumentParser(description="Run SEIRA QLoRA + PEFT + KV Cache inference.")
    parser.add_argument("--base-model", default="mistralai/Mistral-7B-Instruct-v0.3")
    parser.add_argument("--adapter", required=True, help="Path to PEFT adapter folder with adapter_config.json")
    parser.add_argument("--context", default="[1] Tech Elite Indian Award 2027 (26 Dec 2026 - 27 Jun 2027, ₹500 fee, up to ₹50,00,000 prizes).")
    parser.add_argument("--question", required=True)
    args = parser.parse_args()

    adapter_dir = Path(args.adapter)
    if not (adapter_dir / "adapter_config.json").exists():
        raise FileNotFoundError(f"adapter_config.json not found in {adapter_dir}")

    engine = SeiraKVCacheEngine(args.base_model, str(adapter_dir))
    print(engine.generate(args.context, args.question))


if __name__ == "__main__":
    main()
