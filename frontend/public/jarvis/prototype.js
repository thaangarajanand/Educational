const questionInput = document.getElementById('question');
const voiceSelect = document.getElementById('voice');
const answerElement = document.getElementById('answer');
const askButton = document.getElementById('ask');
const stopButton = document.getElementById('stop');
const motionToggle = document.getElementById('motion-toggle');
const coreVideo = document.getElementById('robot-core');
const apiUrl = window.JARVIS_API_URL || '/api/jarvis';

let askInProgress = false;
let motionPaused = false;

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
  const utterance = new SpeechSynthesisUtterance(text);
  const selectedVoice = window.speechSynthesis
    .getVoices()
    .find((voice) => voice.name === voiceSelect.value);

  if (selectedVoice) utterance.voice = selectedVoice;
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

async function askJarvis() {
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
    console.error('JARVIS request failed:', error.message);
    answerElement.textContent =
      'JARVIS is temporarily unavailable. Please try again later.';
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

  if (paused) {
    coreVideo.pause();
  } else {
    coreVideo.play().catch(() => {
      // Autoplay can be blocked until the user interacts with the page.
    });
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

askButton.addEventListener('click', askJarvis);

stopButton.addEventListener('click', () => {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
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
