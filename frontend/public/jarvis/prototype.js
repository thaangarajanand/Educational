const questionInput = document.getElementById('question');
const voiceSelect = document.getElementById('voice');
const answerElement = document.getElementById('answer');
const askButton = document.getElementById('ask');
const micButton = document.getElementById('mic');
const stopButton = document.getElementById('stop');
const motionToggle = document.getElementById('motion-toggle');
const coreMedia = document.getElementById('robot-core');
const seiraStage = document.getElementById('seira-stage');
const statusText = document.getElementById('core-status-text');
const captionText = document.getElementById('agent-caption-text');
const replayIntroButton = document.getElementById('replay-intro');
const apiUrl = window.SEIRA_API_URL || window.JARVIS_API_URL || '/api/jarvis';

const INTRO_GREETING =
  'Hello, I am SEIRA. Welcome to Tech Elite Indian Award 2027. How can I assist you?';

const LOCAL_KNOWLEDGE = [
  {
    keywords: ['event', 'about', 'overview', 'award', 'tech elite', 'league', 'tell me', 'info', 'details', 'portal', 'website', 'register'],
    answer:
      'Tech Elite Indian Award 2027 (Robotic & AI League) is organized by Sai Elite India (R) / SEIRA, backed by 32+ years of AI, Robotics, and Industrial Automation expertise under Founder & Tech Management Coach Thangarajanand Sampath.\n\n• Hub: Senneerkuppam, Chennai, Tamil Nadu, India\n• Portal: www.saieliteindia.com/info\n• Start: 26 December 2026 | Finals: 27 June 2027\n• Fee: ₹500 (strictly non-refundable)\n• Prize Pool: Up to ₹50,00,000 across 120 ranked recipients.',
    citations: [{ source: 'unified_knowledge_base.txt', section: '[SECTION 2: OFFICIAL EVENT OVERVIEW]', title: 'Official Event Overview', start_line: 21, end_line: 40 }],
  },
  {
    keywords: ['fee', 'cost', 'price', 'refund', '500', 'non-refundable'],
    answer:
      'The registration fee is ₹500 and is strictly non-refundable. Full rules and prize details are published upfront at www.saieliteindia.com/info.',
    citations: [{ source: 'unified_knowledge_base.txt', section: '[SECTION 2: OFFICIAL EVENT OVERVIEW]', title: 'Registration Fee', start_line: 29, end_line: 45 }],
  },
  {
    keywords: ['date', 'when', 'start', 'final', 'finals', 'ceremony', '2026', '2027'],
    answer:
      'The event starts on 26 December 2026 (guided live training at Sai Elite India, Senneerkuppam, Chennai), and concludes with the Finals & Grand Prize-Giving Ceremony on 27 June 2027.',
    citations: [{ source: 'unified_knowledge_base.txt', section: '[SECTION 2: OFFICIAL EVENT OVERVIEW]', title: 'Event Dates', start_line: 27, end_line: 28 }],
  },
  {
    keywords: ['prize', 'scholarship', 'cash', 'rank', 'winner', 'reward', 'trophy', '120'],
    answer:
      'There are 120 ranked award recipients (prize pool up to ₹50,00,000):\n• Ranks 1–15: ₹1,50,000 Flagship Scholarship + Trophy + Sponsor Cash Prize\n• Ranks 16–40: ₹25,000 Advanced Scholarship + Merit Certificate + Sponsor Cash Prize\n• Ranks 41–120: ₹6,250 Foundation Scholarship + Certificate + Sponsor Cash Prize.',
    citations: [{ source: 'unified_knowledge_base.txt', section: '[SECTION 2: OFFICIAL EVENT OVERVIEW]', title: 'Prize Tiers', start_line: 30, end_line: 35 }],
  },
  {
    keywords: ['stage 2', 'stage2', '4-hour', '4 hour', '240', 'challenge', 'track', 'coaching'],
    answer:
      'Stage 2 (40%) is a 4-hour (240-minute) live industrial team challenge across 5 tracks: Factory Quality, Energy & Waste, Industrial Automation, Robotics, and Applied AI. SEIRA coaching, hints, and answers are disabled during official judged Stage 2 rounds.',
    citations: [{ source: 'unified_knowledge_base.txt', section: '[SECTION 2: OFFICIAL EVENT OVERVIEW]', title: 'Stage 2 Challenge', start_line: 37, end_line: 45 }],
  },
  {
    keywords: ['stage 1', 'stage 3', 'judging', 'judge', 'fair', 'score', 'recorded', 'stages'],
    answer:
      'Judging is transparent and video-recorded by an independent Expert Team:\n• Stage 1 (30%): 50-question objective assessment test\n• Stage 2 (40%): 4-hour live industrial team challenge\n• Stage 3 (30%): Video-recorded individual verification & live prototype pitch.',
    citations: [{ source: 'unified_knowledge_base.txt', section: '[SECTION 2: OFFICIAL EVENT OVERVIEW]', title: 'Selection & Scoring Framework', start_line: 37, end_line: 45 }],
  },
  {
    keywords: ['job', 'internship', 'placement', 'career', 'guarantee'],
    answer:
      'Winning does not guarantee a job or placement. Sponsor-backed internships or career opportunities are subject to separate selection criteria by the respective sponsors.',
    citations: [{ source: 'unified_knowledge_base.txt', section: '[SECTION 4: QUICK FAQ RESPONSES]', title: 'Career Opportunities Disclaimer', start_line: 268, end_line: 269 }],
  },
  {
    keywords: ['project', 'idea', 'sih', 'hackathon', 'superpower', 'prototype', 'concept', 'precognition'],
    answer:
      'SEIRA includes 34 Superpower-to-AI SIH project blueprints, including #09 Precognition (Predictive Maintenance — top recommended), #01 Telekinesis (Assistive Robotic Arm), #04 X-Ray Vision (PCB/Weld Defect Scanner), #10 Omnilingualism (Multilingual Safety Translator), #16 Super Memory (Offline Troubleshooting RAG), and #34 Techno-Pathy (Multi-Device Command Center).',
    citations: [{ source: 'unified_knowledge_base.txt', section: '[SECTION 3: THE 34 SUPERPOWER-TO-AI CONCEPTS]', title: 'SIH Hackathon Project Blueprints', start_line: 49, end_line: 254 }],
  },
];

