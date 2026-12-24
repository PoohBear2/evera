import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

/**
 * The photo picker hands back a temporary copy that the phone is free to clear. Wall photos are copied into
 * the app's own documents, and only the file name is saved, because that folder's path changes with updates.
 */
const PREFIX = 'wall:';

export async function keepPhoto(uri: string): Promise<string> {
  if (Platform.OS === 'web') return uri;
  try {
    const ext = uri.match(/\.(\w{3,4})(?:$|\?)/)?.[1] ?? 'jpg';
    const name = `wall_${Date.now()}.${ext}`;
    await new File(uri).copy(new File(Paths.document, name));
    return PREFIX + name;
  } catch {
    return uri;
  }
}

/** Where a saved photo is right now. */
export const photoUri = (saved: string) => (saved.startsWith(PREFIX) ? new File(Paths.document, saved.slice(PREFIX.length)).uri : saved);

export function forgetPhoto(saved: string | undefined) {
  if (!saved?.startsWith(PREFIX)) return;
  try {
    const file = new File(Paths.document, saved.slice(PREFIX.length));
    if (file.exists) file.delete();
  } catch { /* already gone */ }
}
