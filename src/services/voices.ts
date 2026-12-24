import * as Speech from 'expo-speech';

import type { Mood } from '@/logic/narrator';

import { readyToListen } from './audioMode';
import { Narration } from './narration';
import { neuralReady, openClip, synthesize } from './neural';
import { Reading, readerReady } from './reader';

export type Narrator = { id: string; name: string; blurb: string; gender: 'feminine' | 'masculine'; match: string[]; studio: string[]; language: string; pitch: number; pace: number };

/** Narrator personas. `studio` names a recorded-sounding voice; `match` is the on-device stand-in when no studio voice is connected. */
export const NARRATORS: Narrator[] = [
  { id: 'aurora', name: 'Aurora', blurb: 'Warm and close', gender: 'feminine', match: ['Ava', 'Zoe', 'Samantha', 'Allison'], studio: ['Sarah', 'Rachel', 'Jessica'], language: 'en-US', pitch: 1.0, pace: 0.88 },
  { id: 'isla', name: 'Isla', blurb: 'Gentle and unhurried', gender: 'feminine', match: ['Moira', 'Kate', 'Serena', 'Stephanie'], studio: ['Charlotte', 'Lily', 'Alice'], language: 'en-IE', pitch: 0.99, pace: 0.84 },
  { id: 'wren', name: 'Wren', blurb: 'Soft and bright', gender: 'feminine', match: ['Karen', 'Catherine', 'Matilda'], studio: ['Matilda', 'Laura', 'Aria'], language: 'en-AU', pitch: 1.03, pace: 0.9 },
  { id: 'rio', name: 'Rio', blurb: 'Clear and kind', gender: 'feminine', match: ['Tessa', 'Isha', 'Veena'], studio: ['Aria', 'Jessica', 'Sarah'], language: 'en-ZA', pitch: 1.0, pace: 0.9 },
  { id: 'sol', name: 'Sol', blurb: 'Calm and low', gender: 'masculine', match: ['Daniel', 'Oliver', 'Arthur'], studio: ['George', 'Daniel', 'Charlie'], language: 'en-GB', pitch: 0.95, pace: 0.9 },
  { id: 'atlas', name: 'Atlas', blurb: 'Grounded and reassuring', gender: 'masculine', match: ['Aaron', 'Evan', 'Tom', 'Alex'], studio: ['Brian', 'Bill', 'Chris'], language: 'en-US', pitch: 0.92, pace: 0.9 },
];

export const narratorById = (id: string) => NARRATORS.find((n) => n.id === id) ?? NARRATORS[0];

export const OWN_VOICE_ID = 'me';
/**
 * The listener's own recorded voice. The id carries their private sample name to the voice server; if the
 * server cannot be reached, the device stand-in is the same as Aurora's.
 */
export const ownNarrator = (sampleId: string): Narrator => ({ ...NARRATORS[0], id: `me:${sampleId}`, name: 'Your voice', blurb: 'The one you trust most' });

/** Who is reading right now: the listener's own voice when they chose it and it exists, else a narrator. */
export function activeNarrator(s: { voiceId: string; ownVoice?: { id: string } | null }): Narrator {
  if (s.voiceId === OWN_VOICE_ID) return s.ownVoice ? ownNarrator(s.ownVoice.id) : NARRATORS[0];
  return narratorById(s.voiceId);
}

let cache: Speech.Voice[] | null = null;
export async function resolveVoice(n: Narrator): Promise<string | undefined> {
  try {
    cache = cache ?? (await Speech.getAvailableVoicesAsync());
  } catch {
    cache = [];
  }
  const byName = n.match.map((m) => cache!.filter((v) => v.name?.includes(m))).find((list) => list.length);
  // Premium and Enhanced voices sound far more human than the compact default, so they always win.
  const rank = (v: Speech.Voice) => (/premium/i.test(`${v.quality} ${v.identifier}`) ? 2 : /enhanced/i.test(`${v.quality} ${v.identifier}`) ? 1 : 0);
  const pick = (list: Speech.Voice[]) => [...list].sort((a, b) => rank(b) - rank(a))[0];
  if (byName) return pick(byName).identifier;
  const byLang = cache.filter((v) => v.language === n.language);
  return byLang.length ? pick(byLang).identifier : undefined;
}