function answerFromLocalKnowledge(question) {
  const normalized = question.toLowerCase().trim();
  let bestEntry = null;
  let bestScore = 0;

  for (const entry of LOCAL_KNOWLEDGE) {
    let score = 0;
    for (const keyword of entry.keywords) {
      if (normalized.includes(keyword)) score += keyword.includes(' ') ? 3 : 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  }

  return (
    bestEntry || {
      answer:
        'I can answer questions about the Tech Elite Indian Award 2027 overview, dates, ₹500 fee, prize tiers, judging stages, Stage 2 rules, career disclaimer, and 34 Superpower-to-AI project ideas.',
      citations: [],
    }
  );
}

let askInProgress = false;
let motionPaused = false;
let introSequenceId = 0;
let captionTimer = null;
let transitionTimer = null;
let fallbackEndTimer = null;

function clearIntroTimers() {
  if (captionTimer) {
    clearInterval(captionTimer);
    captionTimer = null;
  }
  if (transitionTimer) {
    clearTimeout(transitionTimer);
    transitionTimer = null;
  }
  if (fallbackEndTimer) {
    clearTimeout(fallbackEndTimer);
    fallbackEndTimer = null;
  }
}

function setStage(stage, speaking = false) {
  if (!seiraStage) return;
  seiraStage.dataset.stage = stage;
  seiraStage.classList.toggle('is-speaking', speaking);
  if (statusText) {
    if (stage === 'agent') {
      statusText.textContent = speaking ? 'SEIRA SPEAKING' : 'SEIRA AGENT';
    } else if (stage === 'transition') {
      statusText.textContent = 'SUMMONING ANGEL';
    } else {
      statusText.textContent = speaking ? 'ANGEL SPEAKING' : 'SEIRA ANGEL';
    }
  }
}

function revealAngel(runId) {
  if (runId !== introSequenceId) return;
  clearIntroTimers();
  setStage('transition', false);
  if (captionText) {
    captionText.textContent = INTRO_GREETING;
  }
  if (replayIntroButton) {
    replayIntroButton.textContent = 'Replay intro';
  }
  transitionTimer = setTimeout(() => {
    if (runId !== introSequenceId) return;
    setStage('angel', false);
  }, 1050);
}

function startWordCaption(text, durationMs, runId) {
  if (!captionText) return;
  const words = text.split(' ');
  let index = 1;
  captionText.textContent = words[0] || '';
  const stepMs = Math.max(90, Math.floor(durationMs / Math.max(words.length, 1)));
  captionTimer = setInterval(() => {
    if (runId !== introSequenceId) {
      clearInterval(captionTimer);
      captionTimer = null;
      return;
    }
    index += 1;
    captionText.textContent = words.slice(0, index).join(' ');
    if (index >= words.length) {
      clearInterval(captionTimer);
      captionTimer = null;
    }
  }, stepMs);
}

function runIntroSequence({ userInitiated = false } = {}) {
  introSequenceId += 1;
  const runId = introSequenceId;
  clearIntroTimers();
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();

  setStage('agent', true);
  if (replayIntroButton) {
    replayIntroButton.textContent = 'Replay intro';
  }
  if (coreMedia && typeof coreMedia.play === 'function' && !motionPaused) {
    coreMedia.currentTime = 0;
    coreMedia.play().catch(() => {
      // Autoplay can be blocked until interaction.
    });
  }

  const fallbackDuration = 6200;
  startWordCaption(INTRO_GREETING, fallbackDuration - 500, runId);

  let finished = false;
  const finishOnce = () => {
    if (finished || runId !== introSequenceId) return;
    finished = true;
    revealAngel(runId);
  };

  // Guarantee the angel arrives even when speechSynthesis is blocked or unsupported.
  fallbackEndTimer = setTimeout(finishOnce, userInitiated ? 14000 : fallbackDuration);

  if ('speechSynthesis' in window) {
    const utterance = new SpeechSynthesisUtterance(INTRO_GREETING);
    const selectedVoice = window.speechSynthesis
      .getVoices()
      .find((voice) => voice.name === voiceSelect.value);
    if (selectedVoice) utterance.voice = selectedVoice;
    utterance.rate = 1;
    utterance.pitch = 1.02;

    utterance.onstart = () => {
      if (runId !== introSequenceId) return;
      clearTimeout(fallbackEndTimer);
      fallbackEndTimer = setTimeout(finishOnce, 14000);
      setStage('agent', true);
    };
    utterance.onend = finishOnce;
    utterance.onerror = () => {
      if (userInitiated) finishOnce();
    };

    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      // Fallback timer will handle transition.
    }
  }
}

