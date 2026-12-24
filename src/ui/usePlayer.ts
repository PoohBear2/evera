import { useEffect, useMemo, useRef, useState } from 'react';

import { estimateSeconds, Story } from '@/logic/stories';
import { dateKey } from '@/logic/time';
import { moodFor } from '@/logic/narrator';
import { readyToListen } from '@/services/audioMode';
import { AudioNarration, Narration } from '@/services/narration';
import { neuralReady, openClip, synthesize, warm } from '@/services/neural';
import { prepare, Reading, readerReady } from '@/services/reader';
import { pauseSoundscape, playSoundscape, stopSoundscape } from '@/services/soundscape';
import { activeNarrator, deviceSpeaker, resolveVoice } from '@/services/voices';
import { useApp } from '@/store/app';

export const SPEEDS = [0.8, 1, 1.2, 1.5];

type Engine = { kind: 'studio' | 'device'; n: Narration | AudioNarration; base: number; durations?: number[] };

export function usePlayer(story: Story | undefined, onEnd: () => void) {
  const voiceId = useApp((s) => s.voiceId);
  const ownId = useApp((s) => s.ownVoice?.id);
  const speed = useApp((s) => s.speed);
  const repeat = useApp((s) => s.repeat);
  const soundscape = useApp((s) => s.soundscape);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [lineElapsed, setLineElapsed] = useState(0);
  const end = useRef(onEnd);
  end.current = onEnd;
  const key = story ? `${story.id}:${story.lines.length}:${story.lines[0]}` : '';

  const [engine, setEngine] = useState<Engine | null>(null);
  const [progress, setProgress] = useState(0);
  const [unreachable, setUnreachable] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const estimated = useMemo(() => (story ? story.lines.map((l) => estimateSeconds([l], 1)) : []), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const [lengths, setLengths] = useState<Record<string, number>>({});
  const durations = engine?.durations ?? (story ? story.lines.map((l, i) => lengths[l] ?? estimated[i]) : []);
  const total = durations.reduce((a, b) => a + b, 0);

  useEffect(() => {
    if (!story) return;
    let alive = true;
    let made: Engine | null = null;
    let opening: Reading | null = null;
    setIndex(0);
    setEngine(null);
    setLengths({});
    setProgress(0);
    setUnreachable(false);
    const events = {
      onLine: (i: number) => { setIndex(i); setLineElapsed(0); },
      onState: setPlaying,
      onEnd: () => { setIndex(0); end.current(); },
      onError: () => setUnreachable(true),
    };
    const n = activeNarrator(useApp.getState());
    const mood = moodFor(story);
    (async () => {
      await readyToListen();
      if (!alive) return;
      let next: Engine | null = null;
      if (neuralReady()) {
        try {
          const clip = await synthesize(story.lines, n, mood, { onProgress: (f) => { if (alive) setProgress(f); }, stopped: () => !alive });
          if (!alive) return;
          const ends = [...clip.starts.slice(1), clip.duration];
          next = { kind: 'studio', n: new AudioNarration(openClip(clip.uri), clip.starts, events), base: 1, durations: clip.starts.map((s, i) => Math.max(0, ends[i] - s)) };
        } catch {
          // A studio voice was promised, so never swap in the phone's robotic one: say so and let them retry.
          if (alive) setUnreachable(true);
          return;
        }
      }
      if (!next && readerReady()) {
        const reading = new Reading(story.lines, n, mood, (line, seconds) => { if (alive) setLengths((all) => ({ ...all, [line]: seconds })); });
        opening = reading;
        try {
          await reading.begin();
          if (!alive) return;
          next = { kind: 'studio', n: new Narration(reading, story.lines, events), base: 1 };
        } catch {
          reading.close();
          if (!alive) return;
        }
      }
      if (!next) {
        const voice = await resolveVoice(n);
        if (!alive) return;
        const device = new Narration(deviceSpeaker, story.lines, events);
        device.voice = voice;
        device.pitch = n.pitch * mood.pitch;
        next = { kind: 'device', n: device, base: n.pace * mood.pace };
      }
      if (!alive) { next.n.dispose(); return; }
      made = next;
      next.n.speed = next.base * useApp.getState().speed;
      next.n.repeat = useApp.getState().repeat;
      setEngine(next);
      next.n.play();
      useApp.getState().markPlayed(story.id, dateKey());
    })();
    return () => {
      alive = false;
      if (made) made.n.dispose();
      else opening?.close();
      stopSoundscape();
    };
  }, [key, voiceId, ownId, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!engine) return;
    engine.n.speed = engine.base * speed;
    engine.n.repeat = repeat;
  }, [engine, speed, repeat]);

  useEffect(() => {
    if (playing) playSoundscape(soundscape);
    else pauseSoundscape();
  }, [playing, soundscape]);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setLineElapsed((e) => e + 0.5 * speed), 500);
    return () => clearInterval(t);
  }, [playing, speed]);

  const before = durations.slice(0, index).reduce((a, b) => a + b, 0);
  const elapsed = Math.min(total, before + Math.min(lineElapsed, durations[index] ?? 0));
  return {
    index, playing, elapsed, total, preparing: !!story && !engine && !unreachable, unreachable, retry: () => { if (!engine) return setAttempt((a) => a + 1); setUnreachable(false); engine.n.play(); }, progress, studio: neuralReady() || readerReady(), voice: engine?.kind,
    toggle: () => { setUnreachable(false); engine?.n.toggle(); },
    skip: (d: number) => engine?.n.skip(d),
    seek: (i: number) => engine?.n.seek(i),
  };
}

/** Start recording these memories in the chosen voice before anyone taps them. */
export function warmStories(stories: (Story | undefined)[]) {
  const n = activeNarrator(useApp.getState());
  if (!neuralReady()) {
    // The voice inside the phone is quick, so only the opening of the likeliest one is made early.
    const next = stories.find(Boolean);
    if (next) prepare(next.lines, n, moodFor(next));
    return;
  }
  for (const s of stories) if (s) warm(s.lines, n, moodFor(s));
}
