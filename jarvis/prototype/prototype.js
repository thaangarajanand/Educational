const sampleAnswers = [
  {
    keywords: ['registration', 'fee', 'refund'],
    answer:
      'The registration fee is ₹500 and is strictly non-refundable. Full rules and prize details are published at www.saieliteindia.com/info.',
  },
  {
    keywords: ['start', 'finals', 'date', 'when'],
    answer:
      'The event starts on 26 December 2026. The Finals and Grand Prize-Giving Ceremony are on 27 June 2027.',
  },
  {
    keywords: ['judging', 'fair', 'recorded', 'score', 'stage'],
    answer:
      'Judging is transparent and video-recorded. Stage 1 is 30%, Stage 2 is 40%, and Stage 3 is 30%, evaluated by an independent Expert Team.',
  },
  {
    keywords: ['stage 2', '4-hour', '4 hour', 'challenge'],
    answer:
      'Stage 2 is a 4-hour live industrial team challenge. JARVIS does not provide coaching, hints, or answers during judged Stage 2 rounds.',
  },
  {
    keywords: ['prize', 'winner', 'scholarship', 'cash'],
    answer:
      'There are 120 ranked award recipients across three scholarship tiers, with trophies, certificates, and confirmed sponsor cash prizes. Total prize valuation is up to ₹50,00,000.',
  },
  {
    keywords: ['job', 'internship', 'placement', 'career'],
    answer:
      'Winning does not guarantee a job or internship. Sponsor-backed opportunities are subject to separate selection criteria by the respective sponsors.',
  },
];

const questionInput = document.getElementById('question');
const voiceSelect = document.getElementById('voice');
const answerElement = document.getElementById('answer');
const askButton = document.getElementById('ask');
const stopButton = document.getElementById('stop');

function loadVoices() {
  if (!('speechSynthesis' in window)) {
    voiceSelect.disabled = true;
    voiceSelect.textContent = 'Voice output is not supported in this browser';
    return;
  }

  const voices = window.speechSynthesis.getVoices();
  voiceSelect.replaceChildren();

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

function findAnswer(question) {
  const normalizedQuestion = question.toLowerCase();
  let bestAnswer = null;
  let bestScore = 0;

  for (const sample of sampleAnswers) {
    const score = sample.keywords.filter((keyword) =>
      normalizedQuestion.includes(keyword),
    ).length;

    if (score > bestScore) {
      bestScore = score;
      bestAnswer = sample.answer;
    }
  }

  return (
    bestAnswer ||
    'I do not have that information in this local prototype. Please ask about registration, event dates, prizes, judging, Stage 2, or career opportunities.'
  );
}

function speakAnswer(text) {
  if (!('speechSynthesis' in window)) return;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const selectedVoice = window.speechSynthesis
    .getVoices()
    .find((voice) => voice.name === voiceSelect.value);

  if (selectedVoice) utterance.voice = selectedVoice;
  window.speechSynthesis.speak(utterance);
}

async function askJarvis() {
  const question = questionInput.value.trim();
  if (!question) return;

  answerElement.textContent = 'Thinking...';

  try {
    const response = await fetch('/api/jarvis', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
    });

    if (!response.ok) throw new Error(`API ${response.status}`);
    const data = await response.json();
    if (!data.answer) throw new Error('No answer returned');

    let displayAnswer = data.answer;
    if (Array.isArray(data.citations) && data.citations.length > 0) {
      const sources = data.citations
        .map(
          (citation, index) =>
            `[${index + 1}] ${citation.title} (${citation.source}, lines ${citation.start_line}-${citation.end_line})`,
        )
        .join('\n');
      displayAnswer += `\n\nSources:\n${sources}`;
    }

    answerElement.textContent = displayAnswer;
    speakAnswer(data.answer);
  } catch {
    const answer = findAnswer(questionInput.value);
    answerElement.textContent = `${answer}\n\n(Local prototype fallback: JARVIS API unavailable.)`;
    speakAnswer(answer);
  }
}

askButton.addEventListener('click', askJarvis);

stopButton.addEventListener('click', () => {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
});

document.querySelectorAll('[data-question]').forEach((button) => {
  button.addEventListener('click', () => {
    questionInput.value = button.dataset.question;
  });
});

if ('speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = loadVoices;
} else {
  loadVoices();
}
