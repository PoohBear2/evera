import type { Mood } from './narrator';

/** How long to rest after a line, in seconds. Room to picture it is most of what makes a voice calming. */
export const REST: Record<Mood['id'], number> = { calm: 1.4, tender: 1.2, grounded: 1.05, bright: 0.9 };

/**
 * How fast to read, where 1 is this voice's everyday speed: a brisk five syllables a second. Three quarters of that
 * is the pace of a bedtime story. Any slower and it stops sounding like a person.
 */
export const tempo = (pace: number, mood: Pick<Mood, 'pace'>) => Math.min(0.9, Math.max(0.72, pace * mood.pace));

/** The voice is recorded softly. This brings it forward, so rain or waves stay behind it. */
const LIFT = 1.7;
/** How much each sample leans on its neighbours. It takes the edge off a sharp “s” and leaves the voice itself alone. */
const WARMTH = 0.13;
/** Leaves everything as it is except the very loudest moments, which are rounded off instead of cracking. */
const round = (v: number) => (Math.abs(v) < 0.7 ? v : Math.sign(v) * (0.7 + 0.28 * Math.tanh((Math.abs(v) - 0.7) / 0.28)));

/** The voice reads what is written, so the writing is tidied into the marks it knows. */
export const speakable = (line: string) =>
  line.replace(/[‘’]/g, "'").replace(/[“”"]/g, '').replace(/\s*[–—]\s*/g, ', ').replace(/\.{3,}/g, '…').replace(/\s+/g, ' ').trim();

/** How long a finished recording lasts, from its size alone. */
export const wavSeconds = (bytes: number, rate = 24000) => Math.max(0, bytes - 44) / 2 / rate;

/**
 * Joins what the voice engine made into one 16-bit recording: a soft start and finish so nothing clicks,
 * then a rest. Returns the bytes of a WAV file.
 */
export function toWav(parts: Float32Array[], rate: number, restSeconds: number): Uint8Array {
  const spoken = parts.reduce((n, p) => n + p.length, 0);
  // The engine leaves its own short pause at the end. Measure the rest from where the voice really stops.
  let end = spoken;
  for (let p = parts.length - 1; p >= 0 && end > 0; p--) {
    let i = parts[p].length;
    while (i > 0 && Math.abs(parts[p][i - 1]) < 0.004) i--;
    end -= parts[p].length - i;
    if (i > 0) break;
  }
  const samples = end + Math.round(restSeconds * rate);
  const bytes = new Uint8Array(44 + samples * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, s: string) => { for (let i = 0; i < s.length; i++) bytes[at + i] = s.charCodeAt(i); };
  text(0, 'RIFF'); view.setUint32(4, 36 + samples * 2, true); text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, samples * 2, true);

  const out = new Int16Array(bytes.buffer, 44, samples);
  const rise = Math.round(rate * 0.012);
  const fall = Math.round(rate * 0.05);
  let at = 0;
  for (const part of parts) {
    for (let i = 0; i < part.length && at < end; i++, at++) {
      const edge = Math.min(1, (at + 1) / rise, (end - at) / fall);
      const soft = part[i] * (1 - 2 * WARMTH) + ((part[i - 1] ?? part[i]) + (part[i + 1] ?? part[i])) * WARMTH;
      out[at] = round(soft * LIFT) * edge * 32767;
    }
  }
  return bytes;
}
