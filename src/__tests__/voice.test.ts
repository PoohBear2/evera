import { emptyAnswers } from '@/logic/quiz';
import { moodFor, narratorReason, pickNarrator } from '@/logic/narrator';
import { Story } from '@/logic/stories';
import { AudioHandle, AudioNarration } from '@/services/narration';
import { buildLocalRequest, buildSpeechRequest, LibraryVoice, lineStarts, pickNeuralVoice, pollSpeech, scriptFor, SpeakReply } from '@/services/neural';
import { narratorById, NARRATORS } from '@/services/voices';
import { useApp } from '@/store/app';

const story = (category: Story['category'], lines = ['One.', 'Two.']): Story =>
  ({ id: 's', title: 'T', lines, category, minutes: 1, memoryDate: 'May 2027', place: 'Lisbon' });

describe('choosing a narrator from the quiz', () => {
  it('defaults to a gentle feminine voice', () => {
    const id = pickNarrator(emptyAnswers());
    expect(id).toBe('aurora');
    expect(narratorById(id).gender).toBe('feminine');
  });

  it('gives the slowest, softest voice to someone who is asking for calm', () => {
    expect(pickNarrator({ ...emptyAnswers(), priorities: ['Peace', 'Health'] })).toBe('isla');
    expect(pickNarrator({ ...emptyAnswers(), priorities: ['Wealth'], obstacle: 'I am anxious and so tired all the time' })).toBe('isla');
  });

  it('gives a brighter voice to someone building confidence, work or money', () => {
    expect(pickNarrator({ ...emptyAnswers(), priorities: ['Career', 'Wealth'] })).toBe('wren');
    expect(pickNarrator({ ...emptyAnswers(), desire: 'I want to feel confident walking into any room' })).toBe('wren');
  });

  it('gives the warm, close voice to someone longing for love', () => {
    expect(pickNarrator({ ...emptyAnswers(), priorities: ['Love', 'Career'], loveFeeling: 'chosen' })).toBe('aurora');
  });

  it('only ever auto-picks feminine voices and can say why', () => {
    const cases = [emptyAnswers(), { ...emptyAnswers(), priorities: ['Peace'] }, { ...emptyAnswers(), priorities: ['Career'] }, { ...emptyAnswers(), priorities: ['Adventure'] }];
    for (const a of cases) {
      expect(narratorById(pickNarrator(a)).gender).toBe('feminine');
      expect(narratorReason(a).length).toBeGreaterThan(10);
    }
  });

  it('is applied when onboarding completes, and a manual choice is never overridden', () => {
    useApp.getState().reset?.();
    useApp.setState({ answers: { ...emptyAnswers(), name: 'Mickey', priorities: ['Peace'] }, voiceId: 'aurora', voiceAuto: true });
    useApp.getState().completeOnboarding('2026-11-21');
    expect(useApp.getState().voiceId).toBe('isla');
    useApp.getState().setVoice('sol');
    expect(useApp.getState().voiceAuto).toBe(false);
    useApp.setState({ answers: { ...emptyAnswers(), priorities: ['Career'] } });
    useApp.getState().completeOnboarding('2026-11-21');
    expect(useApp.getState().voiceId).toBe('sol');
  });
});

describe('matching tone to the memory', () => {
  it('reads calm memories slower and steadier than bright ones', () => {
    const calm = moodFor(story('peace'));
    const bright = moodFor(story('career'));
    expect(calm.id).toBe('calm');
    expect(bright.id).toBe('bright');
    expect(calm.pace).toBeLessThan(bright.pace);
    expect(calm.stability).toBeGreaterThan(bright.stability);
  });

  it('reads love tenderly and never faster than natural speech', () => {
    expect(moodFor(story('love')).id).toBe('tender');
    for (const c of ['love', 'wealth', 'career', 'confidence', 'home', 'peace', 'open'] as const) expect(moodFor(story(c)).pace).toBeLessThanOrEqual(1);
  });
});

describe('studio voice requests', () => {
  it('asks for speech with timestamps using the mood settings', () => {
    const mood = moodFor(story('peace'));
    const r = buildSpeechRequest({ text: 'Hello.', voiceId: 'v1', mood, apiKey: 'k' });
    expect(r.url).toBe('https://api.elevenlabs.io/v1/text-to-speech/v1/with-timestamps');
    expect(r.headers['xi-api-key']).toBe('k');
    const body = JSON.parse(r.body);
    expect(body.text).toBe('Hello.');
    expect(body.voice_settings.stability).toBe(mood.stability);
    expect(body.voice_settings.speed).toBe(mood.pace);
  });

  it('sends requests to a proxy without a key when one is configured', () => {
    const r = buildSpeechRequest({ text: 'Hi', voiceId: 'v1', mood: moodFor(story('love')), proxyUrl: 'https://example.test/tts/' });
    expect(r.url).toBe('https://example.test/tts/v1/text-to-speech/v1/with-timestamps');
    expect(r.headers['xi-api-key']).toBeUndefined();
  });

  it('finds when each line starts from the character timings', () => {
    const lines = ['Hi.', 'Yes.'];
    const text = scriptFor(lines);
    expect(text).toBe('Hi.\n\nYes.');
    const starts = text.split('').map((_, i) => i * 0.1);
    const out = lineStarts(lines, { character_start_times_seconds: starts, character_end_times_seconds: starts.map((s) => s + 0.1) });
    expect(out.starts[0]).toBe(0);
    expect(out.starts[1]).toBeCloseTo(0.5);
    expect(out.duration).toBeCloseTo(0.9);
  });

  it('picks a library voice by name, then by a soft feminine description', () => {
    const lib: LibraryVoice[] = [
      { voice_id: 'a', name: 'Brian', labels: { gender: 'male' } },
      { voice_id: 'b', name: 'Nova', labels: { gender: 'female', description: 'calm' } },
      { voice_id: 'c', name: 'Sarah - soft', labels: { gender: 'female' } },
    ];
    expect(pickNeuralVoice(lib, narratorById('aurora'))).toBe('c');
    expect(pickNeuralVoice(lib.slice(0, 2), narratorById('aurora'))).toBe('b');
    expect(pickNeuralVoice(lib, narratorById('atlas'))).toBe('a');
    expect(pickNeuralVoice([], narratorById('aurora'))).toBeUndefined();
    expect(NARRATORS[0].gender).toBe('feminine');
  });
});

