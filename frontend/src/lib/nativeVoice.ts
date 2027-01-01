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
  onEnd?: (hadSpeech: boolean) => void;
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
    const state = await SpeechRecognition.isListening();
    if (state.listening) {
      await SpeechRecognition.stop();
    }
  } catch {
    // Ignore if already stopped
  }
}

export async function nativeStartListening(cb: NativeListenCallbacks): Promise<void> {
  if (!isNativeApp()) return;
  await nativeStopListening();
  const sessionId = ++nativeListenSession;

  let finished = false;
  const finishOnce = async (hadSpeech: boolean) => {
    if (finished || sessionId !== nativeListenSession) return;
    finished = true;
    await clearNativeListeners();
    cb.onEnd?.(hadSpeech);
  };

  try {
    const avail = await SpeechRecognition.available();
    if (sessionId !== nativeListenSession) return;
    if (!avail.available) {
      cb.onError?.('Speech recognition service is not installed or disabled on this device.');
      await finishOnce(false);
      return;
    }

    const perm = await SpeechRecognition.checkPermissions();
    if (sessionId !== nativeListenSession) return;
    if (perm.speechRecognition !== 'granted') {
      const requested = await SpeechRecognition.requestPermissions();
      if (sessionId !== nativeListenSession) return;
      if (requested.speechRecognition !== 'granted') {
        cb.onError?.('Microphone permission denied. Enable Microphone access in App Settings.');
        await finishOnce(false);
        return;
      }
    }

    // Listen only for visual 'started' feedback; use partialResults: false so Android's
    // SpeechRecognizer cleanly resolves onResults() with the FULL phrase or rejects onError()!
    const stateHandle = await SpeechRecognition.addListener('listeningState', (data) => {
      if (sessionId !== nativeListenSession) return;
      if (data?.status === 'started') {
        cb.onStart?.();
      }
    });
    activeHandles = [stateHandle];
    cb.onStart?.();

    const result = await SpeechRecognition.start({
      language: cb.language || 'en-IN',
      maxResults: 1,
      partialResults: false,
      popup: false,
    });

    if (sessionId !== nativeListenSession) return;
    const spoken = result?.matches?.[0]?.trim() || '';
    if (spoken) {
      cb.onInterim?.(spoken);
      cb.onFinal?.(spoken);
      await finishOnce(true);
    } else {
      await finishOnce(false);
    }
  } catch (err) {
    if (sessionId !== nativeListenSession) return;
    const msg = err instanceof Error ? err.message : String(err || '');
    // Ignore normal silence/no-match errors so hands-free loops smoothly
    const isTransient = /no match|no speech|timeout|didn't understand|cancel|abort|client/i.test(msg);
    if (msg && !isTransient) {
      cb.onError?.(msg);
    }
    await finishOnce(false);
  }
}
