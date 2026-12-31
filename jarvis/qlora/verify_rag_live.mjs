// Verifies live Supabase pgvector RAG retrieval using free Gemini embeddings (1536 dims).
// Usage (PowerShell):
//   $env:GEMINI_API_KEY="your_rotated_gemini_key"
//   $env:SUPABASE_URL="https://jkcidtmueiiditjyqssk.supabase.co"
//   $env:SUPABASE_SERVICE_ROLE_KEY="your_rotated_supabase_secret_key"
//   node jarvis/qlora/verify_rag_live.mjs "What is the registration fee?"

const question = process.argv.slice(2).join(' ').trim() || 'What is the registration fee and prize pool?';
const geminiKey = process.env.GEMINI_API_KEY;
const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/rest\/v1\/?$/i, '').replace(/\/$/, '');
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!geminiKey || !supabaseUrl || !serviceKey) {
  console.error('Set GEMINI_API_KEY, SUPABASE_URL, and SUPABASE_SERVICE_ROLE_KEY first.');
  process.exit(1);
}

const model = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001';
const embedRes = await fetch(
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent?key=${encodeURIComponent(geminiKey)}`,
  {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: `models/${model}`,
      content: { parts: [{ text: question }] },
      outputDimensionality: 1536,
    }),
  },
);
if (!embedRes.ok) {
  throw new Error(`Gemini embed failed (${embedRes.status}): ${await embedRes.text()}`);
}
const { embedding } = await embedRes.json();

const headers = { apikey: serviceKey, 'Content-Type': 'application/json' };
if (serviceKey.startsWith('eyJ')) headers.Authorization = `Bearer ${serviceKey}`;

const rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/match_jarvis_rag_chunks`, {
  method: 'POST',
  headers,
  body: JSON.stringify({ query_embedding: embedding.values, match_count: 3 }),
});
if (!rpcRes.ok) {
  throw new Error(`Supabase RPC failed (${rpcRes.status}): ${await rpcRes.text()}`);
}
const chunks = await rpcRes.json();
console.log(`Question: "${question}"\nMatched ${chunks.length} live RAG chunks:\n`);
chunks.forEach((c, idx) => {
  console.log(`[${idx + 1}] similarity=${Number(c.similarity).toFixed(4)} | ${c.section} — ${c.title} (lines ${c.start_line}-${c.end_line})`);
  console.log(`    ${String(c.content).replace(/\s+/g, ' ').slice(0, 160)}...\n`);
});
