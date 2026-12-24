import { createAudioPlayer } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { Mood } from '@/logic/narrator';

import { readyToListen } from './audioMode';
import { AudioHandle } from './narration';
import type { Narrator } from './voices';

/**
 * Studio narration: a real recorded-sounding voice.
 * Free: run voice-server/ (Chatterbox, open source) and set EXPO_PUBLIC_VOICE_SERVER_URL.
 * Paid: ElevenLabs. Development: EXPO_PUBLIC_ELEVENLABS_API_KEY in .env.local.
 * Production: EXPO_PUBLIC_TTS_PROXY_URL, a server that adds the key so it never ships in the app.
 */
const API = 'https://api.elevenlabs.io';
const KEY = process.env.EXPO_PUBLIC_ELEVENLABS_API_KEY;
const PROXY = process.env.EXPO_PUBLIC_TTS_PROXY_URL;
const FORCED_VOICE = process.env.EXPO_PUBLIC_ELEVENLABS_VOICE_ID;
const LOCAL = process.env.EXPO_PUBLIC_VOICE_SERVER_URL;
const MODEL = 'eleven_multilingual_v2';

export const neuralReady = () => !!(LOCAL || KEY || PROXY);

/** The free voice server reads a story line by line, so it is asked again until every line is recorded. */
export function buildLocalRequest(o: { serverUrl: string; lines: string[]; narratorId: string; moodId: string }) {
  return {
    url: `${o.serverUrl.replace(/\/+$/, '')}/speak`,
    headers: { 'Content-Type': 'application/json' } as Record<string, string>,
    body: JSON.stringify({ lines: o.lines, narrator: o.narratorId, mood: o.moodId }),
  };
}

export type Recorded = { ready: true; format: string; audio_base64: string; starts: number[]; duration: number };
export type SpeakReply = Recorded | { ready: false; done: number; total: number };

export async function pollSpeech(
  ask: () => Promise<SpeakReply>,
  o: { intervalMs?: number; timeoutMs?: number; onProgress?: (fraction: number) => void; stopped?: () => boolean; sleep?: (ms: number) => Promise<void> } = {},
): Promise<Recorded> {
  const { intervalMs = 1500, timeoutMs = 10 * 60 * 1000, sleep = (ms) => new Promise<void>((r) => setTimeout(r, ms)) } = o;
  for (let waited = 0; ; waited += intervalMs) {
    const reply = await ask();
    if (reply.ready) {
      o.onProgress?.(1);
      return reply;
    }
    o.onProgress?.(reply.total ? reply.done / reply.total : 0);
    if (o.stopped?.()) throw new Error('speech cancelled');
    if (waited >= timeoutMs) throw new Error('speech timed out');
    await sleep(intervalMs);
  }
}

async function askLocal(lines: string[], n: Narrator, mood: Mood): Promise<SpeakReply> {
  const req = buildLocalRequest({ serverUrl: LOCAL!, lines, narratorId: n.id, moodId: mood.id });
  const res = await fetch(req.url, { method: 'POST', headers: req.headers, body: req.body });
  if (!res.ok) throw new Error(`voice server ${res.status}`);
  return (await res.json()) as SpeakReply;
}

/** Asks the voice server to start recording now, so the memory is ready by the time it is opened. */
export function warm(lines: string[], n: Narrator, mood: Mood) {
  if (LOCAL && lines.length) askLocal(lines, n, mood).catch(() => {});
}

type Progress = { onProgress?: (fraction: number) => void; stopped?: () => boolean };

async function synthesizeLocal(lines: string[], n: Narrator, mood: Mood, o: Progress): Promise<Clip> {
  const name = `evera-cb-${hash(`${n.id}|${mood.id}|${scriptFor(lines)}`)}`;
  const meta = new File(Paths.cache, `${name}.json`);
  if (meta.exists) {
    try {
      const saved = JSON.parse(await meta.text()) as { file: string; starts: number[]; duration: number };
      const audio = new File(Paths.cache, saved.file);
      if (audio.exists) return { uri: audio.uri, starts: saved.starts, duration: saved.duration };
    } catch { /* fall through and ask again */ }
  }
  const rec = await pollSpeech(() => askLocal(lines, n, mood), o);
  const file = `${name}.${rec.format === 'wav' ? 'wav' : 'm4a'}`;
  const audio = new File(Paths.cache, file);
  await audio.write(rec.audio_base64, { encoding: 'base64' });
  await meta.write(JSON.stringify({ file, starts: rec.starts, duration: rec.duration }));
  return { uri: audio.uri, starts: rec.starts, duration: rec.duration };
}

export const scriptFor = (lines: string[]) => lines.join('\n\n');

const base = (proxyUrl?: string) => (proxyUrl ? proxyUrl.replace(/\/+$/, '') : API);
const auth = (apiKey?: string, proxyUrl?: string): Record<string, string> => (!proxyUrl && apiKey ? { 'xi-api-key': apiKey } : {});

