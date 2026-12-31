"""
Monthly Student Idea Validator & Ranker for SEIRA (SUPER ADMIN ONLY).

Validates new student ideas against all 34 Superpower-to-AI concepts from
`unified_knowledge_base.txt`, scores each idea (0-100 across 5 criteria),
assigns a Rank & Tier (`Top Class`, `Strong Contender`, `Promising`, `Needs Refinement`),
and exports:
  1. Private ranked JSON report for the Super Admin Portal.
  2. Optional approved Top Class QLoRA chat-JSONL examples for next month's incremental
     PEFT training run.

Usage:
    python monthly_idea_validator.py --input ideas.json --month 2026-12 --output rankings_2026-12.json --export-qlora approved_2026-12.jsonl
"""

import argparse
import json
import re
from pathlib import Path

SYSTEM_PROMPT = """You are SEIRA, a training, Q&A, and project-validation assistant for Tech Elite Indian Award 2027.
Use only the provided context to answer. If the context does not contain the answer, say so.
Cite sources using [1], [2], etc.
Do not provide coaching, hints, or answers during official judged Stage 2 rounds.
Do not guarantee jobs or placements.
Be clear, concise, and encouraging."""


def load_34_concepts(kb_path: Path) -> list[dict]:
    raw = kb_path.read_text(encoding="utf-8").replace("\r\n", "\n")
    match = re.search(r"\[SECTION 3:[\s\S]*?(?=\n-{10,}\n\n\[SECTION 4:)", raw)
    if not match:
        return []
    blocks = re.split(r"\n(?=\d{2}\.\s+)", match.group(0))[1:]
    concepts = []
    for block in blocks:
        lines = block.strip().splitlines()
        head = re.match(r"^(\d{2})\.\s+(.+)$", lines[0] if lines else "")
        if not head:
            continue
        keywords = set(re.findall(r"[a-z0-9]{3,}", block.lower()))
        concepts.append(
            {
                "number": head.group(1),
                "name": head.group(2).strip(),
                "keywords": keywords,
            }
        )
    return concepts


