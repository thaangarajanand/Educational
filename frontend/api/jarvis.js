const SYSTEM_PROMPT = `You are JARVIS, a training and Q&A assistant for Tech Elite Indian Award 2027.
Use only the provided context to answer. If the context does not contain the answer, say so.
Cite sources using [1], [2], etc.
Do not provide coaching, hints, or answers during official judged Stage 2 rounds.
Do not guarantee jobs or placements.
Be clear, concise, and encouraging.`;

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

async function postJson(url, options) {
  const response = await fetch(url, options);
  const text = await response.text();
  let data;

  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }

  if (!response.ok) {
    const message = data?.error?.message || data?.message || data?.raw || `HTTP ${response.status}`;
    throw new Error(message);
  }

  return data;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const openAiKey = process.env.OPENAI_API_KEY;
  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!openAiKey || !supabaseUrl || !serviceKey) {
    return res.status(500).json({ error: 'JARVIS environment is not configured' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const question = typeof body.question === 'string' ? body.question.trim() : '';

    if (!question) {
      return res.status(400).json({ error: 'Question is required' });
    }

    if (question.length > 2000) {
      return res.status(400).json({ error: 'Question is too long' });
    }

    const embeddingResult = await postJson('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openAiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'text-embedding-3-small',
        input: question,
      }),
    });
    const embedding = embeddingResult.data[0].embedding;

    const chunks = await postJson(`${supabaseUrl}/rest/v1/rpc/match_jarvis_rag_chunks`, {
      method: 'POST',
      headers: supabaseHeaders(serviceKey),
      body: JSON.stringify({
        query_embedding: embedding,
        match_count: 5,
      }),
    });

    const context = chunks
      .map((chunk, index) => `[${index + 1}] ${chunk.section} — ${chunk.title}\n${chunk.content}`)
      .join('\n\n');

    const chatResult = await postJson('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openAiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: `Context:\n${context || 'No relevant context found.'}\n\nQuestion: ${question}`,
          },
        ],
        temperature: 0.2,
      }),
    });

    const answer = chatResult.choices[0].message.content;
    const citations = chunks.map((chunk) => ({
      source: chunk.source,
      section: chunk.section,
      title: chunk.title,
      start_line: chunk.start_line,
      end_line: chunk.end_line,
      similarity: chunk.similarity,
    }));

    return res.status(200).json({ answer, citations });
  } catch (error) {
    console.error('JARVIS API error:', error.message);
    return res.status(500).json({ error: 'JARVIS request failed. Check server logs.' });
  }
}
