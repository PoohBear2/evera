import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { dateKey, msUntilMidnight } from '@/logic/time';
import { Setup } from '@/logic/summary';
import { SOUNDSCAPES } from '@/services/soundscape';
import { activeNarrator } from '@/services/voices';
import { AppState, gate, useApp } from '@/store/app';

/** Today's date key, refreshed every second so screens roll over at midnight. */
export function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return { today: dateKey(now), untilMidnight: msUntilMidnight(now) };
}

/** The session the listener built, in words: narrator, sound and time, read from their real settings. */
export const setupOf = (s: Pick<AppState, 'voiceId' | 'ownVoice' | 'soundscape' | 'reminder'>): Setup => ({
  voice: activeNarrator(s).name,
  sound: s.soundscape === 'none' ? null : SOUNDSCAPES.find((x) => x.id === s.soundscape)?.name ?? null,
  at: s.reminder,
});

/** Goes to the one screen that belongs to this person right now: their onboarding step, the paywall, or the app. */
export const goHome = () => router.replace(gate(useApp.getState()) as any);

/** Opens the player on a story and queues the rest of the list behind it. */
export function openStory(id: string, list: string[] = []) {
  const at = list.indexOf(id);
  useApp.getState().setQueue(at >= 0 ? list.slice(at + 1) : []);
  router.push(`/story/${id}` as any);
}
