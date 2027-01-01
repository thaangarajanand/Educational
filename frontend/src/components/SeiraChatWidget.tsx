import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Heart,
  KeyRound,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  RotateCcw,
  Send,
  Smartphone,
  Smile,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { answerFromLocalKnowledge } from '../data/seiraKnowledge';
import {
  isNativeApp,
  nativeSpeak,
  nativeStartListening,
  nativeStopListening,
  nativeStopSpeaking,
} from '../lib/nativeVoice';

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
type AvatarViewMode = 'transform' | 'angel' | 'animal';
type EmotionKind = 'neutral' | 'laugh' | 'hearts' | 'wink-kiss';

function detectEmotion(userText: string, assistantText = ''): EmotionKind {
  const combined = `${userText} ${assistantText}`.toLowerCase();
  const userLower = userText.toLowerCase();

  // 1) Grand Finale: 120 finalists / wink & final kiss
  if (
    /\b(120\s*finalists?|top\s*120|finalists?|grand\s*finale|final\s*kiss|wink|kiss|champion(?:s|ship)?)\b/i.test(
      combined
    ) ||
    /[💋😘😉]/.test(combined)
  ) {
    return 'wink-kiss';
  }

  // 2) Fun / Joke -> Laugh!
  if (
    /\b(laugh|funny|joke|jokes|haha+|hehe+|hoho+|lol+|lmao|comedy|hilarious|silly|funniest|make\s+me\s+smile)\b/i.test(
      combined
    ) ||
    /[😂🤣😄😆😹]/.test(combined)
  ) {
    return 'laugh';
  }

  // 3) Stage win / qualification appreciation -> Hearts!
  const isNeutralQuestion =
    /\b(what\s+is|how\s+much|evlo|when\s+is|rule|fee|refund)\b/i.test(userLower) &&
    !/\b(i\s+won|we\s+won|passed|cleared|qualified|selected|congrat)\b/i.test(userLower);

  if (
    !isNeutralQuestion &&
    (/\b(i\s+won|we\s+won|won\s+stage|winner!|passed\s+stage|cleared\s+stage|cleared|qualified|got\s+selected|selected\s+for|congrats|congratulations|proud\s+of\s+you|hurray|bravo|kudos|awesome\s+job|great\s+job|well\s+done|love\s+you|thank\s+you\s+so\s+much)\b/i.test(
      combined
    ) ||
      /[❤️💖💕💗🥰🎉🏆]/.test(combined))
  ) {
    return 'hearts';
  }

  return 'neutral';
}

const HEARTS_CONFIG = [
  { id: 1, left: '10%', size: 22, delay: 0, dur: 2.3, color: 'text-rose-400' },
  { id: 2, left: '22%', size: 16, delay: 0.2, dur: 2.0, color: 'text-pink-400' },
  { id: 3, left: '34%', size: 28, delay: 0.1, dur: 2.6, color: 'text-red-400' },
  { id: 4, left: '46%', size: 18, delay: 0.35, dur: 2.1, color: 'text-amber-300' },
  { id: 5, left: '58%', size: 26, delay: 0.15, dur: 2.5, color: 'text-rose-300' },
  { id: 6, left: '70%', size: 20, delay: 0.4, dur: 2.2, color: 'text-pink-300' },
  { id: 7, left: '82%', size: 24, delay: 0.05, dur: 2.4, color: 'text-rose-400' },
  { id: 8, left: '90%', size: 16, delay: 0.3, dur: 2.0, color: 'text-red-300' },
  { id: 9, left: '16%', size: 18, delay: 0.55, dur: 2.3, color: 'text-pink-500' },
  { id: 10, left: '40%', size: 24, delay: 0.65, dur: 2.5, color: 'text-rose-500' },
  { id: 11, left: '64%', size: 17, delay: 0.5, dur: 2.1, color: 'text-amber-400' },
  { id: 12, left: '76%', size: 27, delay: 0.7, dur: 2.6, color: 'text-rose-400' },
];

