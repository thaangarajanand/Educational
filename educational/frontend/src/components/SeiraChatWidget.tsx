import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  KeyRound,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { answerFromLocalKnowledge } from '../data/seiraKnowledge';

interface Citation {
  source?: string;
  section?: string;
  title?: string;
  start_line?: number;
  end_line?: number;
}

interface SeiraMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: Citation[];
}

type IntroStage = 'agent' | 'transition' | 'angel';

interface SpeechRecognitionResultItem {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  0: SpeechRecognitionResultItem;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResult>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function containsTamilScript(text: string): boolean {
  return /[\u0B80-\u0BFF]/.test(text);
}

function pickBestHumanVoice(
  voices: SpeechSynthesisVoice[],
  preferredName: string,
  text: string
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  if (preferredName) {
    const manual = voices.find((item) => item.name === preferredName);
    if (manual) return manual;
  }

  const hasTamil = containsTamilScript(text);
  const scoreVoice = (voice: SpeechSynthesisVoice): number => {
    const lang = (voice.lang || '').toLowerCase();
    const name = (voice.name || '').toLowerCase();
    let score = 0;
    if (hasTamil && lang.startsWith('ta')) score += 100;
    if (!hasTamil && lang === 'en-in') score += 90;
    if (!hasTamil && lang.startsWith('ta')) score += 75;
    if (lang.endsWith('-in')) score += 45;
    if (name.includes('natural') || name.includes('online')) score += 35;
    if (name.includes('pallavi') || name.includes('neerja') || name.includes('vani')) score += 25;
    if (name.includes('google') && (lang.includes('in') || lang.startsWith('ta'))) score += 20;
    if (name.includes('heera') || name.includes('rishi') || name.includes('veena') || name.includes('ravi')) score += 15;
    return score;
  };

  let best: SpeechSynthesisVoice | null = null;
  let bestScore = 0;
  for (const voice of voices) {
    const s = scoreVoice(voice);
    if (s > bestScore) {
      bestScore = s;
      best = voice;
    }
  }
  return best;
}

function cleanTextForSpeech(text: string): string {
  return text
    .replace(/\[(\d+)\]/g, '')
    .replace(/`+/g, '')
    .replace(/\*{1,3}([^*]+)\*{1,3}/g, '$1')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/www\.saieliteindia\.com\/info/gi, 'sai elite india dot com slash info')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/•/g, '. ')
    .replace(/\n+/g, '. ')
    .replace(/₹\s*([\d,]+)/g, '$1 rupees')
    .replace(/₹\s*/g, 'rupees ')
    .replace(/—|–/g, ', ')
    .replace(/\s*[:;]\s*/g, ', ')
    .replace(/\.{2,}/g, '.')
    .replace(/\s+/g, ' ')
    .replace(/([.,])\s*\1+/g, '$1')
    .trim();
}

function splitForNaturalSpeech(text: string): string[] {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return sentences.length > 0 ? sentences : [text];
}

const INTRO_GREETING =
  'Hello, I am SEIRA. Welcome to Tech Elite Indian Award 2027. How can I assist you?';

const SEIRA_HYBRID_SYSTEM_PROMPT = `You are SEIRA, a warm, smart, friendly, general-purpose AI voice assistant for Sai Elite India (R) & Tech Elite Indian Award 2027.
Answer ANY general question naturally and accurately (science, coding, math, history, geography, life advice, jokes, AI, robotics, anything!) — just like a helpful human assistant.
Keep greetings and casual small talk SHORT (1-2 natural sentences — never dump event paragraphs unless asked).
When asked about Tech Elite Indian Award 2027, use exact official facts: Sai Elite India & SEIRA, Senneerkuppam Chennai, 26 Dec 2026 – 27 Jun 2027, ₹500 non-refundable registration fee, up to ₹50,00,000 total prize pool across 120 winners (Ranks 1–15 ₹1,50,000, 16–40 ₹25,000, 41–120 ₹6,250), www.saieliteindia.com/info.
Never guarantee jobs or placements, and never coach during official judged Stage 2 rounds.
Always match the user's language (friendly Indian English, Tanglish, or Tamil).`;

const AGENT_VIDEO = '/jarvis/assets/robotics-core.mp4';
const AGENT_POSTER = '/jarvis/assets/robotics-core-poster.jpg';
const ANGEL_GIF = '/seira-avatar.gif';

const initialMessage: SeiraMessage = {
  id: 'seira-welcome',
  role: 'assistant',
  content: INTRO_GREETING,
};

function formatCitation(citation: Citation, index: number) {
  const title = citation.title || citation.section || 'SEIRA knowledge source';
  const details: string[] = [];
  if (citation.source) details.push(citation.source);
  if (typeof citation.start_line === 'number' && typeof citation.end_line === 'number') {
    details.push(`lines ${citation.start_line}-${citation.end_line}`);
  }
  return `[${index + 1}] ${title}${details.length ? ` (${details.join(', ')})` : ''}`;
}

export function SeiraChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<SeiraMessage[]>([initialMessage]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useLocalStorage<string>('seira-voice-name', '');
  const [autoVoice, setAutoVoice] = useLocalStorage<boolean>('seira-auto-voice', true);
  const [groqKey, setGroqKey] = useLocalStorage<string>('groq_api_key', '');
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [draftKey, setDraftKey] = useState('');
  const [introStage, setIntroStage] = useState<IntroStage>('agent');
  const [introCaption, setIntroCaption] = useState(INTRO_GREETING);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [handsFree, setHandsFree] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const hasPlayedIntroRef = useRef(false);
  const runIdRef = useRef(0);
  const speakRunIdRef = useRef(0);
  const captionTimerRef = useRef<number | null>(null);
  const transitionTimerRef = useRef<number | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const restartListenTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const isOpenRef = useRef(isOpen);
  const isLoadingRef = useRef(isLoading);
  const isSpeakingRef = useRef(isSpeaking);
  const handsFreeRef = useRef(handsFree);
  const autoVoiceRef = useRef(autoVoice);
  const selectedVoiceRef = useRef(selectedVoice);

  isOpenRef.current = isOpen;
  isLoadingRef.current = isLoading;
  isSpeakingRef.current = isSpeaking;
  handsFreeRef.current = handsFree;
  autoVoiceRef.current = autoVoice;
  selectedVoiceRef.current = selectedVoice;

  const speechSupported = Boolean(getSpeechRecognitionCtor());

  const clearTimers = useCallback(() => {
    if (captionTimerRef.current !== null) {
      window.clearInterval(captionTimerRef.current);
      captionTimerRef.current = null;
    }
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (restartListenTimerRef.current !== null) {
      window.clearTimeout(restartListenTimerRef.current);
      restartListenTimerRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    if (restartListenTimerRef.current !== null) {
      window.clearTimeout(restartListenTimerRef.current);
      restartListenTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors when recognition already stopped.
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const askQuestionRef = useRef<(q: string) => void>(() => {});
  const startListeningRef = useRef<() => void>(() => {});

  const scheduleAutoListen = useCallback(() => {
    if (restartListenTimerRef.current !== null) {
      window.clearTimeout(restartListenTimerRef.current);
      restartListenTimerRef.current = null;
    }
    if (!handsFreeRef.current || !isOpenRef.current || isLoadingRef.current || isSpeakingRef.current) {
      return;
    }
    restartListenTimerRef.current = window.setTimeout(() => {
      if (handsFreeRef.current && isOpenRef.current && !isLoadingRef.current && !isSpeakingRef.current) {
        startListeningRef.current();
      }
    }, 400);
  }, []);

  const speakText = useCallback(
    (text: string, { force = false, afterSpeak }: { force?: boolean; afterSpeak?: () => void } = {}) => {
      if ((!autoVoiceRef.current && !force) || !('speechSynthesis' in window)) {
        afterSpeak?.();
        scheduleAutoListen();
        return;
      }

      stopListening();
      speakRunIdRef.current += 1;
      const mySpeakRun = speakRunIdRef.current;
      window.speechSynthesis.cancel();
      const cleaned = cleanTextForSpeech(text);
      if (!cleaned) {
        afterSpeak?.();
        scheduleAutoListen();
        return;
      }

      const availableVoices = window.speechSynthesis.getVoices();
      const chosenVoice = pickBestHumanVoice(availableVoices, selectedVoiceRef.current, cleaned);
      const chunks = splitForNaturalSpeech(cleaned);

      let done = false;
      const onFinish = () => {
        if (done) return;
        done = true;
        setIsSpeaking(false);
        isSpeakingRef.current = false;
        afterSpeak?.();
        scheduleAutoListen();
      };

      const speakChunk = (idx: number) => {
        if (mySpeakRun !== speakRunIdRef.current || !isOpenRef.current) {
          onFinish();
          return;
        }
        if (idx >= chunks.length) {
          onFinish();
          return;
        }
        const utterance = new SpeechSynthesisUtterance(chunks[idx]);
        if (chosenVoice) {
          utterance.voice = chosenVoice;
          utterance.lang = chosenVoice.lang;
        } else {
          utterance.lang = containsTamilScript(chunks[idx]) ? 'ta-IN' : 'en-IN';
        }
        // Slightly unhurried cadence & warm pitch for natural human delivery
        utterance.rate = 0.94;
        utterance.pitch = idx === 0 ? 1.03 : 0.99;

        utterance.onstart = () => {
          if (mySpeakRun !== speakRunIdRef.current) return;
          setIsSpeaking(true);
          isSpeakingRef.current = true;
        };
        utterance.onend = () => {
          if (mySpeakRun !== speakRunIdRef.current) return;
          if (idx + 1 < chunks.length) {
            window.setTimeout(() => speakChunk(idx + 1), 130);
          } else {
            onFinish();
          }
        };
        utterance.onerror = () => {
          if (mySpeakRun === speakRunIdRef.current) onFinish();
        };

        try {
          window.speechSynthesis.speak(utterance);
        } catch {
          onFinish();
        }
      };

      setIsSpeaking(true);
      isSpeakingRef.current = true;
      speakChunk(0);
    },
    [scheduleAutoListen, stopListening]
  );

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceStatus('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    stopListening();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setIsSpeaking(false);
    isSpeakingRef.current = false;
    setVoiceStatus(null);

    try {
      const recognition = new Ctor();
      recognition.lang = 'en-IN';
      recognition.continuous = false;
      recognition.interimResults = true;

      let finalTranscript = '';

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceStatus('Listening... speak your question');
      };

      recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const chunk = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalTranscript += chunk;
          } else {
            interim += chunk;
          }
        }
        setInput((finalTranscript + interim).trimStart());
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setHandsFree(false);
          setVoiceStatus('Microphone access blocked. Allow mic permission in browser settings.');
        } else if (event.error === 'no-speech') {
          setVoiceStatus('No speech detected. Tap the mic to try again.');
        } else if (event.error !== 'aborted') {
          setVoiceStatus(`Voice error: ${event.error}`);
        }
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setIsListening(false);
        const spoken = finalTranscript.trim();
        if (spoken) {
          setVoiceStatus(null);
          askQuestionRef.current(spoken);
        } else if (handsFreeRef.current && isOpenRef.current && !isLoadingRef.current && !isSpeakingRef.current) {
          scheduleAutoListen();
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceStatus('Could not start microphone.');
    }
  }, [scheduleAutoListen, stopListening]);

  startListeningRef.current = startListening;

  const revealAngel = useCallback(
    (runId: number) => {
      if (runId !== runIdRef.current) return;
      clearTimers();
      setIsSpeaking(false);
      isSpeakingRef.current = false;
      setIntroCaption(INTRO_GREETING);
      setIntroStage('transition');
      transitionTimerRef.current = window.setTimeout(() => {
        if (runId !== runIdRef.current) return;
        setIntroStage('angel');
        scheduleAutoListen();
      }, 950);
    },
    [clearTimers, scheduleAutoListen]
  );

  const playIntro = useCallback(() => {
    runIdRef.current += 1;
    const runId = runIdRef.current;
    clearTimers();
    stopListening();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();

    setIntroStage('agent');
    setIsSpeaking(true);
    isSpeakingRef.current = true;

    const words = INTRO_GREETING.split(' ');
    let index = 1;
    setIntroCaption(words[0] || '');
    const stepMs = Math.max(95, Math.floor(3800 / Math.max(words.length, 1)));
    captionTimerRef.current = window.setInterval(() => {
      if (runId !== runIdRef.current) return;
      index += 1;
      setIntroCaption(words.slice(0, index).join(' '));
      if (index >= words.length && captionTimerRef.current !== null) {
        window.clearInterval(captionTimerRef.current);
        captionTimerRef.current = null;
      }
    }, stepMs);

    let finished = false;
    const finishOnce = () => {
      if (finished || runId !== runIdRef.current) return;
      finished = true;
      revealAngel(runId);
    };

    fallbackTimerRef.current = window.setTimeout(finishOnce, 5000);

    if (autoVoiceRef.current && 'speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(INTRO_GREETING);
      const voice = window.speechSynthesis
        .getVoices()
        .find((item) => item.name === selectedVoiceRef.current);
      if (voice) utterance.voice = voice;
      utterance.rate = 1;
      utterance.pitch = 1.02;

      utterance.onstart = () => {
        if (runId !== runIdRef.current) return;
        if (fallbackTimerRef.current !== null) {
          window.clearTimeout(fallbackTimerRef.current);
        }
        fallbackTimerRef.current = window.setTimeout(finishOnce, 14000);
        setIsSpeaking(true);
        isSpeakingRef.current = true;
      };
      utterance.onend = finishOnce;
      utterance.onerror = finishOnce;

      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        // Fallback timer triggers angel arrival.
      }
    }
  }, [clearTimers, revealAngel, stopListening]);

  const askQuestion = useCallback(
    async (rawQuestion: string) => {
      const question = rawQuestion.trim();
      if (!question || isLoadingRef.current) return;

      stopListening();
      setVoiceStatus(null);
      const historySnapshot = messages.slice(-6).map((m) => ({
        role: m.role,
        content: m.content,
      }));
      setMessages((previous) => [
        ...previous,
        { id: crypto.randomUUID(), role: 'user', content: question },
      ]);
      setInput('');
      setIsLoading(true);
      isLoadingRef.current = true;

      let replyText = '';
      let replyCitations: Citation[] = [];

      // Tier 1: Live /api/jarvis (RAG + hosted Seira-V3 Mistral 7B QLoRA endpoint)
      try {
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 8000);
        const response = await fetch('/api/jarvis', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question, history: historySnapshot }),
          signal: controller.signal,
        }).finally(() => window.clearTimeout(timeoutId));
        const data = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(data?.error || `API ${response.status}`);
        }
        if (!data || typeof data.answer !== 'string' || !data.answer.trim()) {
          throw new Error('No answer returned');
        }