/** Nobody speaks a line this fast. Quick voices take about 30 ms a letter; under 6 means nothing was said. */
const tooFast = (text: string, ms: number) => text.length > 12 && ms < text.length * 6;

export const deviceSpeaker = {
  speak: (text: string, o: { voice?: string; speed: number; pitch?: number }, onDone: () => void, onError?: () => void) => {
    const began = Date.now();
    Speech.speak(text, {
      voice: o.voice, rate: o.speed, pitch: o.pitch, language: o.voice ? undefined : 'en-US',
      // A voice that is missing or broken can report every line as finished at once. Racing silently to the end
      // of a memory is worse than stopping and saying so.
      onDone: () => (tooFast(text, Date.now() - began) && onError ? onError() : onDone()),
      onError: () => onError?.(),
    });
  },
  stop: () => {
    Speech.stop();
  },
};

let previewing: { remove: () => void; pause: () => void } | null = null;
const HELLO: Mood = { id: 'tender', pace: 0.9, pitch: 1, stability: 0.5, style: 0.3 };

/** Goes up whenever a sample is started or stopped, so tapping quickly never leaves two voices talking at once. */
let asked = 0;

/** Stops whatever sample is being heard. */
export async function stopSample() {
  asked++;
  await Speech.stop();
  previewing?.pause();
  previewing?.remove();
  previewing = null;
}

/**
 * Reads a few lines aloud in a narrator's voice, through the same path the player uses: the studio voice
 * (from its cache when these lines were read before) when one is connected, otherwise the device voice.
 * Resolves when the sample starts; `onDone` runs when it has been read to the end.
 */
export async function speakSample(n: Narrator, lines: string[], mood: Mood = HELLO, onDone?: () => void) {
  const stopped = stopSample();
  const mine = asked;
  await stopped;
  await readyToListen();
  if (mine !== asked) return;
  if (neuralReady()) {
    try {
      const clip = await synthesize(lines, n, mood);
      if (mine !== asked) return;
      const h = openClip(clip.uri);
      previewing = h;
      h.onTime((_, finished) => { if (finished) onDone?.(); });
      h.play();
    } catch {
      // Stay silent rather than sample a voice that is not the one they will hear.
      onDone?.();
    }
    return;
  }
  if (readerReady()) {
    const reading = new Reading(lines, n, mood);
    const sample = new Narration(reading, lines, { onEnd: onDone, onError: onDone });
    previewing = { pause: () => sample.pause(), remove: () => sample.dispose() };
    try {
      await reading.begin();
      if (mine === asked) sample.play();
    } catch {
      if (mine === asked) onDone?.();
    }
    return;
  }
  const voice = await resolveVoice(n);
  if (mine !== asked) return;
  Speech.speak(lines.join(' '), { voice, pitch: n.pitch * mood.pitch, rate: n.pace * mood.pace, language: voice ? undefined : 'en-US', onDone: () => onDone?.(), onError: () => onDone?.() });
}

/** Each voice saying hello, recorded in advance, so meeting them is instant. */
const HELLOS: Record<string, number> = {
  aurora: require('@/assets/audio/hello/aurora.m4a'),
  isla: require('@/assets/audio/hello/isla.m4a'),
  wren: require('@/assets/audio/hello/wren.m4a'),
  rio: require('@/assets/audio/hello/rio.m4a'),
  sol: require('@/assets/audio/hello/sol.m4a'),
  atlas: require('@/assets/audio/hello/atlas.m4a'),
};

export async function preview(n: Narrator) {
  if (!neuralReady() && readerReady() && HELLOS[n.id]) {
    const stopped = stopSample();
    const mine = asked;
    await stopped;
    await readyToListen();
    if (mine !== asked) return;
    const hello = openClip(HELLOS[n.id]);
    previewing = hello;
    hello.play();
    return;
  }
  return speakSample(n, [n.id.startsWith('me:') ? 'Hi, it’s me. I’m so glad you’re here.' : `Hi, I’m ${n.name}. I’m so glad you’re here.`]);
}
