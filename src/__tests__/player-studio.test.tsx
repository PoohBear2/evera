import { act, renderHook, waitFor } from '@testing-library/react-native';

import * as Speech from 'expo-speech';

import { Story } from '@/logic/stories';
import * as neural from '@/services/neural';
import { usePlayer, warmStories } from '@/ui/usePlayer';

jest.mock('@/services/soundscape', () => ({ playSoundscape: jest.fn(), pauseSoundscape: jest.fn(), stopSoundscape: jest.fn() }));
jest.mock('@/services/neural', () => ({
  neuralReady: jest.fn(() => true),
  synthesize: jest.fn(),
  warm: jest.fn(),
  openClip: jest.fn(() => ({ play: jest.fn(), pause: jest.fn(), seekTo: jest.fn(), setRate: jest.fn(), onTime: jest.fn(), remove: jest.fn() })),
}));

const story: Story = { id: 's1', title: 'T', lines: ['One.', 'Two.', 'Three.'], category: 'peace', minutes: 1, memoryDate: 'May 2027', place: 'Lisbon' };
const synthesize = neural.synthesize as jest.Mock;

describe('the player with a studio voice', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows recording progress, then plays the recording with its real line timings', async () => {
    let finish!: (clip: neural.Clip) => void;
    let report!: (f: number) => void;
    synthesize.mockImplementation((_lines, _n, _mood, o) => {
      report = o.onProgress;
      return new Promise((resolve) => { finish = resolve; });
    });
    const { result } = await renderHook(() => usePlayer(story, jest.fn()));
    await waitFor(() => expect(synthesize).toHaveBeenCalled());
    expect(result.current.preparing).toBe(true);
    expect(result.current.studio).toBe(true);

    await act(async () => report(2 / 3));
    expect(result.current.progress).toBeCloseTo(0.667, 2);

    await act(async () => finish({ uri: 'file://clip.m4a', starts: [0.35, 3, 7], duration: 12 }));
    await waitFor(() => expect(result.current.preparing).toBe(false));
    expect(result.current.voice).toBe('studio');
    expect(result.current.total).toBeCloseTo(11.65, 2);
    expect(neural.openClip).toHaveBeenCalledWith('file://clip.m4a');
    // calm stories are read in the calm mood
    expect(synthesize.mock.calls[0][2].id).toBe('calm');
  });

  it('never swaps in the robotic device voice when the studio cannot be reached: it offers a retry', async () => {
    synthesize.mockRejectedValueOnce(new Error('Network request failed'));
    const { result } = await renderHook(() => usePlayer(story, jest.fn()));
    await waitFor(() => expect(result.current.unreachable).toBe(true));
    expect(result.current.voice).toBeUndefined();
    expect(result.current.preparing).toBe(false);
    expect(Speech.speak).not.toHaveBeenCalled();

    synthesize.mockResolvedValueOnce({ uri: 'file://clip.m4a', starts: [0.35, 3, 7], duration: 12 });
    await act(async () => result.current.retry());
    await waitFor(() => expect(result.current.voice).toBe('studio'));
    expect(result.current.unreachable).toBe(false);
  });

  it('tells the recording to stop when the listener leaves', async () => {
    let stopped!: () => boolean;
    synthesize.mockImplementation((_l, _n, _m, o) => { stopped = o.stopped; return new Promise(() => {}); });
    const { unmount } = await renderHook(() => usePlayer(story, jest.fn()));
    await waitFor(() => expect(synthesize).toHaveBeenCalled());
    expect(stopped()).toBe(false);
    await unmount();
    expect(stopped()).toBe(true);
  });

  it('asks ahead of time for stories that are about to be opened', () => {
    warmStories([story, undefined]);
    expect(neural.warm).toHaveBeenCalledTimes(1);
    expect((neural.warm as jest.Mock).mock.calls[0][0]).toEqual(story.lines);
  });
});
