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

function cleanEnv(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^['"]|['"]$/g, '');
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

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const text = await response.text();
    let data;

    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }

    if (!response.ok) {
      const message = data?.error?.message || data?.message || data?.raw || `HTTP ${response.status}`;
      const err = new Error(message);
      err.status = response.status;
      throw err;
    }

    return data;
  } finally {
    clearTimeout(timeout);
  }
}

async function callOpenAiCompatible({ url, apiKey, model, messagesPayload, maxTokens = 650 }) {
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  const data = await fetchJson(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages: messagesPayload,
      temperature: 0.5,
      max_tokens: maxTokens,
    }),
  });
  const answer = data?.choices?.[0]?.message?.content?.trim();
  if (!answer) {
    throw new Error(`Empty completion from ${model}`);
  }
  return answer;
}

async function callGroqChat({ groqKey, messagesPayload }) {
  const url = 'https://api.groq.com/openai/v1/chat/completions';
  const preferred = [
    cleanEnv(process.env.SEIRA_LLM_MODEL),
    'llama-3.3-70b-versatile',
    'openai/gpt-oss-120b',
    'openai/gpt-oss-20b',
    'qwen/qwen3.8-27b',
    'llama-3.1-8b-instant',
  ].filter(Boolean);

  const tried = new Set();
  let lastError;

  for (const model of preferred) {
    if (tried.has(model)) continue;
    tried.add(model);
    try {
      const answer = await callOpenAiCompatible({
        url,
        apiKey: groqKey,
        model,
        messagesPayload,
        maxTokens: 700,
      });
      return { answer, provider: `groq:${model}` };
    } catch (err) {
      lastError = err;
      if (err.status === 401 || /invalid api key/i.test(err.message)) {
        throw err;
      }
    }
  }

  // Dynamically discover active chat models enabled for this Groq key/org
  try {
    const modelsJson = await fetchJson('https://api.groq.com/openai/v1/models', {
      method: 'GET',
      headers: { Authorization: `Bearer ${groqKey}` },
    });
    const skip = /whisper|guard|safeguard|embed|tts|playai|orpheus|audio|speech|vision/i;
    const candidates = (modelsJson?.data || [])
      .map((m) => m?.id)
      .filter((id) => typeof id === 'string' && id && !tried.has(id) && !skip.test(id));

    for (const model of candidates.slice(0, 3)) {
      tried.add(model);
      try {
        const answer = await callOpenAiCompatible({
          url,
          apiKey: groqKey,
          model,
          messagesPayload,
          maxTokens: 700,
        });
        return { answer, provider: `groq:${model}` };
      } catch (err) {
        lastError = err;
      }
    }
  } catch (discoverErr) {
    console.warn('SEIRA Groq model discovery skipped:', discoverErr.message);
  }

  throw lastError || new Error('Groq chat failed');
}

