import { Directory, File, Paths } from 'expo-file-system';
import { AppState, Platform } from 'react-native';

import type { Mood } from '@/logic/narrator';
import { hash } from '@/logic/rng';
import { REST, speakable, tempo, toWav, wavSeconds } from '@/logic/speech';

import type { AudioHandle, Speaker, SpeakOptions } from './narration';
import { openClip } from './neural';
import type { Accent } from './voiceFiles';
import type { Narrator } from './voices';

/**
 * Evera's reading voice. It runs on the phone itself: no server, no cost, and nobody's story leaves their hands.
 *
 * A line is recorded once and kept, so the first line starts within moments and the rest are made while it plays.
 * The voice takes a few hundred megabytes of memory, so it is let go as soon as nobody needs it.
 */
type Voice = import('react-native-executorch').KokoroTextToSpeech<string>;
type Engine = typeof import('react-native-executorch');

const LET_GO_AFTER = 12_000;
const KEEP_LINES = 160;

let engine: Engine | null | undefined;
function native(): Engine | null {
  if (engine === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      engine = Platform.OS === 'web' ? null : (require('react-native-executorch') as Engine);
      // Nothing is ever downloaded or reported: the voice is already inside the app.
      engine?.setTelemetryEnabled(false);
    } catch {
      engine = null;
    }
  }
  return engine;
}

/** False in Expo Go, on the web and in tests, where the phone's own voice stands in. */
export const readerReady = () => !!native();

const ACCENT: Record<string, Accent> = { isla: 'gb', sol: 'gb' };
/** Someone's own recorded voice needs the voice server; without it Aurora reads. */
const castOf = (n: Narrator) => (n.id.startsWith('me:') ? 'aurora' : n.id);

let held: { accent: Accent; voice: Voice } | null = null;
let letGoTimer: ReturnType<typeof setTimeout> | undefined;

function letGo() {
  clearTimeout(letGoTimer);
  held?.voice.dispose();
  held = null;
}

async function voiceFor(accent: Accent): Promise<Voice> {
  clearTimeout(letGoTimer);
  if (held?.accent === accent) return held.voice;
  letGo();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { voiceFiles } = require('./voiceFiles') as typeof import('./voiceFiles');
  const voice = (await native()!.createKokoroTextToSpeech(await voiceFiles(accent))) as Voice;
  held = { accent, voice };
  return voice;
}

/** One line is recorded at a time. The line someone is waiting for goes ahead of the ones being made in advance. */
type Job = { owner: object; run: () => Promise<void>; drop: () => void };
const waiting: Job[] = [];
let working = false;

async function work() {
  if (working) return;
  working = true;
  for (let job = waiting.shift(); job; job = waiting.shift()) await job.run();
  working = false;
  clearTimeout(letGoTimer);
  letGoTimer = setTimeout(() => { letGo(); tidy(); }, AppState.currentState === 'active' ? LET_GO_AFTER : 0);
}

const idle = () => !working && !waiting.length;
AppState.addEventListener('change', (state) => { if (state === 'background' && idle()) letGo(); });
AppState.addEventListener('memoryWarning', () => { if (idle()) letGo(); });

/** Recordings are quick to make again, so only the latest are kept. */
function tidy() {
  try {
    const lines = new Directory(Paths.cache).list().filter((f): f is File => f instanceof File && /^evera-line-/.test(f.name));
    if (lines.length <= KEEP_LINES) return;
    const age = (f: File) => f.info().modificationTime ?? 0;
    lines.map((f) => ({ f, t: age(f) })).sort((a, b) => b.t - a.t).slice(KEEP_LINES).forEach(({ f }) => f.delete());
  } catch { /* nothing to tidy */ }
}

type Recording = { uri: string; seconds: number };

async function record(line: string, n: Narrator, mood: Mood): Promise<Recording> {
  const cast = castOf(n);
  const text = speakable(line);
  const speed = tempo(n.pace, mood);
  const file = new File(Paths.cache, `evera-line-${hash(`${cast}|${speed.toFixed(3)}|${REST[mood.id]}|${text}`).toString(36)}.wav`);
  if (file.exists && file.size) return { uri: file.uri, seconds: wavSeconds(file.size) };
  const voice = await voiceFor(ACCENT[cast] ?? 'us');
  const parts: Float32Array[] = [];
  let rate = 24000;
  for await (const chunk of voice.synthesize(text, { voice: cast, speed })) {
    parts.push(chunk.audio);
    rate = chunk.sampleRate;
  }
  if (!parts.some((p) => p.length)) throw new Error('nothing was said');
  const wav = toWav(parts, rate, REST[mood.id]);
  await file.write(wav);
  return { uri: file.uri, seconds: wavSeconds(wav.length, rate) };
}

/** Records the opening ahead of time, so that Listen is answered at once. The rest is made while it plays. */
export function prepare(lines: string[], n: Narrator, mood: Mood) {
  if (!readerReady() || !lines.length) return;
  const reading = new Reading(lines, n, mood);
  reading.begin().then(() => (lines[1] ? reading.begin(1) : undefined)).catch(() => {});
}

/** Reads one story, or a few lines of it, in one voice. */
export class Reading implements Speaker {
  private made = new Map<string, Promise<Recording>>();
  private sound: AudioHandle | null = null;
  private turn = 0;

  /** `onLength` hears how long each line really takes, as soon as it is known. */
  constructor(private lines: string[], private narrator: Narrator, private mood: Mood, private onLength?: (line: string, seconds: number) => void) {}

  /** Records the first line, so that pressing play is answered straight away. */
  begin = (at = 0) => this.line(this.lines[at] ?? '', true).then(() => {});

  speak(text: string, o: SpeakOptions, onDone: () => void, onError?: () => void) {
    this.stop();
    const turn = this.turn;
    this.line(text, true).then(({ uri }) => {
      if (turn !== this.turn) return;
      const sound = openClip(uri);
      this.sound = sound;
      sound.setRate(o.speed);
      sound.onTime((_, finished) => { if (finished && turn === this.turn) onDone(); });
      sound.play();
      const at = this.lines.indexOf(text);
      if (at >= 0) this.lines.slice(at + 1).forEach((next) => { this.line(next).catch(() => {}); });
    }).catch(() => { if (turn === this.turn) onError?.(); });
  }

  stop() {
    this.turn++;
    this.sound?.pause();
    this.sound?.remove();
    this.sound = null;
  }

  /** Stops, and gives up on lines nobody will hear. */
  close() {
    this.stop();
    for (let i = waiting.length - 1; i >= 0; i--) if (waiting[i].owner === this) waiting.splice(i, 1)[0].drop();
  }

  private line(text: string, now = false): Promise<Recording> {
    const before = this.made.get(text);
    if (before) {
      if (now) this.hurry(text);
      return before;
    }
    const made = new Promise<Recording>((resolve, reject) => {
      const job: Job & { text: string } = {
        owner: this, text,
        run: () => record(text, this.narrator, this.mood).then(resolve, reject),
        drop: () => reject(new Error('closed')),
      };
      if (now) waiting.unshift(job);
      else waiting.push(job);
    });
    this.made.set(text, made);
    // A line that failed is worth asking for again.
    made.then((r) => this.onLength?.(text, r.seconds), () => { this.made.delete(text); });
    work();
    return made;
  }

  private hurry(text: string) {
    const at = waiting.findIndex((j) => j.owner === this && (j as Job & { text: string }).text === text);
    if (at > 0) waiting.unshift(...waiting.splice(at, 1));
  }
}
