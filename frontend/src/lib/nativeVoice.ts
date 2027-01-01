import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export async function nativeSpeak(
  text: string,
  options: { lang?: string; rate?: number; pitch?: number } = {}
): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    let targetLang = options.lang || 'en-IN';
    try {
      const check = await TextToSpeech.isLanguageSupported({ lang: targetLang });
      if (!check.supported) {
        if (targetLang.toLowerCase().startsWith('ta')) {
          const enIn = await TextToSpeech.isLanguageSupported({ lang: 'en-IN' });
          targetLang = enIn.supported ? 'en-IN' : 'en-US';
        } else {
          targetLang = 'en-US';
        }
      }
    } catch {
      // Proceed with preferred lang if device throws on capability check
    }

    await TextToSpeech.speak({
      text,
      lang: targetLang,
      rate: options.rate ?? 0.96,
      pitch: options.pitch ?? 1.03,
      volume: 1.0,
      category: 'playback',
    });
    return true;
  } catch {
    return false;
  }
}

export async function nativeStopSpeaking(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await TextToSpeech.stop();
  } catch {
    // Ignore stop errors when engine is idle
  }
}

interface NativeListenCallbacks {
  language?: string;
  onStart?: () => void;
  onInterim?: (text: string) => void;
  onFinal?: (text: string) => void;
  onError?: (message: string) => void;
  onEnd?: () => void;
}

let activeHandles: PluginListenerHandle[] = [];
let nativeListenSession = 0;

async function clearNativeListeners() {
  const handles = activeHandles;
  activeHandles = [];
  for (const h of handles) {
    try {
      await h.remove();
    } catch {
      // Ignore cleanup errors
    }
  }
}

export async function nativeStopListening(): Promise<void> {
  if (!isNativeApp()) return;
  nativeListenSession += 1;
  await clearNativeListeners();
  try {
    await SpeechRecognition.stop();
  } catch {
    // Ignore if already stopped
  }
}

export async function nativeStartListening(cb: NativeListenCallbacks): Promise<void> {
  if (!isNativeApp()) return;
  await nativeStopListening();
  const sessionId = ++nativeListenSession;

  try {
    const avail = await SpeechRecognition.available();
    if (!avail.available) {
      cb.onError?.('Speech recognition service is not installed or disabled on this device.');
      cb.onEnd?.();
      return;
    }

    const perm = await SpeechRecognition.checkPermissions();
    if (perm.speechRecognition !== 'granted') {
      const requested = await SpeechRecognition.requestPermissions();
      if (requested.speechRecognition !== 'granted') {
        cb.onError?.('Microphone permission denied. Enable Microphone access in App Settings.');
        cb.onEnd?.();
        return;
      }
    }

    let latestTranscript = '';
    let finished = false;
    const finishOnce = async () => {
      if (finished || sessionId !== nativeListenSession) return;
      finished = true;
      await clearNativeListeners();
      const spoken = latestTranscript.trim();
      if (spoken) {
        cb.onFinal?.(spoken);
      }
      cb.onEnd?.();
    };

    const partialHandle = await SpeechRecognition.addListener('partialResults', (data) => {
      if (sessionId !== nativeListenSession) return;
      const match = data?.matches?.[0]?.trim();
      if (match) {
        latestTranscript = match;
        cb.onInterim?.(match);
      }
    });

    const stateHandle = await SpeechRecognition.addListener('listeningState', (data) => {
      if (sessionId !== nativeListenSession) return;
      if (data?.status === 'started') {
        cb.onStart?.();
      } else if (data?.status === 'stopped') {
        void finishOnce();
      }
    });

    activeHandles = [partialHandle, stateHandle];
    cb.onStart?.();

    const result = await SpeechRecognition.start({
      language: cb.language || 'en-IN',
      maxResults: 1,
      partialResults: true,
      popup: false,
    });

    if (result?.matches?.[0]?.trim()) {
      latestTranscript = result.matches[0].trim();
      cb.onInterim?.(latestTranscript);
      void finishOnce();
    }
  } catch (err) {
    if (sessionId !== nativeListenSession) return;
    await clearNativeListeners();
    const msg = err instanceof Error ? err.message : String(err || 'Could not start microphone.');
    if (!/cancel|abort|no match/i.test(msg)) {
      cb.onError?.(msg);
    }
    cb.onEnd?.();
  }
}
