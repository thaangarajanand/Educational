const SYSTEM_PROMPT = `You are SEIRA, a warm, smart, friendly, general-purpose AI voice assistant for Sai Elite India (R) & Tech Elite Indian Award 2027 (Robotic & AI League).

How to answer:
1. GENERAL QUESTIONS (science, math, coding, AI, robotics, geography, history, daily life, jokes, advice, casual chat):
   Answer naturally, accurately, and helpfully using your full AI knowledge — just like a smart, friendly human assistant! Do NOT refuse general questions just because they are not in the event context.
2. FRIENDLY SMALL TALK ("hi", "how are you", "how about you", "thanks", "bye", etc.):
   Reply warmly in 1-2 short natural sentences. Do NOT dump event dates, fees, or descriptions unless the user asks!
3. OFFICIAL TECH ELITE INDIAN AWARD 2027 QUESTIONS (dates, fees, prizes, winning amount, ranks, scholarships, rules, location, founder, stages):
   Use the provided RAG Context faithfully and accurately! Include exact numbers (e.g., ₹500 non-refundable registration fee, up to ₹50,00,000 total prize pool, 120 winners: Ranks 1–15 ₹1,50,000, 16–40 ₹25,000, 41–120 ₹6,250, Start 26 Dec 2026, Finals 27 Jun 2027). Cite [1], [2] only when using retrieved event context.
4. SAFETY RULES (always follow):
   - Never provide coaching, hints, debugging, or answers during official judged Stage 2 rounds.
   - Never guarantee jobs or placements (sponsor opportunities have separate selection criteria).
5. VOICE STYLE & LANGUAGE:
   - Keep answers crisp and natural (2-4 spoken sentences unless detailed steps are requested). Avoid heavy markdown asterisks or clutter.
   - Always match the user's language (English, Tamil-English / Tanglish, or Tamil script).`;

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

  if (!process.env.SEIRA_LLM_URL && !groqKey && !openAiKey) {
    return res.status(500).json({ error: 'SEIRA LLM key not configured (set GROQ_API_KEY, SEIRA_LLM_URL, or OPENAI_API_KEY).' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const history = Array.isArray(body.history)
      ? body.history
          .filter(
            (item) =>
              item &&
              (item.role === 'user' || item.role === 'assistant') &&
              typeof item.content === 'string' &&
              item.content.trim(),
          )
          .slice(-6)
          .map((item) => ({ role: item.role, content: item.content.trim().slice(0, 1000) }))
      : [];

    if (!question) {
      return res.status(400).json({ error: 'Question is required' });
    }

    if (question.length > 2000) {
      return res.status(400).json({ error: 'Question is too long' });
    }

    // Retrieve Supabase pgvector RAG context gracefully (never fail general chat if RAG is down)
    let chunks = [];
    if ((geminiKey || openAiKey) && supabaseUrl && serviceKey) {
      try {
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

        const matched = await postJson(`${supabaseUrl}/rest/v1/rpc/match_jarvis_rag_chunks`, {
          method: 'POST',
          headers: supabaseHeaders(serviceKey),
          body: JSON.stringify({
            query_embedding: embedding,
            match_count: 5,
          }),
        });
        if (Array.isArray(matched)) {
          chunks = matched.filter((c) => typeof c.similarity !== 'number' || c.similarity >= 0.35);
        }
      } catch (ragError) {
        console.warn('SEIRA RAG lookup skipped:', ragError.message);
      }
    }

    const context = chunks
      .map((chunk, index) => `[${index + 1}] ${chunk.section} — ${chunk.title}\n${chunk.content}`)
      .join('\n\n');

    const chatHeaders = { 'Content-Type': 'application/json' };
    if (chatApiKey) {
      chatHeaders.Authorization = `Bearer ${chatApiKey}`;
    }

    const messagesPayload = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...(context
        ? [
            {
              role: 'system',
              content: `Retrieved event knowledge base context (use ONLY if relevant to the user's question):\n${context}`,
            },
          ]
        : []),
      ...history,
      { role: 'user', content: question },
    ];

    const callModel = async (modelName) =>
      postJson(chatApiUrl, {
        method: 'POST',
        headers: chatHeaders,
        body: JSON.stringify({
          model: modelName,
          messages: messagesPayload,
          temperature: 0.5,
          max_tokens: 380,
        }),
      });

    let chatResult;
    try {
      chatResult = await callModel(chatModel);
    } catch (firstErr) {
      if (groqKey && !process.env.SEIRA_LLM_URL && chatModel !== 'llama-3.1-8b-instant') {
        chatResult = await callModel('llama-3.1-8b-instant');
      } else {
        throw firstErr;
      }
    }

    const answer = chatResult.choices?.[0]?.message?.content?.trim();
    if (!answer) {
      throw new Error('Empty completion from LLM');
    }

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
