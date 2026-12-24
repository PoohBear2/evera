import { AudioPlayer, createAudioPlayer } from 'expo-audio';

import { readyToListen } from './audioMode';

export const SOUNDSCAPES = [
  { id: 'none', name: 'Just the voice', icon: 'volume-low-outline' },
  { id: 'rain', name: 'Rain', icon: 'rainy-outline' },
  { id: 'ocean', name: 'Ocean', icon: 'water-outline' },
  { id: 'fire', name: 'Fire', icon: 'flame-outline' },
  { id: 'night', name: 'Night', icon: 'moon-outline' },
] as const;

const SOURCES: Record<string, number> = {
  rain: require('@/assets/audio/rain.wav'),
  ocean: require('@/assets/audio/ocean.wav'),
  fire: require('@/assets/audio/fire.wav'),
  night: require('@/assets/audio/night.wav'),
};

let player: AudioPlayer | null = null;
let current = 'none';

export async function playSoundscape(id: string) {
  if (id === current && player) {
    player.play();
    return;
  }
  stopSoundscape();
  current = id;
  if (!SOURCES[id]) return;
  try {
    await readyToListen();
    // They may have picked another sound, or stopped, while the phone was getting ready.
    if (current !== id) return;
    player = createAudioPlayer(SOURCES[id]);
    player.loop = true;
    player.volume = 0.35;
    player.play();
  } catch {
    player = null;
  }
}

export function pauseSoundscape() {
  try { player?.pause(); } catch {}
}

export function stopSoundscape() {
  try { player?.pause(); player?.remove(); } catch {}
  player = null;
  current = 'none';
}
