import { setAudioModeAsync } from 'expo-audio';

/**
 * Puts the phone in listening mode before anything is read aloud. Without this an iPhone with its silent
 * switch on plays nothing at all, and the voice stops when the screen locks, which is how most people
 * listen with their eyes closed. It also takes the phone back out of recording mode after the microphone
 * was used, so the voice returns to the loud speaker.
 */
export async function readyToListen() {
  try {
    await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, allowsRecording: false, interruptionMode: 'doNotMix' });
  } catch { /* the voice still plays, only without the extras */ }
}