export function buildSpeechRequest(o: { text: string; voiceId: string; mood: Mood; apiKey?: string; proxyUrl?: string }) {
  return {
    url: `${base(o.proxyUrl)}/v1/text-to-speech/${o.voiceId}/with-timestamps`,
    headers: { 'Content-Type': 'application/json', ...auth(o.apiKey, o.proxyUrl) } as Record<string, string>,
    body: JSON.stringify({
      text: o.text,
      model_id: MODEL,
      voice_settings: { stability: o.mood.stability, similarity_boost: 0.8, style: o.mood.style, speed: o.mood.pace, use_speaker_boost: true },
    }),
  };
}

type Alignment = { character_start_times_seconds: number[]; character_end_times_seconds: number[] };

/** Start time of every line, given per-character timings for scriptFor(lines). */
export function lineStarts(lines: string[], a: Alignment) {
  const starts: number[] = [];
  let at = 0;
  for (const line of lines) {
    starts.push(a.character_start_times_seconds[Math.min(at, a.character_start_times_seconds.length - 1)] ?? 0);
    at += line.length + 2;
  }
  const ends = a.character_end_times_seconds;
  return { starts, duration: ends.length ? ends[ends.length - 1] : 0 };
}

export type LibraryVoice = { voice_id: string; name: string; labels?: Record<string, string> };

export function pickNeuralVoice(library: LibraryVoice[], n: Narrator): string | undefined {
  const named = n.studio.map((want) => library.find((v) => v.name.toLowerCase().startsWith(want.toLowerCase()))).find(Boolean);
  if (named) return named.voice_id;
  const gender = n.gender === 'feminine' ? 'female' : 'male';
  const same = library.filter((v) => v.labels?.gender === gender);
  const soft = same.find((v) => /calm|soft|gentle|warm|sooth|relax/i.test(`${v.labels?.description ?? ''} ${v.labels?.descriptive ?? ''} ${v.name}`));
  return (soft ?? same[0])?.voice_id;
}

let library: Promise<LibraryVoice[]> | null = null;
async function voiceFor(n: Narrator): Promise<string> {
  if (FORCED_VOICE && n.gender === 'feminine') return FORCED_VOICE;
  library = library ?? fetch(`${base(PROXY)}/v1/voices`, { headers: auth(KEY, PROXY) }).then(async (r) => {
    if (!r.ok) throw new Error(`voices ${r.status}`);
    return ((await r.json()).voices ?? []) as LibraryVoice[];
  });
  let list: LibraryVoice[];
  try {
    list = await library;
  } catch (e) {
    library = null;
    throw e;
  }
  const id = pickNeuralVoice(list, n);
  if (!id) throw new Error('no studio voice available');
  return id;
}

const hash = (s: string) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
};

export type Clip = { uri: string; starts: number[]; duration: number };

/** Returns narrated audio for these lines, from the cache when it has been read before. */
export async function synthesize(lines: string[], n: Narrator, mood: Mood, o: Progress = {}): Promise<Clip> {
  if (LOCAL) {
    try {
      return await synthesizeLocal(lines, n, mood, o);
    } catch (e) {
      if (!(KEY || PROXY)) throw e;
    }
  }
  const text = scriptFor(lines);
  const voiceId = await voiceFor(n);
  const name = `evera-${hash(`${voiceId}|${mood.id}|${MODEL}|${text}`)}`;
  const audio = new File(Paths.cache, `${name}.mp3`);
  const meta = new File(Paths.cache, `${name}.json`);
  if (audio.exists && meta.exists) {
    try {
      return { uri: audio.uri, ...(JSON.parse(await meta.text()) as { starts: number[]; duration: number }) };
    } catch { /* fall through and fetch again */ }
  }
  const req = buildSpeechRequest({ text, voiceId, mood, apiKey: KEY, proxyUrl: PROXY });
  const res = await fetch(req.url, { method: 'POST', headers: req.headers, body: req.body });
  if (!res.ok) throw new Error(`speech ${res.status}`);
  const json = (await res.json()) as { audio_base64: string; alignment: Alignment };
  const timing = lineStarts(lines, json.alignment);
  await audio.write(json.audio_base64, { encoding: 'base64' });
  await meta.write(JSON.stringify(timing));
  return { uri: audio.uri, ...timing };
}

export function openClip(clip: string | number): AudioHandle {
  readyToListen();
  const player = createAudioPlayer(typeof clip === 'string' ? { uri: clip } : clip, { updateInterval: 200 });
  let sub: { remove: () => void } | undefined;
  return {
    play: () => player.play(),
    pause: () => player.pause(),
    seekTo: (s) => { player.seekTo(s).catch(() => {}); },
    setRate: (r) => player.setPlaybackRate(r),
    onTime: (cb) => { sub = player.addListener('playbackStatusUpdate', (st) => cb(st.currentTime, st.didJustFinish)); },
    remove: () => { sub?.remove(); player.remove(); },
  };
}

/** Deletes every recorded narration on this phone. Part of deleting an account. */
export function clearRecordings() {
  if (Platform.OS === 'web') return;
  try {
    for (const item of new Directory(Paths.cache).list()) if (item instanceof File && /^evera/.test(item.name)) item.delete();
  } catch { /* nothing recorded */ }
}