const SPARKLES_CONFIG = [
  { id: 1, left: '18%', top: '24%', delay: 0 },
  { id: 2, left: '78%', top: '20%', delay: 0.15 },
  { id: 3, left: '28%', top: '60%', delay: 0.3 },
  { id: 4, left: '72%', top: '58%', delay: 0.45 },
  { id: 5, left: '50%', top: '16%', delay: 0.25 },
  { id: 6, left: '88%', top: '42%', delay: 0.35 },
];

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
const TRANSFORM_VIDEO = '/seira-transform.mp4';
const SUPER_ANIMAL_HD = '/seira-super-animal.webp';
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
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: string }>;
  } | null>(null);
  const [draftKey, setDraftKey] = useState('');
  const [introStage, setIntroStage] = useState<IntroStage>('angel');
  const [introCaption, setIntroCaption] = useState(INTRO_GREETING);
  const [avatarView, setAvatarView] = useState<AvatarViewMode>('transform');
  const [isExpanded, setIsExpanded] = useState(false);
  const [videoMuted, setVideoMuted] = useState(true);
  const [emotion, setEmotion] = useState<EmotionKind>('neutral');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [handsFree, setHandsFree] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const transformVideoRef = useRef<HTMLVideoElement>(null);
  const emotionTimerRef = useRef<number | null>(null);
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
  const emotionRef = useRef<EmotionKind>(emotion);

  isOpenRef.current = isOpen;
  isLoadingRef.current = isLoading;
  isSpeakingRef.current = isSpeaking;
  handsFreeRef.current = handsFree;
  autoVoiceRef.current = autoVoice;
  selectedVoiceRef.current = selectedVoice;
  emotionRef.current = emotion;

  const nativeMode = isNativeApp();
  const speechSupported = nativeMode || Boolean(getSpeechRecognitionCtor());

  useEffect(() => {
    if (typeof window === 'undefined' || nativeMode) return;
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredInstallPrompt(
        event as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: string }>;
        }
      );
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, [nativeMode]);

  const handleInstallApp = async () => {
    if (deferredInstallPrompt) {
      try {
        await deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        setDeferredInstallPrompt(null);
        setShowInstallGuide(false);
        return;
      } catch {
        // Fallback to showing instructions panel
      }
    }
    setShowInstallGuide((open) => !open);
  };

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
    if (emotionTimerRef.current !== null) {
      window.clearTimeout(emotionTimerRef.current);
      emotionTimerRef.current = null;
    }
  }, []);

  const triggerEmotion = useCallback((kind: EmotionKind, durationMs = 5200) => {
    if (emotionTimerRef.current !== null) {
      window.clearTimeout(emotionTimerRef.current);
      emotionTimerRef.current = null;
    }
    setEmotion(kind);
    emotionRef.current = kind;
    if (kind !== 'neutral') {
      emotionTimerRef.current = window.setTimeout(() => {
        setEmotion('neutral');
        emotionRef.current = 'neutral';
        emotionTimerRef.current = null;
      }, durationMs);
    }
  }, []);

  const stopListening = useCallback(() => {
    if (restartListenTimerRef.current !== null) {
      window.clearTimeout(restartListenTimerRef.current);
      restartListenTimerRef.current = null;
    }
    if (isNativeApp()) {
      void nativeStopListening();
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

  const askQuestionRef = useRef<(q: string) => void>(() => { });
  const startListeningRef = useRef<() => void>(() => { });

  const scheduleAutoListen = useCallback(() => {
    if (restartListenTimerRef.current !== null) {
      window.clearTimeout(restartListenTimerRef.current);
      restartListenTimerRef.current = null;
    }
    if (!handsFreeRef.current || !isOpenRef.current || isLoadingRef.current || isSpeakingRef.current) {
      return;
    }
    const delayMs = isNativeApp() ? 900 : 400;
    restartListenTimerRef.current = window.setTimeout(() => {
      if (handsFreeRef.current && isOpenRef.current && !isLoadingRef.current && !isSpeakingRef.current) {
        startListeningRef.current();
      }
    }, delayMs);
  }, []);

  const speakText = useCallback(
    (text: string, { force = false, afterSpeak }: { force?: boolean; afterSpeak?: () => void } = {}) => {
      const native = isNativeApp();
      if ((!autoVoiceRef.current && !force) || (!native && !('speechSynthesis' in window))) {
        afterSpeak?.();
        scheduleAutoListen();
        return;
      }

      stopListening();
      speakRunIdRef.current += 1;
      const mySpeakRun = speakRunIdRef.current;
      if (native) {
        void nativeStopSpeaking();
      } else if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      const cleaned = cleanTextForSpeech(text);
      if (!cleaned) {
        afterSpeak?.();
        scheduleAutoListen();
        return;
      }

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

      const curEmotion = emotionRef.current;
      const activePitchBase =
        curEmotion === 'laugh'
          ? 1.14
          : curEmotion === 'hearts'
            ? 1.09
            : curEmotion === 'wink-kiss'
              ? 1.08
              : 1.03;
      const activeRate = curEmotion === 'laugh' ? 1.02 : 0.94;

      // Native Android / iOS TTS engine (reliable inside APK & iOS WebViews)
      if (native) {
        setIsSpeaking(true);
        isSpeakingRef.current = true;
        void (async () => {
          try {
            for (let i = 0; i < chunks.length; i += 1) {
              if (mySpeakRun !== speakRunIdRef.current || !isOpenRef.current) break;
              const lang = containsTamilScript(chunks[i]) ? 'ta-IN' : 'en-IN';
              const pitch = i === 0 ? activePitchBase : Math.max(0.98, activePitchBase - 0.04);
              await nativeSpeak(chunks[i], { lang, rate: activeRate, pitch });
            }
          } finally {
            if (mySpeakRun === speakRunIdRef.current) onFinish();
          }
        })();
        return;
      }

      const availableVoices = window.speechSynthesis.getVoices();
      const chosenVoice = pickBestHumanVoice(availableVoices, selectedVoiceRef.current, cleaned);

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
        utterance.rate = activeRate;
        utterance.pitch = idx === 0 ? activePitchBase : Math.max(0.98, activePitchBase - 0.04);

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
    // Native Android / iOS Speech Recognition plugin (fixes hands-free inside APK & iOS!)
    if (isNativeApp()) {
      stopListening();
      void nativeStopSpeaking();
      setIsSpeaking(false);
      isSpeakingRef.current = false;
      setVoiceStatus(null);

      let heardFinal = '';
      void nativeStartListening({
        language: 'en-IN',
        onStart: () => {
          setIsListening(true);
          setVoiceStatus('Listening... speak your question');
        },
        onInterim: (text) => {
          setInput(text);
        },
        onFinal: (text) => {
          heardFinal = text;
          setInput(text);
        },
        onError: (msg) => {
          setVoiceStatus(msg);
          if (/denied|not installed|disabled/i.test(msg)) {
            setHandsFree(false);
            handsFreeRef.current = false;
          }
        },
        onEnd: (hadSpeech) => {
          setIsListening(false);
          const spoken = heardFinal.trim();
          if (hadSpeech && spoken) {
            setVoiceStatus(null);
            askQuestionRef.current(spoken);
          } else if (handsFreeRef.current && isOpenRef.current && !isLoadingRef.current && !isSpeakingRef.current) {
            setVoiceStatus('Hands-free listening...');
            scheduleAutoListen();
          }
        },
      });
      return;
    }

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

    setAvatarView('transform');
    setEmotion('neutral');
    emotionRef.current = 'neutral';
    setIntroStage('angel');
    setIsSpeaking(true);
    isSpeakingRef.current = true;
    if (transformVideoRef.current) {
      transformVideoRef.current.currentTime = 0;
      void transformVideoRef.current.play().catch(() => { });
    }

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

    if (autoVoiceRef.current && isNativeApp()) {
      void (async () => {
        try {
          await nativeSpeak(INTRO_GREETING, { lang: 'en-IN', rate: 0.96, pitch: 1.03 });
        } finally {
          finishOnce();
        }
      })();
      return;
    }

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

      // Tier 1: Live /api/jarvis (uses full domain inside Android/iOS Capacitor app)
      try {
        const isNativeApp = Boolean(
          typeof window !== 'undefined' &&
            (
              window as unknown as {
                Capacitor?: { isNativePlatform?: () => boolean };
              }
            ).Capacitor?.isNativePlatform?.()
        );
        const apiEndpoint = isNativeApp
          ? 'https://www.saieliteindia.info/api/jarvis'
          : '/api/jarvis';
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 16000);
        const response = await fetch(apiEndpoint, {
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

          for (const modelName of [
            'openai/gpt-oss-120b',
            'openai/gpt-oss-20b',
            'llama-3.3-70b-versatile',
            'llama-3.1-8b-instant',
          ]) {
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

      // Trigger reactive emotion animation (laugh / stage win hearts / 120 finalist wink & kiss)
      const detectedEmotion = detectEmotion(question, replyText);
      if (detectedEmotion !== 'neutral') {
        triggerEmotion(detectedEmotion, detectedEmotion === 'wink-kiss' ? 6800 : 5600);
      }

      // Automatically speak every reply aloud (opens SEIRA's animated mouth only while speaking!).
      speakText(replyText);
    },
    [groqKey, messages, speakText, stopListening, triggerEmotion]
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
      void nativeStopSpeaking();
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
      if (!next) {
        void nativeStopSpeaking();
        if ('speechSynthesis' in window) window.speechSynthesis.cancel();
        setIsSpeaking(false);
        isSpeakingRef.current = false;
      }
      return next;
    });
  };

  const toggleMic = () => {
    if (isListening) {
      handsFreeRef.current = false;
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
    const next = !handsFreeRef.current;
    // Update refs synchronously BEFORE starting listener so hands-free loops reliably!
    handsFreeRef.current = next;
    setHandsFree(next);
    if (next) {
      autoVoiceRef.current = true;
      setAutoVoice(true);
      setVoiceStatus('Hands-free ON — speak anytime...');
      startListening();
    } else {
      stopListening();
      setVoiceStatus(null);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void askQuestion(input);
  };

  const isAngelVisible = introStage === 'angel' || introStage === 'transition';

  return (
    <div className="fixed right-2 bottom-20 sm:right-4 sm:bottom-5 z-[60] flex flex-col items-end gap-3 pointer-events-none">
      <AnimatePresence>
        {isOpen && (
          <motion.section
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.25 }}
            className={`pointer-events-auto flex flex-col overflow-hidden rounded-2xl border border-cyan-500/40 bg-slate-950/95 text-slate-100 shadow-2xl backdrop-blur-xl transition-all duration-300 ${isExpanded
                ? 'w-[min(96vw,900px)] h-[min(93vh,830px)]'
                : 'w-[min(94vw,470px)] h-[min(86vh,725px)]'
              }`}
            aria-label="SEIRA voice assistant"
          >
            <header className="flex items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/80 px-3 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`h-10 w-10 shrink-0 overflow-hidden rounded-xl border bg-slate-950 transition-all duration-500 ${isListening
                      ? 'border-rose-400 shadow-[0_0_16px_rgba(251,113,133,0.85)]'
                      : emotion === 'hearts'
                        ? 'border-pink-400 shadow-[0_0_18px_rgba(244,114,182,0.85)]'
                        : emotion === 'wink-kiss'
                          ? 'border-fuchsia-400 shadow-[0_0_18px_rgba(232,121,249,0.85)]'
                          : emotion === 'laugh'
                            ? 'border-yellow-300 shadow-[0_0_18px_rgba(253,224,71,0.85)]'
                            : isSpeaking
                              ? 'border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.8)]'
                              : 'border-amber-400/60'
                    }`}
                >
                  <img
                    src={avatarView === 'animal' ? SUPER_ANIMAL_HD : ANGEL_GIF}
                    alt="SEIRA avatar"
                    className="h-full w-full object-cover object-center"
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">SEIRA HD</p>
                  <p
                    className={`flex items-center gap-1 text-[10px] ${isListening
                        ? 'text-rose-300'
                        : emotion === 'hearts'
                          ? 'text-pink-300'
                          : emotion === 'wink-kiss'
                            ? 'text-fuchsia-300'
                            : emotion === 'laugh'
                              ? 'text-yellow-300'
                              : 'text-amber-300'
                      }`}
                  >
                    <Sparkles className="h-3 w-3" />
                    {isListening
                      ? 'Listening...'
                      : emotion === 'hearts'
                        ? 'Stage Winner! ❤️'
                        : emotion === 'wink-kiss'
                          ? 'Top 120 Finalists 😉💋'
                          : emotion === 'laugh'
                            ? 'Laughing! 😄'
                            : isSpeaking
                              ? 'Speaking (mouth active)...'
                              : handsFree
                                ? 'Voice assistant active'
                                : 'Angel ↔ Super Animal'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setIsExpanded((prev) => !prev)}
                  className="rounded-lg p-1.5 text-cyan-300 hover:bg-slate-800 hover:text-cyan-200"
                  aria-label={isExpanded ? 'Compact view' : 'Expand HD Cinema view'}
                  title={isExpanded ? 'Exit HD Cinema view' : 'Expand HD Cinema view'}
                >
                  {isExpanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                </button>
                {!nativeMode && (
                  <button
                    type="button"
                    onClick={() => void handleInstallApp()}
                    className="rounded-lg p-1.5 text-emerald-300 hover:bg-slate-800 hover:text-emerald-200"
                    aria-label="Install SEIRA App on Android or iPhone"
                    title="Install SEIRA App (Android / iOS)"
                  >
                    <Smartphone className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setDraftKey(groqKey);
                    setShowKeyInput((open) => !open);
                  }}
                  className={`rounded-lg p-1.5 transition-colors ${groqKey.trim().startsWith('gsk_')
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
                  className={`rounded-lg p-1.5 transition-colors ${autoVoice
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

            {showInstallGuide && !nativeMode && (
              <div className="border-b border-emerald-500/30 bg-slate-900/95 px-3 py-2 text-[11px] leading-snug text-slate-200">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <p className="font-bold text-emerald-300">Install SEIRA App — Sai Elite India (R)</p>
                    <p>
                      <strong className="text-white">Android (Chrome):</strong> Tap menu (⋮) →{' '}
                      <span className="text-cyan-300">Install app / Add to Home screen</span>.
                    </p>
                    <p>
                      <strong className="text-white">iPhone / iPad (Safari):</strong> Tap{' '}
                      <span className="text-cyan-300">Share (□↑) → Add to Home Screen</span>.
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Official Google Play &amp; Apple App Store listings launching soon under Sai Elite India (R).{' '}
                      <a href="/privacy" target="_blank" rel="noreferrer" className="underline text-cyan-300">
                        Privacy Policy
                      </a>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowInstallGuide(false)}
                    className="rounded p-0.5 text-slate-400 hover:text-white"
                    aria-label="Close install guide"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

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
              <motion.div
                animate={
                  emotion === 'laugh'
                    ? { y: [0, -5, 0, -4, 0], rotate: [0, -1, 1, -0.6, 0] }
                    : isSpeaking
                      ? { scale: [1, 1.012, 1] }
                      : { y: 0, rotate: 0, scale: 1 }
                }
                transition={
                  emotion === 'laugh'
                    ? { duration: 0.65, repeat: Infinity, ease: 'easeInOut' }
                    : isSpeaking
                      ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut' }
                      : { duration: 0.3 }
                }
                className={`relative w-full overflow-hidden rounded-xl border bg-slate-950 transition-all duration-500 ${isExpanded ? 'h-[min(46vh,440px)]' : 'h-[248px]'
                  } ${isListening
                    ? 'border-rose-400/80 shadow-[0_0_28px_rgba(251,113,133,0.45)]'
                    : emotion === 'hearts'
                      ? 'border-pink-400/85 shadow-[0_0_32px_rgba(244,114,182,0.55)]'
                      : emotion === 'wink-kiss'
                        ? 'border-fuchsia-400/85 shadow-[0_0_34px_rgba(232,121,249,0.55)]'
                        : emotion === 'laugh'
                          ? 'border-yellow-300/85 shadow-[0_0_32px_rgba(253,224,71,0.5)]'
                          : isSpeaking
                            ? 'border-amber-300/80 shadow-[0_0_28px_rgba(251,191,36,0.4)]'
                            : 'border-amber-400/45 shadow-[0_0_22px_rgba(251,191,36,0.22)]'
                  }`}
              >
                {/* Layer 1: Repeating 1280x720 HD Angel <-> Super Animal Transformation Video */}
                <video
                  ref={transformVideoRef}
                  src={TRANSFORM_VIDEO}
                  poster={SUPER_ANIMAL_HD}
                  autoPlay
                  muted={videoMuted}
                  loop
                  playsInline
                  controlsList="nodownload noplaybackrate"
                  disablePictureInPicture
                  draggable={false}
                  onContextMenu={(e) => e.preventDefault()}
                  className={`absolute inset-0 h-full w-full select-none object-cover transition-all duration-700 ${avatarView === 'transform'
                      ? 'scale-100 opacity-100'
                      : 'scale-95 opacity-0 pointer-events-none'
                    }`}
                />

                {/* Layer 2: Winged Golden Angel GIF */}
                <img
                  src={ANGEL_GIF}
                  alt="SEIRA winged angel"
                  draggable={false}
                  onContextMenu={(e) => e.preventDefault()}
                  className={`absolute inset-0 h-full w-full select-none object-cover transition-all duration-700 ${avatarView === 'angel'
                      ? 'scale-100 opacity-100'
                      : 'scale-105 opacity-0 pointer-events-none'
                    }`}
                />

                {/* Layer 3: Full 4-Megapixel (2238x1792) Super Animal HD Portrait */}
                <img
                  src={SUPER_ANIMAL_HD}
                  alt="SEIRA Super Animal 4MP HD"
                  draggable={false}
                  onContextMenu={(e) => e.preventDefault()}
                  className={`absolute inset-0 h-full w-full select-none object-cover transition-all duration-700 ${avatarView === 'animal'
                      ? 'scale-100 opacity-100'
                      : 'scale-105 opacity-0 pointer-events-none'
                    }`}
                />

                {/* Speaking-Only Ambient Aura (strictly off when idle) */}
                {isSpeaking && (
                  <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_bottom,rgba(251,191,36,0.24)_0%,transparent_65%)]" />
                )}

                {/* Emotion Layer A: Stage Win Floating Hearts Burst */}
                <AnimatePresence>
                  {emotion === 'hearts' && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="pointer-events-none absolute inset-0 overflow-hidden"
                    >
                      {HEARTS_CONFIG.map((h) => (
                        <motion.span
                          key={h.id}
                          initial={{ y: 20, opacity: 0, scale: 0.6 }}
                          animate={{
                            y: isExpanded ? -440 : -260,
                            opacity: [0, 1, 1, 0],
                            scale: [0.6, 1.2, 1, 0.7],
                            x: [0, h.id % 2 === 0 ? 18 : -18, h.id % 2 === 0 ? -12 : 12],
                          }}
                          transition={{
                            duration: h.dur,
                            delay: h.delay,
                            repeat: Infinity,
                            ease: 'easeOut',
                          }}
                          style={{ left: h.left, bottom: 16 }}
                          className={`absolute ${h.color} drop-shadow-[0_0_10px_rgba(251,113,133,0.9)]`}
                        >
                          <Heart style={{ width: h.size, height: h.size }} className="fill-current" />
                        </motion.span>
                      ))}
                      <div className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full border border-pink-300/80 bg-rose-950/85 px-3.5 py-1 text-xs font-extrabold tracking-wide text-pink-100 shadow-lg whitespace-nowrap">
                        🎉 Stage Winner! Proud of You ❤️
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Emotion Layer B: Laughing Sparkles & Joy Badge */}
                <AnimatePresence>
                  {emotion === 'laugh' && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="pointer-events-none absolute inset-0 overflow-hidden"
                    >
                      {SPARKLES_CONFIG.map((s) => (
                        <motion.span
                          key={s.id}
                          animate={{ scale: [0.6, 1.35, 0.6], opacity: [0.3, 1, 0.3], rotate: [0, 25, 0] }}
                          transition={{ duration: 0.7, delay: s.delay, repeat: Infinity }}
                          style={{ left: s.left, top: s.top }}
                          className="absolute text-xl drop-shadow-[0_0_10px_rgba(253,224,71,0.95)]"
                        >
                          ✨
                        </motion.span>
                      ))}
                      <div className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full border border-yellow-300/80 bg-amber-950/85 px-3.5 py-1 text-xs font-extrabold text-yellow-100 shadow-lg whitespace-nowrap">
                        😄 Ha ha ha! That&apos;s fun!
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Emotion Layer C: Top 120 Finalists Wink + Flying Kiss */}
                <AnimatePresence>
                  {emotion === 'wink-kiss' && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="pointer-events-none absolute inset-0 overflow-hidden bg-gradient-to-t from-fuchsia-950/40 via-transparent to-amber-950/20"
                    >
                      {/* Animated Wink Badge */}
                      <motion.div
                        initial={{ scale: 0.6, opacity: 0 }}
                        animate={{ scale: [0.9, 1.12, 1], opacity: 1 }}
                        transition={{ duration: 0.45 }}
                        className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full border border-fuchsia-300/90 bg-fuchsia-950/90 px-4 py-1 text-xs font-extrabold tracking-wide text-fuchsia-100 shadow-[0_0_24px_rgba(232,121,249,0.75)] whitespace-nowrap"
                      >
                        🏆 Top 120 Finalists! 😉💋
                      </motion.div>

                      {/* Giant Playful Wink & Kiss Avatar Pulse */}
                      <motion.div
                        initial={{ scale: 0.4, opacity: 0, rotate: -10 }}
                        animate={{ scale: [0.8, 1.15, 1], opacity: [0, 1, 1], rotate: [-8, 6, -4] }}
                        transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 1.1 }}
                        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                      >
                        <div className="flex items-center gap-3 rounded-full border border-fuchsia-200/70 bg-slate-950/75 px-5 py-2 backdrop-blur-md shadow-[0_0_32px_rgba(232,121,249,0.6)]">
                          <span className="text-3xl sm:text-4xl">😉</span>
                          <span className="text-3xl sm:text-4xl">💋</span>
                        </div>
                      </motion.div>

                      {/* Flying Blown Kiss Arc */}
                      <motion.span
                        initial={{ x: 0, y: 0, scale: 0.5, opacity: 0 }}
                        animate={{
                          x: [0, 60, 130],
                          y: [0, -35, -75],
                          scale: [0.5, 1.45, 0.9],
                          opacity: [0, 1, 0],
                        }}
                        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
                        className="absolute left-1/2 top-1/2 text-4xl drop-shadow-[0_0_16px_rgba(244,114,182,0.95)]"
                      >
                        💋
                      </motion.span>
                      <motion.span
                        initial={{ x: 0, y: 0, scale: 0.4, opacity: 0 }}
                        animate={{
                          x: [0, -55, -115],
                          y: [0, -40, -90],
                          scale: [0.4, 1.25, 0.7],
                          opacity: [0, 1, 0],
                        }}
                        transition={{ duration: 1.9, delay: 0.35, repeat: Infinity, ease: 'easeOut' }}
                        className="absolute left-1/2 top-1/2 text-2xl drop-shadow-[0_0_12px_rgba(251,113,133,0.95)]"
                      >
                        💖
                      </motion.span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Top-right Video Sound Button (plays transformation video audio if unmuted) */}
                {avatarView === 'transform' && (
                  <button
                    type="button"
                    onClick={() => setVideoMuted((m) => !m)}
                    className="pointer-events-auto absolute right-2 top-2 inline-flex items-center gap-1 rounded-full border border-white/25 bg-slate-950/75 px-2 py-0.5 text-[10px] font-semibold text-amber-100 backdrop-blur-sm hover:bg-slate-900"
                    title={videoMuted ? 'Unmute transformation video sound' : 'Mute transformation video sound'}
                  >
                    {videoMuted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3 text-amber-300" />}
                    {videoMuted ? 'Video Audio' : 'Sound ON'}
                  </button>
                )}

                {/* Reactive Mouth / Lip-Sync Bar (OPENS ONLY WHEN SEIRA SPEAKS, closes when silent!) */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-slate-950/95 via-slate-950/65 to-transparent px-2.5 py-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`h-2 w-2 rounded-full ${isListening
                          ? 'bg-rose-400 shadow-[0_0_8px_#fb7185] animate-ping'
                          : isSpeaking
                            ? 'bg-amber-300 shadow-[0_0_10px_#fcd34d] animate-pulse'
                            : 'bg-cyan-300 shadow-[0_0_8px_#67e8f9]'
                        }`}
                    />
                    <span className="text-[10px] font-bold tracking-wider text-white uppercase">
                      {isListening
                        ? 'Listening'
                        : avatarView === 'transform'
                          ? 'HD Loop'
                          : avatarView === 'angel'
                            ? 'SEIRA Angel'
                            : 'Super Animal 4MP'}
                    </span>
                  </div>

                  {/* Centered Animated Mouth (closed thin line when silent, opens when chatting/speaking!) */}
                  <div
                    className={`flex items-center justify-center rounded-full border px-3 py-1 transition-all duration-200 ${isSpeaking
                        ? emotion === 'laugh'
                          ? 'border-yellow-300/90 bg-amber-950/80 shadow-[0_0_14px_rgba(253,224,71,0.75)]'
                          : 'border-amber-300/80 bg-slate-950/85 shadow-[0_0_14px_rgba(251,191,36,0.65)]'
                        : 'border-white/15 bg-slate-950/65'
                      }`}
                    title={isSpeaking ? 'Speaking — mouth animated' : 'Idle — mouth closed'}
                  >
                    {isSpeaking ? (
                      <div className="flex items-center gap-[3px] h-4">
                        {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
                          <motion.span
                            key={idx}
                            animate={{
                              height:
                                emotion === 'laugh'
                                  ? [6, 15, 4, 16, 6]
                                  : [4, idx % 2 === 0 ? 15 : 11, 5, idx === 3 ? 16 : 9, 4],
                            }}
                            transition={{
                              duration: emotion === 'laugh' ? 0.34 : 0.45,
                              delay: idx * 0.05,
                              repeat: Infinity,
                              ease: 'easeInOut',
                            }}
                            className={`w-[3px] rounded-full ${emotion === 'laugh'
                                ? 'bg-yellow-300'
                                : emotion === 'hearts'
                                  ? 'bg-pink-300'
                                  : emotion === 'wink-kiss'
                                    ? 'bg-fuchsia-300'
                                    : idx === 3
                                      ? 'bg-amber-300'
                                      : 'bg-cyan-300'
                              }`}
                          />
                        ))}
                      </div>
                    ) : (
                      <span className="h-[2px] w-10 rounded-full bg-slate-400/70" />
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={toggleHandsFree}
                    className={`pointer-events-auto rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors ${handsFree
                        ? 'border-rose-400/70 bg-rose-500/25 text-rose-100 hover:bg-rose-500/35'
                        : 'border-amber-300/40 bg-slate-950/75 text-amber-200 hover:bg-slate-900'
                      }`}
                  >
                    {handsFree ? 'Hands-free ON' : 'Voice mode'}
                  </button>
                </div>
              </motion.div>

              {/* View & Live Emotion Demo Controls */}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-1">
                <div className="flex items-center gap-1">
                  {(['transform', 'angel', 'animal'] as AvatarViewMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setAvatarView(mode)}
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition-colors ${avatarView === mode
                          ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/60'
                          : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
                        }`}
                    >
                      {mode === 'transform' ? 'Loop Transform' : mode === 'angel' ? 'Angel' : 'Super Animal'}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      triggerEmotion('laugh', 4200);
                      speakText('Ha ha ha! That is so funny! I love chatting with you!', { force: true });
                    }}
                    className="inline-flex items-center gap-0.5 rounded-md border border-yellow-400/40 bg-yellow-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-yellow-200 hover:bg-yellow-500/25"
                    title="Preview laugh reaction"
                  >
                    <Smile className="h-3 w-3" /> Laugh
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerEmotion('hearts', 4800);
                      speakText('Congratulations! You won this stage! I am so proud of you!', { force: true });
                    }}
                    className="inline-flex items-center gap-0.5 rounded-md border border-pink-400/40 bg-pink-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-pink-200 hover:bg-pink-500/25"
                    title="Preview stage-win hearts"
                  >
                    <Heart className="h-3 w-3" /> Hearts
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerEmotion('wink-kiss', 5500);
                      speakText('Congratulations to our Top 120 Finalists! Sending you a big wink and final kiss!', {
                        force: true,
                      });
                    }}
                    className="inline-flex items-center gap-0.5 rounded-md border border-fuchsia-400/40 bg-fuchsia-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-fuchsia-200 hover:bg-fuchsia-500/25"
                    title="Preview Top 120 Finalists wink & kiss"
                  >
                    😉💋 Kiss
                  </button>
                </div>
              </div>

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
                    className={`max-w-[88%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${message.role === 'user'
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
                              void nativeStopSpeaking();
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
                  className={`rounded-xl p-2 transition-all ${isListening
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
        className={`pointer-events-auto relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-2 bg-gradient-to-br from-cyan-500 via-blue-600 to-purple-600 text-white ${isListening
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