        replyText = data.answer;
        replyCitations = Array.isArray(data.citations) ? data.citations : [];
      } catch {
        // Tier 2: Direct ultra-fast Groq LLM (llama-3.3-70b-versatile) with SEIRA hybrid prompt + RAG context
        const activeGroqKey = (groqKey || '').trim();
        let groqSucceeded = false;

        if (activeGroqKey.startsWith('gsk_')) {
          const ragHint = answerFromLocalKnowledge(question);
          const messagesPayload = [
            { role: 'system', content: SEIRA_HYBRID_SYSTEM_PROMPT },
            ...(ragHint.citations.length > 0
              ? [{ role: 'system', content: `Relevant event context:\n${ragHint.answer}` }]
              : []),
            ...historySnapshot,
            { role: 'user', content: question },
          ];

          for (const modelName of ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant']) {
            try {
              const gRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${activeGroqKey}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  model: modelName,
                  messages: messagesPayload,
                  temperature: 0.55,
                  max_tokens: 320,
                }),
              });
              if (!gRes.ok) continue;
              const gData = await gRes.json();
              const content = gData?.choices?.[0]?.message?.content?.trim();
              if (content) {
                replyText = content;
                replyCitations = [
                  { source: `SEIRA Live LLM (${modelName})`, section: 'Hybrid RAG + Natural Chat' },
                  ...ragHint.citations,
                ];
                groqSucceeded = true;
                break;
              }
            } catch {
              // Try fallback model or local KB.
            }
          }
        }

        // Tier 3: Instant local English + Tanglish knowledge base fallback
        if (!groqSucceeded) {
          const fallback = answerFromLocalKnowledge(question);
          replyText = fallback.answer;
          replyCitations = [
            {
              source: activeGroqKey
                ? 'Local Fallback (Groq call failed — check key)'
                : 'Local Fallback (Click 🔑 icon above & paste free Groq gsk_... key for full LLM chat)',
              section: 'Offline Mode',
            },
            ...fallback.citations,
          ];
        }
      } finally {
        setIsLoading(false);
        isLoadingRef.current = false;
      }

      setMessages((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: replyText,
          citations: replyCitations,
        },
      ]);

      // Automatically speak every reply aloud (no Speak button click needed!).
      speakText(replyText);
    },
    [groqKey, messages, speakText, stopListening]
  );

  askQuestionRef.current = askQuestion;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const updateVoices = () => setVoices(window.speechSynthesis.getVoices());
    updateVoices();
    window.speechSynthesis.onvoiceschanged = updateVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  useEffect(() => {
    if (isOpen && !hasPlayedIntroRef.current) {
      hasPlayedIntroRef.current = true;
      playIntro();
    }
    if (!isOpen) {
      stopListening();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      setIsSpeaking(false);
      isSpeakingRef.current = false;
    }
  }, [isOpen, playIntro, stopListening]);

  useEffect(() => {
    return () => {
      clearTimers();
      stopListening();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, [clearTimers, stopListening]);

  const skipToAngel = () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    revealAngel(runIdRef.current);
  };

  const toggleVoiceOutput = () => {
    setAutoVoice((prev) => {
      const next = !prev;
      if (!next && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
        isSpeakingRef.current = false;
      }
      return next;
    });
  };

  const toggleMic = () => {
    if (isListening) {
      setHandsFree(false);
      stopListening();
      setVoiceStatus(null);
    } else {
      startListening();
    }
  };

  const toggleHandsFree = () => {
    if (!speechSupported) {
      setVoiceStatus('Voice assistant mic requires Chrome or Edge.');
      return;
    }
    setHandsFree((prev) => {
      const next = !prev;
      if (next) {
        if (!autoVoice) setAutoVoice(true);
        startListening();
      } else {
        stopListening();
        setVoiceStatus(null);
      }
      return next;
    });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void askQuestion(input);
  };

  const isAngelVisible = introStage === 'angel' || introStage === 'transition';

  return (
    <div className="fixed right-3 bottom-24 sm:right-4 sm:bottom-6 z-[60] flex flex-col items-end gap-3 pointer-events-none">
      <AnimatePresence>
        {isOpen && (
          <motion.section
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            className="pointer-events-auto w-[min(92vw,380px)] h-[min(78vh,625px)] flex flex-col overflow-hidden rounded-2xl border border-cyan-500/40 bg-slate-950/95 text-slate-100 shadow-2xl backdrop-blur-xl"
            aria-label="SEIRA voice assistant"
          >
            <header className="flex items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/80 px-3 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`h-9 w-9 shrink-0 overflow-hidden rounded-xl border bg-slate-950 transition-all duration-500 ${
                    isListening
                      ? 'border-rose-400 shadow-[0_0_16px_rgba(251,113,133,0.85)]'
                      : isSpeaking
                      ? isAngelVisible
                        ? 'border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.75)]'
                        : 'border-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.8)]'
                      : isAngelVisible
                      ? 'border-amber-400/60'
                      : 'border-cyan-400/50'
                  }`}
                >
                  <img
                    src={isAngelVisible ? ANGEL_GIF : AGENT_POSTER}
                    alt="SEIRA avatar"
                    className="h-full w-full object-cover object-center"
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">SEIRA</p>
                  <p
                    className={`flex items-center gap-1 text-[10px] ${
                      isListening
                        ? 'text-rose-300'
                        : isAngelVisible
                        ? 'text-amber-300'
                        : 'text-cyan-300'
                    }`}
                  >
                    <Sparkles className="h-3 w-3" />
                    {isListening
                      ? 'Listening...'
                      : introStage === 'agent'
                      ? isSpeaking
                        ? 'Agent speaking...'
                        : 'Agent ready'
                      : introStage === 'transition'
                      ? 'Summoning angel...'
                      : isSpeaking
                      ? 'Angel speaking...'
                      : handsFree
                      ? 'Voice assistant active'
                      : 'Angel online'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setDraftKey(groqKey);
                    setShowKeyInput((open) => !open);
                  }}
                  className={`rounded-lg p-1.5 transition-colors ${
                    groqKey.trim().startsWith('gsk_')
                      ? 'text-emerald-400 hover:bg-slate-800'
                      : 'text-amber-300 hover:bg-slate-800'
                  }`}
                  aria-label="Connect free Groq LLM API key"
                  title={
                    groqKey.trim().startsWith('gsk_')
                      ? 'Live Groq LLM connected (click to change key)'
                      : 'Connect free Groq API key (gsk_...) for live LLM chat'
                  }
                >
                  <KeyRound className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={toggleVoiceOutput}
                  className={`rounded-lg p-1.5 transition-colors ${
                    autoVoice
                      ? 'text-cyan-300 hover:bg-slate-800'
                      : 'text-slate-500 hover:bg-slate-800 hover:text-slate-300'
                  }`}
                  aria-label={autoVoice ? 'Mute automatic voice replies' : 'Enable automatic voice replies'}
                  title={autoVoice ? 'Auto-voice ON (click to mute)' : 'Auto-voice OFF (click to enable)'}
                >
                  {autoVoice ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={playIntro}
                  className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-cyan-300"
                  aria-label="Replay SEIRA intro"
                  title="Replay SEIRA intro"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <select
                  value={selectedVoice}
                  onChange={(event) => setSelectedVoice(event.target.value)}
                  className="max-w-[82px] rounded-lg border border-slate-700 bg-slate-900 px-1 py-1 text-[10px] text-slate-300"
                  aria-label="SEIRA voice"
                  title="Select SEIRA voice"
                >
                  <option value="">Auto (Tamil/IN)</option>
                  {voices.map((voice) => (
                    <option key={voice.name} value={voice.name}>
                      {voice.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                  aria-label="Close SEIRA chatbot"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </header>

            {showKeyInput && (
              <div className="border-b border-slate-800 bg-slate-900/95 px-3 py-2 flex flex-col gap-1.5">
                <p className="text-[10px] text-slate-300">
                  Paste your free Groq key (<code className="text-cyan-300">gsk_...</code> from{' '}
                  <a
                    href="https://console.groq.com/keys"
                    target="_blank"
                    rel="noreferrer"
                    className="underline text-cyan-300"
                  >
                    console.groq.com
                  </a>
                  ) — saved only in your browser:
                </p>
                <div className="flex items-center gap-1.5">
                  <input
                    type="password"
                    value={draftKey}
                    onChange={(e) => setDraftKey(e.target.value)}
                    placeholder="gsk_..."
                    className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setGroqKey(draftKey.trim());
                      setShowKeyInput(false);
                    }}
                    className="rounded-lg bg-cyan-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-cyan-400"
                  >
                    Save
                  </button>
                </div>
              </div>
            )}

            <div className="border-b border-slate-800/80 bg-slate-900/60 p-2.5">
              <div
                className={`relative h-[160px] w-full overflow-hidden rounded-xl border transition-all duration-700 ${
                  isListening
                    ? 'border-rose-400/70 shadow-[0_0_24px_rgba(251,113,133,0.35)]'
                    : isAngelVisible
                    ? 'border-amber-400/50 shadow-[0_0_24px_rgba(251,191,36,0.25)]'
                    : 'border-cyan-400/40 shadow-[0_0_20px_rgba(34,211,238,0.2)]'
                }`}
              >
                <video
                  src={AGENT_VIDEO}
                  poster={AGENT_POSTER}
                  autoPlay
                  muted
                  loop
                  playsInline
                  className={`absolute inset-0 h-full w-full object-cover transition-all duration-700 ${
                    isAngelVisible ? 'scale-90 opacity-0 blur-sm' : 'scale-100 opacity-100'
                  }`}
                />
                <img
                  src={ANGEL_GIF}
                  alt="SEIRA winged angel"
                  className={`absolute inset-0 h-full w-full object-cover transition-all duration-1000 ${
                    isAngelVisible
                      ? 'scale-100 opacity-100 blur-0'
                      : 'scale-110 opacity-0 blur-md'
                  }`}
                />
                <AnimatePresence>
                  {introStage === 'transition' && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: [0, 0.9, 0] }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.9 }}
                      className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,rgba(255,250,220,0.95)_0%,rgba(251,191,36,0.5)_45%,transparent_80%)]"
                    />
                  )}
                </AnimatePresence>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent px-2.5 py-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        isListening
                          ? 'bg-rose-400 shadow-[0_0_8px_#fb7185] animate-ping'
                          : isAngelVisible
                          ? 'bg-amber-300 shadow-[0_0_8px_#fcd34d]'
                          : 'bg-cyan-300 shadow-[0_0_8px_#67e8f9]'
                      } ${isSpeaking && !isListening ? 'animate-pulse' : ''}`}
                    />
                    <span className="text-[10px] font-bold tracking-wider text-white uppercase">
                      {isListening
                        ? 'Listening'
                        : introStage === 'agent'
                        ? 'SEIRA Agent'
                        : introStage === 'transition'
                        ? 'Summoning Angel'
                        : 'SEIRA Angel'}
                    </span>
                    {(isSpeaking || isListening) && (
                      <span className="ml-1 inline-flex items-end gap-[2px] h-3">
                        <span
                          className={`w-[2px] h-2 animate-bounce rounded ${
                            isListening ? 'bg-rose-300' : 'bg-cyan-300'
                          }`}
                        />
                        <span
                          className={`w-[2px] h-3 animate-bounce rounded ${
                            isListening ? 'bg-rose-400' : 'bg-amber-300'
                          }`}
                          style={{ animationDelay: '100ms' }}
                        />
                        <span
                          className={`w-[2px] h-1.5 animate-bounce rounded ${
                            isListening ? 'bg-rose-300' : 'bg-cyan-300'
                          }`}
                          style={{ animationDelay: '200ms' }}
                        />
                      </span>
                    )}
                  </div>
                  {introStage === 'agent' ? (
                    <button
                      type="button"
                      onClick={skipToAngel}
                      className="pointer-events-auto rounded-md border border-white/20 bg-slate-950/70 px-2 py-0.5 text-[10px] font-medium text-cyan-200 hover:bg-slate-900"
                    >
                      Show angel
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={toggleHandsFree}
                      className={`pointer-events-auto rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                        handsFree
                          ? 'border-rose-400/70 bg-rose-500/25 text-rose-100 hover:bg-rose-500/35'
                          : 'border-amber-300/40 bg-slate-950/75 text-amber-200 hover:bg-slate-900'
                      }`}
                    >
                      {handsFree ? 'Hands-free ON' : 'Voice mode'}
                    </button>
                  )}
                </div>
              </div>
              {introStage === 'agent' && (
                <p className="mt-1.5 text-[11px] leading-snug text-cyan-100/90" aria-live="polite">
                  {introCaption}
                </p>
              )}
              {voiceStatus && (
                <p className="mt-1 text-[10px] text-rose-200/90" aria-live="polite">
                  {voiceStatus}
                </p>
              )}
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-3">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${
                      message.role === 'user'
                        ? 'bg-cyan-600 text-white'
                        : 'bg-slate-900 text-slate-100 border border-slate-800'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{message.content}</p>
                    {message.role === 'assistant' && (
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => speakText(message.content, { force: true })}
                          className="inline-flex items-center gap-1 text-[10px] text-cyan-300 hover:text-cyan-200"
                          aria-label="Replay SEIRA answer aloud"
                        >
                          <Volume2 className="h-3.5 w-3.5" /> Replay
                        </button>
                        {isSpeaking && (
                          <button
                            type="button"
                            onClick={() => {
                              speakRunIdRef.current += 1;
                              if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                              setIsSpeaking(false);
                              isSpeakingRef.current = false;
                            }}
                            className="text-[10px] text-slate-400 hover:text-rose-300"
                          >
                            Stop
                          </button>
                        )}
                      </div>
                    )}
                    {message.citations && message.citations.length > 0 && (
                      <div className="mt-2 border-t border-slate-800 pt-2 text-[10px] text-slate-400">
                        <p className="mb-1 font-semibold text-slate-300">Sources:</p>
                        <ul className="space-y-1">
                          {message.citations.map((citation, index) => (
                            <li key={`${message.id}-citation-${index}`}>
                              {formatCitation(citation, index)}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="rounded-2xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-cyan-300">
                    SEIRA is thinking...
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={handleSubmit} className="border-t border-slate-800 bg-slate-900/80 p-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleMic}
                  className={`rounded-xl p-2 transition-all ${
                    isListening
                      ? 'bg-rose-500 text-white shadow-[0_0_16px_rgba(244,63,94,0.7)] animate-pulse'
                      : 'border border-slate-700 bg-slate-950 text-cyan-300 hover:border-cyan-400 hover:text-cyan-200'
                  }`}
                  aria-label={isListening ? 'Stop listening' : 'Speak your question'}
                  title={
                    speechSupported
                      ? isListening
                        ? 'Stop listening'
                        : 'Speak your question'
                      : 'Voice input requires Chrome or Edge'
                  }
                >
                  {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
                <input
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  placeholder={isListening ? 'Listening...' : 'Ask or tap mic to speak...'}
                  className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  aria-label="SEIRA question"
                />
                <button
                  type="submit"
                  disabled={isLoading || !input.trim()}
                  className="rounded-xl bg-cyan-500 p-2 text-black transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label="Send SEIRA question"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        className={`pointer-events-auto relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-2 bg-gradient-to-br from-cyan-500 via-blue-600 to-purple-600 text-white ${
          isListening
            ? 'border-rose-400 shadow-[0_0_28px_rgba(244,63,94,0.65)]'
            : isAngelVisible
            ? 'border-amber-300/80 shadow-[0_0_28px_rgba(251,191,36,0.5)]'
            : 'border-cyan-400/70 shadow-[0_0_28px_rgba(34,211,238,0.45)]'
        }`}
        aria-label={isOpen ? 'Close SEIRA chatbot' : 'Open SEIRA chatbot'}
        title="Open SEIRA voice assistant"
      >
        <span className="absolute inset-0 animate-ping rounded-full bg-cyan-400/20" />
        {isOpen ? (
          <X className="relative h-6 w-6" />
        ) : (
          <img
            src={isAngelVisible ? ANGEL_GIF : AGENT_POSTER}
            alt="SEIRA"
            className="relative h-full w-full rounded-full object-cover object-center"
          />
        )}
      </motion.button>
    </div>
  );
}
