# JARVIS — Local Development

## Step 1: Unified knowledge base

The unified ThambiRobot and JARVIS knowledge base is stored at:

`jarvis/data/unified_knowledge_base.txt`

This is a **local development step only**. It has not been pushed or deployed.

## Planned sequence

1. Prepare the unified knowledge base
2. Create RAG chunking and ingestion with source citations
3. Build the training-mode JARVIS voice prototype
4. Add the official Stage 2 session manager with recording and no AI assistance
5. Pilot with a small group and complete security review
6. Deploy JARVIS to `www.saieliteindia.info` as the final step

## Competition rules

- JARVIS is for training and Q&A only.
- During official judged Stage 2 rounds, JARVIS must not provide coaching, hints, or answers.
- Custom voice cloning requires explicit consent and clear AI-generated voice disclosure.

## Step 2: RAG chunking and ingestion preparation

Run:

```bash
node jarvis/scripts/chunk_knowledge_base.mjs
```

Outputs:

- `jarvis/data/jarvis_chunks.jsonl` — ingestion-ready chunks with section, title, and line metadata
- `jarvis/data/jarvis_chunks_manifest.json` — source hash and chunk count

Vector embeddings and index creation require a configured embedding provider and will be handled in the next implementation step.