def score_idea(idea: dict, concepts: list[dict]) -> dict:
    text = f"{idea.get('title', '')} {idea.get('description', '')} {idea.get('tech_stack', '')}".lower()
    tokens = set(re.findall(r"[a-z0-9]{3,}", text))

    best_concept = None
    best_overlap = 0
    for c in concepts:
        overlap = len(tokens & c["keywords"])
        if overlap > best_overlap:
            best_overlap = overlap
            best_concept = c

    # 5-criterion rubric (100 total)
    concept_score = min(25, 10 + best_overlap * 3) if best_concept else 8

    innovation_terms = {"novel", "autonomous", "adaptive", "edge", "realtime", "real-time", "offline", "predictive", "hybrid", "swarm", "multilingual", "quantum", "privacy", "zero-travel", "self-healing"}
    innovation_hits = len(tokens & innovation_terms)
    innovation_score = min(25, 12 + innovation_hits * 3 + (4 if len(idea.get("description", "")) >= 140 else 0))

    stack_terms = {"esp32", "arduino", "raspberry", "python", "opencv", "yolo", "tflite", "onnx", "mistral", "rag", "lora", "qlora", "mqtt", "sensor", "webrtc", "fft", "pid", "mediapipe", "supabase", "fastapi", "torch", "pytorch"}
    stack_hits = len(tokens & stack_terms)
    feasibility_score = min(20, 8 + stack_hits * 3 + (3 if idea.get("tech_stack") else 0))

    impact_terms = {"factory", "safety", "farmer", "farmers", "rural", "clinic", "energy", "water", "traffic", "ambulance", "blind", "disabled", "pollution", "downtime", "waste", "battery", "fire", "student", "campus", "flood", "monsoon", "chennai", "india", "tamil"}
    impact_hits = len(tokens & impact_terms)
    impact_score = min(20, 9 + impact_hits * 3)

    safety_terms = {"safety", "privacy", "human", "responsible", "kill-switch", "e-stop", "alert", "encrypted", "consent", "anonymization", "blur", "offline", "cutoff", "verified", "audit"}
    safety_hits = len(tokens & safety_terms)
    safety_score = min(10, 4 + safety_hits * 2)

    total = concept_score + innovation_score + feasibility_score + impact_score + safety_score
    if total >= 80:
        tier = "Top Class"
    elif total >= 65:
        tier = "Strong Contender"
    elif total >= 50:
        tier = "Promising"
    else:
        tier = "Needs Refinement"

    concept_label = f"{best_concept['number']}. {best_concept['name']}" if best_concept else "Unmapped"
    feedback = (
        f"Matched to AI Concept {concept_label}. "
        f"Scores — Concept: {concept_score}/25, Innovation: {innovation_score}/25, "
        f"Feasibility: {feasibility_score}/20, Impact: {impact_score}/20, Safety: {safety_score}/10."
    )

    return {
        "idea_id": idea.get("id", ""),
        "student_name": idea.get("student_name", "Unknown"),
        "team_name": idea.get("team_name", ""),
        "title": idea.get("title", ""),
        "description": idea.get("description", ""),
        "tech_stack": idea.get("tech_stack", ""),
        "matched_concept": concept_label,
        "total_score": total,
        "tier": tier,
        "concept_score": concept_score,
        "innovation_score": innovation_score,
        "feasibility_score": feasibility_score,
        "impact_score": impact_score,
        "safety_score": safety_score,
        "feedback": feedback,
        "approved_for_training": tier == "Top Class",
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Monthly SEIRA student idea validator & ranker.")
    parser.add_argument("--input", required=True, help="JSON file containing list of student ideas")
    parser.add_argument("--month", required=True, help="Month key, e.g. 2026-12")
    parser.add_argument("--kb", default=str(Path(__file__).resolve().parent.parent / "data" / "unified_knowledge_base.txt"))
    parser.add_argument("--output", required=True, help="Output JSON path for Super Admin rankings")
    parser.add_argument("--export-qlora", help="Optional JSONL path for approved Top Class QLoRA examples")
    args = parser.parse_args()

    concepts = load_34_concepts(Path(args.kb))
    ideas = json.loads(Path(args.input).read_text(encoding="utf-8"))

    ranked = [score_idea(item, concepts) for item in ideas]
    ranked.sort(key=lambda r: r["total_score"], reverse=True)
    for idx, entry in enumerate(ranked, start=1):
        entry["rank"] = idx
        entry["month_key"] = args.month

    report = {
        "month_key": args.month,
        "visibility": "SUPER_ADMIN_ONLY",
        "concepts_loaded": len(concepts),
        "total_ideas": len(ranked),
        "top_class_count": sum(1 for r in ranked if r["tier"] == "Top Class"),
        "rankings": ranked,
    }

    Path(args.output).write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Validated {len(ranked)} ideas for {args.month} -> {args.output} (Top Class: {report['top_class_count']})")

    if args.export_qlora:
        top_examples = []
        for entry in ranked:
            if not entry["approved_for_training"]:
                continue
            context = f"[1] Super Admin Approved Top-Class Student Idea ({args.month})\nTitle: {entry['title']}\nConcept: {entry['matched_concept']}\nDescription: {entry['description']}\nStack: {entry['tech_stack']}"
            top_examples.append(
                {
                    "messages": [
                        {"role": "system", "content": SYSTEM_PROMPT},
                        {"role": "user", "content": f"Context:\n{context}\n\nQuestion: Validate and score this student project idea."},
                        {"role": "assistant", "content": f"Tier: **{entry['tier']}** ({entry['total_score']}/100) [1]. {entry['feedback']}"},
                    ]
                }
            )
        Path(args.export_qlora).write_text(
            "\n".join(json.dumps(ex, ensure_ascii=False) for ex in top_examples) + ("\n" if top_examples else ""),
            encoding="utf-8",
        )
        print(f"Exported {len(top_examples)} Top Class QLoRA examples -> {args.export_qlora}")


if __name__ == "__main__":
    main()
