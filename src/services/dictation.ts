import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/**
 * Speaking instead of typing. The phone's own speech recognition does the work, on the device whenever the
 * device can, and nothing is recorded or kept. Expo Go does not include the recogniser, so the library is
 * only loaded when the phone really has it; everywhere else the microphone button simply is not shown.
 */
type Lib = typeof import('expo-speech-recognition');
let lib: Lib | null | undefined;

function load(): Lib | null {
  if (lib !== undefined) return lib;
  try {
    const present = Platform.OS === 'web'
      ? typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)
      : !!requireOptionalNativeModule('ExpoSpeechRecognition');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    lib = present ? (require('expo-speech-recognition') as Lib) : null;
    if (lib && Platform.OS !== 'web' && !lib.ExpoSpeechRecognitionModule.isRecognitionAvailable()) lib = null;
  } catch {
    lib = null;
  }
  return lib;
}

/** For tests: pretend the phone has this recogniser, or none. */
export const __setDictation = (fake: Lib | null | undefined) => { lib = fake; };

export const canDictate = () => !!load();

export type Trouble = 'denied' | 'silence' | 'offline' | 'failed';
export type Listener = { onWords: (text: string) => void; onLevel?: (level: number) => void; onEnd: (trouble?: Trouble) => void };
export type Session = { stop: () => void; cancel: () => void };

const TROUBLE: Record<string, Trouble> = {
  'not-allowed': 'denied', 'service-not-allowed': 'denied', 'no-speech': 'silence', 'speech-timeout': 'silence', nomatch: 'silence', network: 'offline',
};

/** Starts listening. Words arrive as they are spoken; `onEnd` is called exactly once. */
export async function listen(l: Listener): Promise<Session | Trouble> {
  const speech = load()?.ExpoSpeechRecognitionModule;
  if (!speech) return 'failed';
  try {
    const permission = await speech.requestPermissionsAsync();
    if (!permission.granted) return 'denied';
  } catch {
    return 'failed';
  }

  let settled = false;
  let trouble: Trouble | undefined;
  let heard = '';
  // Some phones hand over a finished phrase and start a new one; keep every phrase in order.
  let before = '';
  let retried = false;
  const start = (onDevice: boolean) =>
    speech.start({
      lang: 'en-US', interimResults: true, continuous: true, maxAlternatives: 1, addsPunctuation: true,
      requiresOnDeviceRecognition: onDevice, iosTaskHint: 'dictation', volumeChangeEventOptions: { enabled: true, intervalMillis: 120 },
    });
  const subs = [
    speech.addListener('result', (e) => {
      const said = e.results[0]?.transcript?.trim() ?? '';
      // iOS repeats the whole transcript each time; Android and the web send one phrase at a time.
      const whole = before && said.toLowerCase().startsWith(before.toLowerCase()) ? said : [before, said].filter(Boolean).join(' ');
      if (whole) { heard = whole; l.onWords(whole); }
      if (e.isFinal) before = heard;
    }),
    speech.addListener('volumechange', (e) => l.onLevel?.(Math.max(0, Math.min(1, (e.value + 2) / 12)))),
    speech.addListener('error', (e) => {
      if (e.error === 'aborted') return;
      trouble = TROUBLE[e.error] ?? 'failed';
    }),
    speech.addListener('end', () => {
      // A phone that says it can listen offline but has not downloaded the language falls back to the normal service.
      if (trouble && trouble !== 'silence' && !heard && !retried && onDevice) {
        retried = true;
        trouble = undefined;
        start(false);
        return;
      }
      finish();
    }),
  ];
  const finish = () => {
    if (settled) return;
    settled = true;
    subs.forEach((s) => s.remove());
    l.onEnd(heard ? undefined : trouble);
  };

  let onDevice = false;
  try {
    onDevice = Platform.OS !== 'web' && speech.supportsOnDeviceRecognition();
    start(onDevice);
  } catch {
    subs.forEach((s) => s.remove());
    return 'failed';
  }
  return {
    stop: () => { try { speech.stop(); } catch { finish(); } },
    cancel: () => {
      settled = true;
      subs.forEach((s) => s.remove());
      try { speech.abort(); } catch { /* already over */ }
    },
  };
}