async function callGeminiChat({ geminiKey, systemText, history, question }) {
  const models = [
    cleanEnv(process.env.GEMINI_CHAT_MODEL),
    'gemini-flash-latest',
    'gemini-2.5-flash',
    'gemini-2.0-flash',
    'gemini-3.8-flash',
  ].filter(Boolean);

  const contents = [
    ...history.map((item) => ({
      role: item.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: item.content }],
    })),
    { role: 'user', parts: [{ text: question }] },
  ];

  const seen = new Set();
  let lastError;

  for (const model of models) {
    if (seen.has(model)) continue;
    seen.add(model);
    try {
      const data = await fetchJson(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemText }] },
            contents,
            generationConfig: {
              temperature: 0.5,
              maxOutputTokens: 500,
            },
          }),
        },
      );
      const answer = data?.candidates?.[0]?.content?.parts
        ?.map((part) => part?.text || '')
        .join('')
        .trim();
      if (answer) {
        return { answer, provider: `gemini:${model}` };
      }
      lastError = new Error(`Empty response from Gemini ${model}`);
    } catch (err) {
      lastError = err;
      if (err.status === 401 || err.status === 403) {
        // Still try remaining models only if it's model access, abort if key invalid
        if (/api key not valid|api_key_invalid/i.test(err.message)) {
          throw err;
        }
      }
    }
  }

  throw lastError || new Error('Gemini chat failed');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const seiraLlmUrl = cleanEnv(process.env.SEIRA_LLM_URL);
  const seiraLlmApiKey = cleanEnv(process.env.SEIRA_LLM_API_KEY);
  const seiraLlmModel = cleanEnv(process.env.SEIRA_LLM_MODEL) || 'seira-v4';
  const groqKey = cleanEnv(process.env.GROQ_API_KEY);
  const geminiKey = cleanEnv(process.env.GEMINI_API_KEY);
  const openAiKey = cleanEnv(process.env.OPENAI_API_KEY);
  const supabaseUrl = cleanEnv(process.env.SUPABASE_URL).replace(/\/rest\/v1\/?$/i, '').replace(/\/$/, '');
  const serviceKey = cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY);

  if (!seiraLlmUrl && !groqKey && !geminiKey && !openAiKey) {
    return res.status(500).json({
      error: 'SEIRA LLM key not configured (set GROQ_API_KEY, GEMINI_API_KEY, SEIRA_LLM_URL, or OPENAI_API_KEY).',
    });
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
          const geminiEmbeddingModel = cleanEnv(process.env.GEMINI_EMBEDDING_MODEL) || 'gemini-embedding-001';
          const geminiResult = await fetchJson(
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
          const embeddingResult = await fetchJson('https://api.openai.com/v1/embeddings', {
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

        const matched = await fetchJson(`${supabaseUrl}/rest/v1/rpc/match_jarvis_rag_chunks`, {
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

    const systemText = context
      ? `${SYSTEM_PROMPT}\n\nRetrieved event knowledge base context (use ONLY if relevant to the user's question):\n${context}`
      : SYSTEM_PROMPT;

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

    // Priority chain: 1) Hosted Seira-V4 -> 2) Groq (auto-discovers active model) -> 3) Gemini Flash -> 4) OpenAI
    const errors = [];
    let result = null;

    if (seiraLlmUrl && !result) {
      try {
        const answer = await callOpenAiCompatible({
          url: seiraLlmUrl,
          apiKey: seiraLlmApiKey || undefined,
          model: seiraLlmModel,
          messagesPayload,
          maxTokens: 500,
        });
        result = { answer, provider: `seira:${seiraLlmModel}` };
      } catch (err) {
        errors.push(`seira: ${err.message}`);
        console.warn('SEIRA hosted LLM skipped:', err.message);
      }
    }

    if (groqKey && !result) {
      try {
        result = await callGroqChat({ groqKey, messagesPayload });
      } catch (err) {
        errors.push(`groq: ${err.message}`);
        console.warn('SEIRA Groq LLM skipped:', err.message);
      }
    }

    if (geminiKey && !result) {
      try {
        result = await callGeminiChat({ geminiKey, systemText, history, question });
      } catch (err) {
        errors.push(`gemini: ${err.message}`);
        console.warn('SEIRA Gemini LLM skipped:', err.message);
      }
    }

    if (openAiKey && !result) {
      try {
        const answer = await callOpenAiCompatible({
          url: 'https://api.openai.com/v1/chat/completions',
          apiKey: openAiKey,
          model: 'gpt-4o-mini',
          messagesPayload,
          maxTokens: 450,
        });
        result = { answer, provider: 'openai:gpt-4o-mini' };
      } catch (err) {
        errors.push(`openai: ${err.message}`);
        console.warn('SEIRA OpenAI LLM skipped:', err.message);
      }
    }

    if (!result) {
      throw new Error(errors.join(' | ') || 'All LLM providers failed');
    }

    const citations = chunks.map((chunk) => ({
      source: chunk.source,
      section: chunk.section,
      title: chunk.title,
      start_line: chunk.start_line,
      end_line: chunk.end_line,
      similarity: chunk.similarity,
    }));

    return res.status(200).json({
      answer: result.answer,
      citations,
      model: result.provider,
    });
  } catch (error) {
    console.error('SEIRA API error:', error.message);
    return res.status(500).json({ error: 'SEIRA request failed. Check server logs.' });
  }
}
