import { Contact, mask } from '@/logic/contact';
import { useApp } from '@/store/app';

/**
 * Sign in with a one-time code sent by text or email. Uses Supabase Auth (free tier covers email; texts need
 * an SMS provider connected in the Supabase dashboard). Set EXPO_PUBLIC_SUPABASE_URL and
 * EXPO_PUBLIC_SUPABASE_ANON_KEY in .env.local. The anon key is meant to ship inside apps.
 */
const URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const DEV_CODE = '000000';
export type OtpMode = 'live' | 'dev' | 'off';
/** live: codes are really sent. dev: development builds with no backend, where DEV_CODE is accepted. */
export const otpMode = (): OtpMode => (URL && KEY ? 'live' : __DEV__ ? 'dev' : 'off');

const root = (url: string) => url.replace(/\/+$/, '');
const headers = (key: string) => ({ 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${key}` });

export function buildSendRequest(o: { url: string; key: string; contact: Contact }) {
  const body = o.contact.kind === 'phone' ? { phone: o.contact.value, channel: 'sms', create_user: true } : { email: o.contact.value, create_user: true };
  return { url: `${root(o.url)}/auth/v1/otp`, headers: headers(o.key), body: JSON.stringify(body) };
}

export function buildVerifyRequest(o: { url: string; key: string; contact: Contact; code: string }) {
  const body = o.contact.kind === 'phone' ? { type: 'sms', phone: o.contact.value, token: o.code } : { type: 'email', email: o.contact.value, token: o.code };
  return { url: `${root(o.url)}/auth/v1/verify`, headers: headers(o.key), body: JSON.stringify(body) };
}

export type OtpResult = { ok: true } | { ok: false; reason: 'rate' | 'wrong_code' | 'network' | 'unavailable' | 'failed' };

const reasonFor = (status: number): 'rate' | 'wrong_code' | 'failed' => (status === 429 ? 'rate' : status === 401 || status === 403 || status === 422 || status === 400 ? 'wrong_code' : 'failed');

export async function sendCode(contact: Contact): Promise<OtpResult> {
  const mode = otpMode();
  if (mode === 'off') return { ok: false, reason: 'unavailable' };
  if (mode === 'dev') return { ok: true };
  try {
    const req = buildSendRequest({ url: URL!, key: KEY!, contact });
    const res = await fetch(req.url, { method: 'POST', headers: req.headers, body: req.body });
    if (res.ok) return { ok: true };
    return { ok: false, reason: res.status === 429 ? 'rate' : 'failed' };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

export async function verifyCode(contact: Contact, code: string): Promise<OtpResult> {
  const mode = otpMode();
  if (mode === 'off') return { ok: false, reason: 'unavailable' };
  let userId: string | undefined;
  if (mode === 'dev') {
    if (code !== DEV_CODE) return { ok: false, reason: 'wrong_code' };
    userId = `dev-${contact.kind}-account`;
  } else {
    try {
      const req = buildVerifyRequest({ url: URL!, key: KEY!, contact, code });
      const res = await fetch(req.url, { method: 'POST', headers: req.headers, body: req.body });
      if (!res.ok) return { ok: false, reason: reasonFor(res.status) };
      userId = ((await res.json()) as { user?: { id?: string } }).user?.id;
      if (!userId) return { ok: false, reason: 'failed' };
    } catch {
      return { ok: false, reason: 'network' };
    }
  }
  useApp.getState().setSignedIn(userId, contact.kind, mask(contact));
  return { ok: true };
}

const SAY: Record<string, string> = {
  rate: 'Too many tries just now. Wait a minute and try again.',
  wrong_code: 'That code did not match. Check it and try again.',
  network: 'I could not connect. Check your connection and try again.',
  unavailable: 'This way of signing in is not available right now.',
  failed: 'Something went wrong on our side. Please try again.',
};
export const explainOtp = (reason: string) => SAY[reason] ?? SAY.failed;
