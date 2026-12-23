import { Narration, Speaker } from '@/services/narration';

function fakeSpeaker() {
  const spoken: string[] = [];
  let finish: (() => void) | null = null;
  const speaker: Speaker = {
    speak: (text, _opts, onDone) => { spoken.push(text); finish = onDone; },
    stop: jest.fn(() => { finish = null; }),
  };
  return { speaker, spoken, done: () => { const f = finish; finish = null; f?.(); } };
}
const lines = ['one', 'two', 'three'];

describe('narration', () => {
  it('speaks each line in order and reports progress', () => {
    const f = fakeSpeaker();
    const seen: number[] = [];
    const n = new Narration(f.speaker, lines, { onLine: (i) => seen.push(i) });
    n.play();
    expect(n.playing).toBe(true);
    f.done(); f.done();
    expect(f.spoken).toEqual(['one', 'two', 'three']);
    expect(seen).toEqual([0, 1, 2]);
  });
  it('finishes once and stops playing', () => {
    const f = fakeSpeaker();
    const onEnd = jest.fn();
    const n = new Narration(f.speaker, lines, { onEnd });
    n.play(); f.done(); f.done(); f.done();
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(n.playing).toBe(false);
    expect(n.index).toBe(0);
  });
  it('pauses and resumes from the same line', () => {
    const f = fakeSpeaker();
    const n = new Narration(f.speaker, lines, {});
    n.play(); f.done();
    n.pause();
    expect(n.playing).toBe(false);
    expect(f.speaker.stop).toHaveBeenCalled();
    f.done();
    expect(f.spoken).toEqual(['one', 'two']);
    n.play();
    expect(f.spoken).toEqual(['one', 'two', 'two']);
  });
  it('skips forward and back within bounds', () => {
    const f = fakeSpeaker();
    const n = new Narration(f.speaker, lines, {});
    n.play();
    n.skip(5);
    expect(n.index).toBe(2);
    n.skip(-9);
    expect(n.index).toBe(0);
    expect(f.spoken.at(-1)).toBe('one');
  });
  it('skipping while paused moves the cursor without speaking', () => {
    const f = fakeSpeaker();
    const n = new Narration(f.speaker, lines, {});
    n.skip(1);
    expect(n.index).toBe(1);
    expect(f.spoken).toEqual([]);
  });
  it('loops when repeat is on', () => {
    const f = fakeSpeaker();
    const onEnd = jest.fn();
    const n = new Narration(f.speaker, ['a', 'b'], { onEnd });
    n.repeat = true;
    n.play(); f.done(); f.done();
    expect(f.spoken).toEqual(['a', 'b', 'a']);
    expect(onEnd).not.toHaveBeenCalled();
  });
  it('ignores a stale completion after stopping', () => {
    const f = fakeSpeaker();
    const n = new Narration(f.speaker, lines, {});
    n.play();
    const stale = f.done;
    n.dispose();
    stale();
    expect(f.spoken).toEqual(['one']);
  });
  it('passes voice and speed through to the speaker', () => {
    const calls: any[] = [];
    const n = new Narration({ speak: (_t, o) => calls.push(o), stop: () => {} }, lines, {});
    n.voice = 'v1'; n.speed = 1.5;
    n.play();
    expect(calls[0]).toMatchObject({ voice: 'v1', speed: 1.5 });
  });
});
