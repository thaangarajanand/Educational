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

## Step 2: OpenAI embeddings and Supabase ingestion

1. Run `jarvis/sql/001_create_jarvis_rag.sql` in the Supabase SQL Editor.
2. Set these environment variables in your terminal without sharing them:
   - `OPENAI_API_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
3. Run `node jarvis/scripts/ingest_rag.mjs`.

For local validation without API calls, run:

```bash
node jarvis/scripts/ingest_rag.mjs --dry-run
```

The SQL uses `vector(1536)`, matching the default `text-embedding-3-small` model.

## Step 3: Training-mode voice prototype

Open `jarvis/prototype/index.html` in a browser.

- Select an installed voice from the dropdown
- Ask a sample question or choose a sample button
- Use **Stop speaking** to cancel voice output

This prototype uses browser speech synthesis and sample answers only. It is not connected to the RAG vector index or an LLM yet; those integrations come next.

## Step 4: Official Stage 2 session manager

Open `jarvis/stage2/index.html` in a browser.

- Default duration: **240 minutes** for official Stage 2
- Start, pause, and reset the session timer
- Start and stop video recording; the recording is saved locally for download
- JARVIS coaching is disabled during judged rounds

This is a local prototype. Recording storage, upload, and organizer integration come later.

## Pilot and security

- Small-group pilot plan: `jarvis/PILOT.md`
- Local security review: `jarvis/SECURITY_REVIEW.md`

## Final website integration

- Run `jarvis/sql/002_match_jarvis_rag.sql` in Supabase SQL Editor.
- JARVIS training page: `/jarvis/`
- Stage 2 manager: `/jarvis/stage2/`
- Vercel serverless API: `/api/jarvis` (`frontend/api/jarvis.js`)
- Configure `OPENAI_API_KEY`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` in Vercel project environment variables.
