import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const jarvisDir = path.resolve(scriptDir, '..');
const inputPath = path.join(jarvisDir, 'data', 'jarvis_chunks.jsonl');
const dryRun = process.argv.includes('--dry-run');

const chunks = fs
  .readFileSync(inputPath, 'utf8')
  .split('\n')
  .filter((line) => line.trim())
  .map((line) => JSON.parse(line));

if (dryRun) {
  console.log(`Dry run successful: ${chunks.length} chunks are ready for ingestion.`);
  process.exit(0);
}

const requiredEnvironment = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'];
const missingEnvironment = requiredEnvironment.filter((name) => !process.env[name]);
const geminiKey = process.env.GEMINI_API_KEY;
const openAiKey = process.env.OPENAI_API_KEY;

if (!geminiKey && !openAiKey) {
  missingEnvironment.push('GEMINI_API_KEY (or OPENAI_API_KEY)');
}

if (missingEnvironment.length > 0) {
  console.error(`Missing environment variables: ${missingEnvironment.join(', ')}`);
  process.exit(1);
}

const supabaseUrl = process.env.SUPABASE_URL.replace(/\/rest\/v1\/?$/i, '').replace(/\/$/, '');
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const embeddingModel = process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small';
const geminiEmbeddingModel = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001';
const batchSize = Number(process.env.JARVIS_INGEST_BATCH_SIZE || 10);

console.log(
  `Using embedding provider: ${geminiKey ? `Gemini (${geminiEmbeddingModel}, 1536 dims)` : `OpenAI (${embeddingModel}, 1536 dims)`}`,
);

async function createEmbedding(text) {
  if (geminiKey) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${geminiEmbeddingModel}:embedContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: `models/${geminiEmbeddingModel}`,
          content: { parts: [{ text }] },
          outputDimensionality: 1536,
        }),
      },
    );

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Gemini embeddings failed (${response.status}): ${body}`);
    }

    const result = await response.json();
    return result.embedding.values;
  }

  const response = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${openAiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: embeddingModel,
      input: text,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`OpenAI embeddings failed (${response.status}): ${body}`);
  }

  const result = await response.json();
  return result.data[0].embedding;
}

function supabaseHeaders(serviceKey) {
  const headers = {
    apikey: serviceKey,
    'Content-Type': 'application/json',
  };

  if (serviceKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }

  return headers;
}

async function upsertChunks(rows) {
  const response = await fetch(
    `${supabaseUrl}/rest/v1/jarvis_rag_chunks?on_conflict=id`,
    {
      method: 'POST',
      headers: {
        ...supabaseHeaders(supabaseServiceKey),
        Prefer: 'resolution=merge-duplicates, return=minimal',
      },
      body: JSON.stringify(rows),
    },
  );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Supabase ingestion failed (${response.status}): ${body}`);
  }
}

let batch = [];
let ingested = 0;

for (const chunk of chunks) {
  const embedding = await createEmbedding(chunk.text);
  batch.push({
    id: chunk.id,
    source: chunk.source,
    section: chunk.section,
    title: chunk.title,
    start_line: chunk.start_line,
    end_line: chunk.end_line,
    content: chunk.text,
    embedding,
  });

  if (batch.length >= batchSize) {
    await upsertChunks(batch);
    ingested += batch.length;
    console.log(`Ingested ${ingested}/${chunks.length} chunks`);
    batch = [];
  }
}

if (batch.length > 0) {
  await upsertChunks(batch);
  ingested += batch.length;
}

console.log(`JARVIS RAG ingestion complete: ${ingested} chunks`);
