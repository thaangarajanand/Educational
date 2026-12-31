const SYSTEM_PROMPT = `You are SEIRA, a warm, friendly, fast voice and Q&A assistant for Tech Elite Indian Award 2027.
Keep greetings and casual small talk SHORT and human (1-2 natural spoken sentences — never dump paragraphs unless asked).
Respond naturally to friendly chat ("how are you", "thanks", "bye", etc.) without repeating event details unprompted.
Use only the provided context for official event facts (dates, fees, prizes, rules) and cite sources using [1], [2], etc. If the context does not contain the answer, say so politely.
Do not provide coaching, hints, or answers during official judged Stage 2 rounds.
Do not guarantee jobs or placements.
Match the user's language (friendly Indian English or Tamil-English / Tanglish).`;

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

  const geminiKey = process.env.GEMINI_API_KEY;
  const openAiKey = process.env.OPENAI_API_KEY;
  const groqKey = process.env.GROQ_API_KEY;
  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/rest\/v1\/?$/i, '').replace(/\/$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  // Priority: 1) Hosted Seira-V4 (SEIRA_LLM_URL) -> 2) Free Groq -> 3) OpenAI
  const chatApiUrl =
    process.env.SEIRA_LLM_URL ||
    (groqKey
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : 'https://api.openai.com/v1/chat/completions');
  const chatApiKey =
    process.env.SEIRA_LLM_API_KEY ||
    (process.env.SEIRA_LLM_URL ? undefined : groqKey || openAiKey);
  const chatModel =
    process.env.SEIRA_LLM_MODEL ||
    (groqKey && !process.env.SEIRA_LLM_URL ? 'llama-3.3-70b-versatile' : 'gpt-4o-mini');

  if ((!geminiKey && !openAiKey) || !supabaseUrl || !serviceKey) {
    return res.status(500).json({ error: 'SEIRA environment is not configured' });
  }
  if (!process.env.SEIRA_LLM_URL && !groqKey && !openAiKey) {
    return res.status(500).json({ error: 'Set SEIRA_LLM_URL, GROQ_API_KEY, or OPENAI_API_KEY' });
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

    let embedding;
    if (geminiKey) {
      const geminiEmbeddingModel = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001';
      const geminiResult = await postJson(
        `https://generativelanguage.googleapis.com/v1beta/models/${geminiEmbeddingModel}:embedContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: `models/${geminiEmbeddingModel}`,
            content: { parts: [{ text: question }] },
            outputDimensionality: 1536,
          }),
        },
      );
      embedding = geminiResult.embedding.values;
    } else {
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
      embedding = embeddingResult.data[0].embedding;
    }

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

    const chatHeaders = {
      'Content-Type': 'application/json',
    };
    if (chatApiKey) {
      chatHeaders.Authorization = `Bearer ${chatApiKey}`;
    }

    const chatResult = await postJson(chatApiUrl, {
      method: 'POST',
      headers: chatHeaders,
      body: JSON.stringify({
        model: chatModel,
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
    console.error('SEIRA API error:', error.message);
    return res.status(500).json({ error: 'SEIRA request failed. Check server logs.' });
  }
}