function loadVoices() {
  if (!('speechSynthesis' in window)) {
    voiceSelect.disabled = true;
    voiceSelect.replaceChildren();
    const option = document.createElement('option');
    option.textContent = 'Voice output is not supported in this browser';
    voiceSelect.append(option);
    return;
  }

  const voices = window.speechSynthesis.getVoices();
  voiceSelect.replaceChildren();
  voiceSelect.disabled = voices.length === 0;

  if (voices.length === 0) {
    const option = document.createElement('option');
    option.textContent = 'No installed voices found';
    voiceSelect.append(option);
    return;
  }

  for (const voice of voices) {
    const option = document.createElement('option');
    option.value = voice.name;
    option.textContent = `${voice.name} (${voice.lang})`;
    voiceSelect.append(option);
  }
}

function speakAnswer(text) {
  if (!('speechSynthesis' in window)) return;

  window.speechSynthesis.cancel();
  const cleaned = text
    .replace(/\[(\d+)\]/g, '')
    .replace(/•/g, '. ')
    .replace(/₹\s*/g, 'rupees ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return;

  const utterance = new SpeechSynthesisUtterance(cleaned);
  const selectedVoice = window.speechSynthesis
    .getVoices()
    .find((voice) => voice.name === voiceSelect.value);

  if (selectedVoice) utterance.voice = selectedVoice;
  utterance.onstart = () => {
    const stage = seiraStage?.dataset.stage || 'angel';
    setStage(stage, true);
  };
  utterance.onend = () => {
    const stage = seiraStage?.dataset.stage || 'angel';
    setStage(stage, false);
  };
  utterance.onerror = () => {
    const stage = seiraStage?.dataset.stage || 'angel';
    setStage(stage, false);
  };
  window.speechSynthesis.speak(utterance);
}

function formatCitation(citation, index) {
  const item = citation || {};
  const title = item.title || item.section || 'Knowledge base source';
  const details = [];

  if (item.source) details.push(item.source);
  if (Number.isFinite(item.start_line) && Number.isFinite(item.end_line)) {
    details.push(`lines ${item.start_line}-${item.end_line}`);
  }

  const suffix = details.length > 0 ? ` (${details.join(', ')})` : '';
  return `[${index + 1}] ${title}${suffix}`;
}

function formatAnswer(data) {
  let displayAnswer = data.answer;

  if (Array.isArray(data.citations) && data.citations.length > 0) {
    const sources = data.citations.map(formatCitation).join('\n');
    displayAnswer += `\n\nSources:\n${sources}`;
  }

  return displayAnswer;
}

async function askSeira() {
  const question = questionInput.value.trim();
  if (!question) {
    answerElement.textContent = 'Please enter a question.';
    return;
  }
  if (askInProgress) return;

  askInProgress = true;
  askButton.disabled = true;
  answerElement.textContent = 'Thinking...';

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
    });

    let data = null;
    try {
      data = await response.json();
    } catch {
      // The response may not contain JSON; the status check below handles it.
    }

    if (!response.ok) throw new Error(`API ${response.status}`);
    if (!data || typeof data.answer !== 'string' || !data.answer.trim()) {
      throw new Error('No answer returned');
    }

    answerElement.textContent = formatAnswer(data);
    speakAnswer(data.answer);
  } catch (error) {
    console.warn('SEIRA live API unavailable, using local knowledge base:', error.message);
    const fallback = answerFromLocalKnowledge(question);
    answerElement.textContent = formatAnswer(fallback);
    speakAnswer(fallback.answer);
  } finally {
    askInProgress = false;
    askButton.disabled = false;
  }
}