describe('audio narration', () => {
  const make = (repeat = false) => {
    const calls: string[] = [];
    let cb: (t: number, done: boolean) => void = () => {};
    const handle: AudioHandle = {
      play: () => calls.push('play'), pause: () => calls.push('pause'), seekTo: (s) => calls.push(`seek:${s}`),
      setRate: (r) => calls.push(`rate:${r}`), onTime: (f) => { cb = f; }, remove: () => calls.push('remove'),
    };
    const seen: number[] = [];
    let ended = 0;
    const n = new AudioNarration(handle, [0, 2, 5], { onLine: (i) => seen.push(i), onEnd: () => ended++ });
    n.repeat = repeat;
    return { n, calls, seen, tick: (t: number, done = false) => cb(t, done), ended: () => ended };
  };

  it('follows the audio clock line by line', () => {
    const { n, seen, tick, calls } = make();
    n.play();
    expect(n.playing).toBe(true);
    tick(1); tick(2.1); tick(5.2);
    expect(n.index).toBe(2);
    expect(seen).toEqual([0, 1, 2]);
    n.pause();
    expect(calls).toContain('pause');
  });

  it('jumps to the start of a line and applies speed', () => {
    const { n, calls } = make();
    n.play();
    n.seek(1);
    n.skip(5);
    n.speed = 1.2;
    expect(calls).toEqual(expect.arrayContaining(['seek:2', 'seek:5', 'rate:1.2']));
    expect(n.index).toBe(2);
  });

  it('ends once, or starts over when repeat is on', () => {
    const a = make();
    a.n.play();
    a.tick(6, true);
    expect(a.n.playing).toBe(false);
    expect(a.ended()).toBe(1);
    const b = make(true);
    b.n.play();
    b.tick(6, true);
    expect(b.n.playing).toBe(true);
    expect(b.n.index).toBe(0);
    expect(b.calls.filter((c) => c === 'seek:0').length).toBe(1);
    b.n.dispose();
    expect(b.calls).toContain('remove');
  });
});

describe('the free voice server', () => {
  it('asks for a story line by line, with the narrator and the mood', () => {
    const req = buildLocalRequest({ serverUrl: 'http://localhost:8787/', lines: ['One.', 'Two.'], narratorId: 'isla', moodId: 'calm' });
    expect(req.url).toBe('http://localhost:8787/speak');
    expect(JSON.parse(req.body)).toEqual({ lines: ['One.', 'Two.'], narrator: 'isla', mood: 'calm' });
  });

  const done: SpeakReply = { ready: true, format: 'm4a', audio_base64: 'AAAA', starts: [0.35, 3.1], duration: 6 };

  it('keeps asking until the recording is ready, reporting progress on the way', async () => {
    const replies: SpeakReply[] = [{ ready: false, done: 0, total: 4 }, { ready: false, done: 2, total: 4 }, done];
    const ask = jest.fn(async () => replies.shift()!);
    const seen: number[] = [];
    const rec = await pollSpeech(ask, { onProgress: (f) => seen.push(f), sleep: async () => {} });
    expect(rec.starts).toEqual([0.35, 3.1]);
    expect(ask).toHaveBeenCalledTimes(3);
    expect(seen).toEqual([0, 0.5, 1]);
  });

  it('gives up when it takes too long, so the device voice can step in', async () => {
    const ask = jest.fn(async (): Promise<SpeakReply> => ({ ready: false, done: 0, total: 3 }));
    await expect(pollSpeech(ask, { intervalMs: 1000, timeoutMs: 3000, sleep: async () => {} })).rejects.toThrow('timed out');
    expect(ask).toHaveBeenCalledTimes(4);
  });

  it('stops asking once the listener has left the player', async () => {
    const ask = jest.fn(async (): Promise<SpeakReply> => ({ ready: false, done: 0, total: 3 }));
    await expect(pollSpeech(ask, { stopped: () => true, sleep: async () => {} })).rejects.toThrow('cancelled');
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('passes on a server failure straight away', async () => {
    await expect(pollSpeech(async () => { throw new Error('voice server 500'); }, { sleep: async () => {} })).rejects.toThrow('500');
  });
});
