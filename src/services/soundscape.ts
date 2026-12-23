import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';

export const SOUNDSCAPES = [
  { id: 'none', name: 'Silence', icon: 'volume-mute-outline' },
  { id: 'rain', name: 'Rain on the window', icon: 'rainy-outline' },
  { id: 'ocean', name: 'Slow ocean', icon: 'water-outline' },
  { id: 'fire', name: 'Fireside', icon: 'flame-outline' },
  { id: 'night', name: 'Summer night', icon: 'moon-outline' },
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
    await setAudioModeAsync({ playsInSilentMode: true });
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
