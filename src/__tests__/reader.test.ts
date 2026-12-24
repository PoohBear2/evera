import { NARRATORS } from '@/services/voices';
import { Reading, readerReady } from '@/services/reader';

const mockSaid: string[] = [];
const mockDispose = jest.fn();
let mockFail = false;
jest.mock('react-native-executorch', () => ({
  setTelemetryEnabled: jest.fn(),
  createKokoroTextToSpeech: jest.fn(async () => ({
    dispose: mockDispose,
    synthesize: (text: string) => {
      let given = false;
      const next = async () => {
        if (mockFail) throw new Error('no memory');
        if (given) return { done: true, value: undefined };
        given = true;
        mockSaid.push(text);
        return { done: false, value: { audio: new Float32Array(2400).fill(0.2), sampleRate: 24000 } };
      };
      return { [Symbol.asyncIterator]: () => ({ next }) };
    },
  })),
}));
jest.mock('@/services/voiceFiles', () => ({ voiceFiles: jest.fn(async (accent: string) => ({ accent })) }));

const mockSounds: { uri: string; end: () => void; removed: boolean }[] = [];
jest.mock('@/services/neural', () => ({
  openClip: jest.fn((uri: string) => {
    const sound = { uri, end: () => {}, removed: false };
    mockSounds.push(sound);
    return { play: jest.fn(), pause: jest.fn(), seekTo: jest.fn(), setRate: jest.fn(), remove: () => { sound.removed = true; }, onTime: (cb: (t: number, done: boolean) => void) => { sound.end = () => cb(1, true); } };
  }),
}));

const mood = { id: 'calm' as const, pace: 0.86, pitch: 1, stability: 0.6, style: 0.1 };
const settle = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };
const LINES = ['The door opens.', 'I can hear the sea.', 'We are home.'];

describe('the voice inside the phone', () => {
  beforeEach(() => { jest.useFakeTimers(); mockSaid.length = 0; mockSounds.length = 0; mockFail = false; mockDispose.mockClear(); });
  afterEach(async () => { await settle(); jest.runAllTimers(); jest.useRealTimers(); });

  it('is available when the engine is', () => expect(readerReady()).toBe(true));

  it('plays the first line at once and prepares the rest while it is heard', async () => {
    const r = new Reading(LINES, NARRATORS[0], mood);
    await r.begin();
    expect(mockSaid).toEqual([LINES[0]]);
    const done = jest.fn();
    r.speak(LINES[0], { speed: 1 }, done);
    await settle();
    expect(mockSounds).toHaveLength(1);
    expect(mockSaid).toEqual(LINES);
    mockSounds[0].end();
    expect(done).toHaveBeenCalledTimes(1);
    r.close();
  });

  it('stays silent if the listener paused before the line was ready', async () => {
    const r = new Reading(LINES, NARRATORS[0], mood);
    r.speak(LINES[0], { speed: 1 }, jest.fn());
    r.stop();
    await settle();
    expect(mockSounds).toHaveLength(0);
    r.close();
  });

  it('lets the memory go once nobody is listening', async () => {
    const r = new Reading(LINES, NARRATORS[0], mood);
    await r.begin();
    await settle();
    expect(mockDispose).not.toHaveBeenCalled();
    jest.advanceTimersByTime(13_000);
    expect(mockDispose).toHaveBeenCalledTimes(1);
    r.close();
  });

  it('says so when a line cannot be read, and can be asked again', async () => {
    mockFail = true;
    const r = new Reading(LINES, NARRATORS[0], mood);
    const failed = jest.fn();
    r.speak(LINES[0], { speed: 1 }, jest.fn(), failed);
    await settle();
    expect(failed).toHaveBeenCalledTimes(1);
    mockFail = false;
    r.speak(LINES[0], { speed: 1 }, jest.fn(), failed);
    await settle();
    expect(mockSounds).toHaveLength(1);
    r.close();
  });
});
