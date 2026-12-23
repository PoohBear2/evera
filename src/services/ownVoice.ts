import { File } from 'expo-file-system';

const SERVER = process.env.EXPO_PUBLIC_VOICE_SERVER_URL;
const root = (url: string) => url.replace(/\/+$/, '');

/** Recording your own voice needs the voice server: only it can learn a voice from a sample. */
export const ownVoiceAvailable = () => !!SERVER;

export function buildVoiceUpload(o: { serverUrl: string; id: string; audioBase64: string; format: string }) {
  return {
    url: `${root(o.serverUrl)}/voice`,
    headers: { 'Content-Type': 'application/json' } as Record<string, string>,
    body: JSON.stringify({ id: o.id, audio_base64: o.audioBase64, format: o.format }),
  };
}

export type UploadResult = { ok: true } | { ok: false; reason?: string };

/** Reads the server's answer: 422 carries why the sample cannot be used (too_short, too_quiet…). */
export async function readUpload(res: { ok: boolean; status: number; json: () => Promise<unknown> }): Promise<UploadResult> {
  if (res.ok) return { ok: true };
  if (res.status !== 422) return { ok: false };
  try {
    const body = (await res.json()) as { detail?: unknown };
    return { ok: false, reason: typeof body.detail === 'string' ? body.detail : undefined };
  } catch {
    return { ok: false };
  }
}

export async function uploadVoice(id: string, uri: string): Promise<UploadResult> {
  if (!SERVER) return { ok: false };
  try {
    const audioBase64 = await new File(uri).base64();
    const req = buildVoiceUpload({ serverUrl: SERVER, id, audioBase64, format: /\.wav$/i.test(uri) ? 'wav' : 'm4a' });
    return await readUpload(await fetch(req.url, { method: 'POST', headers: req.headers, body: req.body }));
  } catch {
    return { ok: false };
  }
}

/** Removes the sample and everything recorded with it. Best effort: the app forgets the voice either way. */
export function deleteVoice(id: string) {
  if (SERVER) fetch(`${root(SERVER)}/voice/${id}`, { method: 'DELETE' }).catch(() => {});
}