function setMotionPaused(paused) {
  motionPaused = paused;
  document.body.classList.toggle('motion-paused', paused);
  motionToggle.textContent = paused ? 'Play motion' : 'Pause motion';
  motionToggle.setAttribute('aria-pressed', String(paused));

  if (coreMedia && typeof coreMedia.pause === 'function') {
    if (paused) {
      coreMedia.pause();
    } else {
      coreMedia.play().catch(() => {
        // Autoplay can be blocked until the user interacts with the page.
      });
    }
  }
}

motionToggle.addEventListener('click', () => {
  setMotionPaused(!motionPaused);
});

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
if (reducedMotion.matches) setMotionPaused(true);
reducedMotion.addEventListener('change', (event) => {
  setMotionPaused(event.matches);
});

askButton.addEventListener('click', askSeira);

if (replayIntroButton) {
  replayIntroButton.addEventListener('click', () => {
    runIntroSequence({ userInitiated: true });
  });
}

if (micButton) {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;
  let listening = false;

  micButton.addEventListener('click', () => {
    if (!SpeechRec) {
      answerElement.textContent = 'Voice input requires Chrome or Edge.';
      return;
    }
    if (listening && recognition) {
      recognition.stop();
      return;
    }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    recognition = new SpeechRec();
    recognition.lang = 'en-IN';
    recognition.continuous = false;
    recognition.interimResults = true;
    let finalText = '';

    recognition.onstart = () => {
      listening = true;
      micButton.textContent = '⏹ Listening...';
      setStage(seiraStage?.dataset.stage || 'angel', true);
    };
    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const chunk = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) finalText += chunk;
        else interim += chunk;
      }
      questionInput.value = (finalText + interim).trimStart();
    };
    recognition.onend = () => {
      listening = false;
      micButton.textContent = '🎤 Speak';
      setStage(seiraStage?.dataset.stage || 'angel', false);
      if (finalText.trim()) {
        questionInput.value = finalText.trim();
        askSeira();
      }
    };
    recognition.onerror = () => {
      listening = false;
      micButton.textContent = '🎤 Speak';
      setStage(seiraStage?.dataset.stage || 'angel', false);
    };
    recognition.start();
  });
}

stopButton.addEventListener('click', () => {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  if (seiraStage?.dataset.stage === 'agent') {
    revealAngel(introSequenceId);
  } else {
    setStage(seiraStage?.dataset.stage || 'angel', false);
  }
});

document.querySelectorAll('[data-question]').forEach((button) => {
  button.addEventListener('click', () => {
    questionInput.value = button.dataset.question;
    questionInput.focus();
  });
});

loadVoices();
if ('speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = loadVoices;
}

if (reducedMotion.matches) {
  setStage('angel', false);
  if (captionText) captionText.textContent = INTRO_GREETING;
  if (replayIntroButton) replayIntroButton.textContent = 'Replay intro';
} else {
  setTimeout(() => runIntroSequence({ userInitiated: false }), 450);
}
