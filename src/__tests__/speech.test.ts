import { NARRATORS } from '@/services/voices';
import { REST, speakable, tempo, toWav, wavSeconds } from '@/logic/speech';
import { PHOTOS } from '@/ui/photos';
import { photoFor } from '@/ui/scene';

const RATE = 24000;
const seconds = (wav: Uint8Array) => (wav.length - 44) / 2 / RATE;
const samples = (wav: Uint8Array) => new Int16Array(wav.buffer, 44);
const tone = (s: number, level = 0.5) => Float32Array.from({ length: s * RATE }, (_, i) => Math.sin(i / 8) * level);

describe('a calm voice', () => {
  it('reads at the pace of a bedtime story, and never so slowly that it stops sounding like a person', () => {
    for (const n of NARRATORS) for (const pace of [0.86, 0.9, 0.92, 0.96]) {
      expect(tempo(n.pace, { pace })).toBeGreaterThanOrEqual(0.72);
      expect(tempo(n.pace, { pace })).toBeLessThanOrEqual(0.88);
    }
  });

  it('is given clean words to read', () => {
    expect(speakable('It’s  “ours” — the house by the sea...')).toBe("It's ours, the house by the sea…");
  });

  it('rests after a line, measured from where the voice really stops', () => {
    const quiet = new Float32Array(RATE); // the engine's own trailing silence
    const wav = toWav([tone(2), quiet], RATE, REST.calm);
    expect(seconds(wav)).toBeCloseTo(2 + REST.calm, 1);
    expect(wavSeconds(wav.length)).toBeCloseTo(seconds(wav), 5);
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe('RIFF');
    expect(new DataView(wav.buffer).getUint32(24, true)).toBe(RATE);
  });

  it('starts and ends softly, and never distorts', () => {
    const s = samples(toWav([tone(1, 3)], RATE, 0.5));
    expect(Math.abs(s[0])).toBeLessThan(400);
    expect(Math.max(...s.slice(0, RATE))).toBeLessThanOrEqual(32767);
    expect(Math.abs(s[RATE - 1])).toBeLessThan(400);
    expect(s.slice(RATE + 10).every((v) => v === 0)).toBe(true);
  });
});

describe('warmth', () => {
  const level = (hz: number) => {
    const s = samples(toWav([Float32Array.from({ length: RATE }, (_, i) => Math.sin((2 * Math.PI * hz * i) / RATE) * 0.3)], RATE, 0));
    return Math.sqrt(s.slice(4800, 19200).reduce((n, v) => n + (v / 32768) ** 2, 0) / 14400);
  };
  it('softens a sharp “s” and leaves the voice alone', () => {
    expect(level(9000) / level(200)).toBeLessThan(0.65);
    expect(level(1000) / level(200)).toBeGreaterThan(0.97);
  });
});

describe('photographs', () => {
  it('gives a memory the same photograph every time, from its own kind', () => {
    expect(photoFor('home', 'w12-1')).toBe(photoFor('home', 'w12-1'));
    expect(photoFor('love', 'anything')).toMatch(/^love-/);
  });
  it('never shows the same photograph twice in one set of four', () => {
    expect(new Set([0, 1, 2, 3].map((i) => photoFor('peace', `wish-${i}`))).size).toBe(4);
  });
  it('puts cream words on a tone dark enough to read', () => {
    for (const { deep } of Object.values(PHOTOS)) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(deep.slice(i, i + 2), 16));
      expect(0.2126 * r + 0.7152 * g + 0.0722 * b).toBeLessThan(45);
    }
  });
});
