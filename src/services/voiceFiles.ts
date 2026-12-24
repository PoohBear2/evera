/* eslint-disable @typescript-eslint/no-require-imports -- these are files to ship, not code */
import { Asset } from 'expo-asset';

/** The reading voice, shipped inside the app. Fetched by scripts/get-voice.mjs; loaded only when something is read. */
const SHARED = { synthesizer: require('@/assets/voice/synthesizer.pte'), durations: require('@/assets/voice/durations.pte'), grammar: require('@/assets/voice/grammar.bin') };
const ACCENTS = {
  us: { words: require('@/assets/voice/us-words.bin'), sounds: require('@/assets/voice/us-sounds.pte') },
  gb: { words: require('@/assets/voice/gb-words.bin'), sounds: require('@/assets/voice/gb-sounds.pte') },
};
const VOICES = {
  us: { aurora: require('@/assets/voice/aurora.bin'), wren: require('@/assets/voice/wren.bin'), rio: require('@/assets/voice/rio.bin'), atlas: require('@/assets/voice/atlas.bin') },
  gb: { isla: require('@/assets/voice/isla.bin'), sol: require('@/assets/voice/sol.bin') },
};
export type Accent = keyof typeof ACCENTS;

/** A plain path on this phone, which is what the voice engine reads from. */
async function onPhone(file: number): Promise<string> {
  const asset = await Asset.fromModule(file).downloadAsync();
  if (!asset.localUri) throw new Error(`${asset.name} is missing`);
  return decodeURI(asset.localUri.replace(/^file:\/\//, ''));
}

export async function voiceFiles(accent: Accent) {
  const voices = Object.entries(VOICES[accent]);
  const [synthesizer, durationPredictor, taggerSource, lexiconSource, neuralModelSource, ...paths] = await Promise.all(
    [SHARED.synthesizer, SHARED.durations, SHARED.grammar, ACCENTS[accent].words, ACCENTS[accent].sounds, ...voices.map(([, file]) => file)].map(onPhone),
  );
  return {
    name: 'kokoro' as const,
    modelPaths: { durationPredictor, synthesizer },
    phonemizer: { lang: accent === 'gb' ? 'en-gb' as const : 'en-us' as const, taggerSource, lexiconSource, neuralModelSource },
    voices: Object.fromEntries(voices.map(([id], i) => [id, paths[i]])) as Record<string, string>,
  };
}
