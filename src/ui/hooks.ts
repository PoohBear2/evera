import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Platform } from 'react-native';

import { dateKey } from '@/logic/time';
import { Setup } from '@/logic/summary';
import { SOUNDSCAPES } from '@/services/soundscape';
import { activeNarrator } from '@/services/voices';
import { AppState as Saved, gate, useApp } from '@/store/app';

/** Today's date and hour, checked twice a minute so screens roll over at midnight without redrawing every second. */
export function useClock() {
  const read = () => { const now = new Date(); return { today: dateKey(now), hour: now.getHours() }; };
  const [now, setNow] = useState(read);
  useEffect(() => {
    const tick = () => setNow((old) => { const next = read(); return next.today === old.today && next.hour === old.hour ? old : next; });
    const t = setInterval(tick, 30_000);
    // Coming back the next morning should already feel like the next morning.
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') tick(); });
    return () => { clearInterval(t); sub.remove(); };
  }, []);
  return now;
}

/** Android's own back button does what the arrow on screen does, instead of leaving the app halfway through. */
export function useBackButton(back: () => void) {
  const latest = useRef(back);
  latest.current = back;
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { latest.current(); return true; });
    return () => sub.remove();
  }, []);
}

/** The session the listener built, in words: narrator, sound and time, read from their real settings. */
export const setupOf = (s: Pick<Saved, 'voiceId' | 'ownVoice' | 'soundscape' | 'reminder'>): Setup => ({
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
