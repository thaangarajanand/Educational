"""
QLoRA fine-tuning script for SEIRA on Mistral-7B-Instruct-v0.3.

Usage (on an NVIDIA GPU machine such as Google Colab T4 / Kaggle / RunPod):
    pip install -r requirements.txt
    python train_qlora_mistral7b.py --merge

Environment variables (all optional):
    BASE_MODEL     default: mistralai/Mistral-7B-Instruct-v0.3
    DATASET_PATH   default: seira_mistral_train.jsonl
    OUTPUT_DIR     default: outputs/seira-mistral7b-qlora-adapter
    MERGED_DIR     default: outputs/seira-mistral7b-merged
    EPOCHS         default: 3
    BATCH_SIZE     default: 2
    GRAD_ACCUM     default: 4
    LEARNING_RATE  default: 2e-4
    MAX_SEQ_LEN    default: 1024
    LORA_R         default: 16
    LORA_ALPHA     default: 32
    LORA_DROPOUT   default: 0.05
"""

import argparse
import os
from pathlib import Path

import torch
from datasets import load_dataset
from peft import LoraConfig, PeftModel, prepare_model_for_kbit_training
from transformers import (
    AutoModelForCausalLM,
    AutoTokenizer,
    BitsAndBytesConfig,
    TrainingArguments,
)
from trl import SFTTrainer


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Fine-tune Mistral 7B with QLoRA for SEIRA.")
    parser.add_argument(
        "--merge",
        action="store_true",
        help="Merge the trained LoRA adapter into the base model and save full weights.",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    script_dir = Path(__file__).resolve().parent

    base_model = os.getenv("BASE_MODEL", "mistralai/Mistral-7B-Instruct-v0.3")
    dataset_path = os.getenv("DATASET_PATH", str(script_dir / "seira_mistral_train.jsonl"))
    output_dir = os.getenv("OUTPUT_DIR", str(script_dir / "outputs" / "seira-mistral7b-qlora-adapter"))
    merged_dir = os.getenv("MERGED_DIR", str(script_dir / "outputs" / "seira-mistral7b-merged"))

    epochs = int(os.getenv("EPOCHS", "3"))
    batch_size = int(os.getenv("BATCH_SIZE", "2"))
    grad_accum = int(os.getenv("GRAD_ACCUM", "4"))
    learning_rate = float(os.getenv("LEARNING_RATE", "2e-4"))
    max_seq_len = int(os.getenv("MAX_SEQ_LEN", "1024"))
    lora_r = int(os.getenv("LORA_R", "16"))
    lora_alpha = int(os.getenv("LORA_ALPHA", "32"))
    lora_dropout = float(os.getenv("LORA_DROPOUT", "0.05"))

    if not torch.cuda.is_available():
        raise RuntimeError("CUDA GPU is required for QLoRA training (e.g., Colab T4 / RunPod).")

    use_bf16 = torch.cuda.get_device_capability(0)[0] >= 8
    compute_dtype = torch.bfloat16 if use_bf16 else torch.float16
    print(f"Using compute dtype: {compute_dtype} (bf16={use_bf16}, cc={torch.cuda.get_device_capability(0)})")

    tokenizer = AutoTokenizer.from_pretrained(base_model, use_fast=True)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token
    tokenizer.padding_side = "right"

    bnb_config = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_use_double_quant=True,
        bnb_4bit_compute_dtype=compute_dtype,
    )

    model = AutoModelForCausalLM.from_pretrained(
        base_model,
        quantization_config=bnb_config,
        device_map="auto",
        dtype=compute_dtype,
    )
    model.config.use_cache = False
    model = prepare_model_for_kbit_training(model)

    peft_config = LoraConfig(
        r=lora_r,
        lora_alpha=lora_alpha,
        lora_dropout=lora_dropout,
        bias="none",
        task_type="CAUSAL_LM",
        target_modules=[
            "q_proj",
            "k_proj",
            "v_proj",
            "o_proj",
            "gate_proj",
            "up_proj",
            "down_proj",
        ],
    )

    raw_dataset = load_dataset("json", data_files=dataset_path, split="train")
    split = raw_dataset.train_test_split(test_size=0.1, seed=42)

    def format_example(example: dict) -> dict:
        text = tokenizer.apply_chat_template(
            example["messages"],
            tokenize=False,
            add_generation_prompt=False,
        )
        return {"text": text}

    train_dataset = split["train"].map(format_example, remove_columns=split["train"].column_names)
    eval_dataset = split["test"].map(format_example, remove_columns=split["test"].column_names)

    training_args = TrainingArguments(
        output_dir=output_dir,
        num_train_epochs=epochs,
        per_device_train_batch_size=batch_size,
        per_device_eval_batch_size=batch_size,
        gradient_accumulation_steps=grad_accum,
        learning_rate=learning_rate,
        lr_scheduler_type="cosine",
        warmup_steps=3,
        optim="paged_adamw_8bit",
        logging_steps=5,
        eval_strategy="epoch",
        save_strategy="epoch",
        fp16=not use_bf16,
        bf16=use_bf16,
        max_grad_norm=0.3,
        report_to="none",
    )

    trainer = SFTTrainer(
        model=model,
        tokenizer=tokenizer,
        train_dataset=train_dataset,
        eval_dataset=eval_dataset,
        dataset_text_field="text",
        max_seq_length=max_seq_len,
        peft_config=peft_config,
        args=training_args,
    )

    print(f"Training SEIRA QLoRA adapter on {len(train_dataset)} examples (eval: {len(eval_dataset)})...")
    trainer.train()

    trainer.model.save_pretrained(output_dir)
    tokenizer.save_pretrained(output_dir)
    print(f"Saved LoRA adapter to: {output_dir}")

    if args.merge:
        print("Merging LoRA adapter into base FP16/BF16 model...")
        del trainer, model
        torch.cuda.empty_cache()

        fp_base = AutoModelForCausalLM.from_pretrained(
            base_model,
            dtype=compute_dtype,
            device_map="auto",
        )
        merged_model = PeftModel.from_pretrained(fp_base, output_dir)
        merged_model = merged_model.merge_and_unload()
        merged_model.save_pretrained(merged_dir, safe_serialization=True)
        tokenizer.save_pretrained(merged_dir)
        print(f"Saved merged model to: {merged_dir}")


if __name__ == "__main__":
    main()
