/** Phone numbers, emails and one-time codes for sign-in. Pure. */

export type Contact = { kind: 'phone' | 'email'; value: string };

/** +14155550123 from "(415) 555-0123". Numbers without a country code are read as US/Canada. */
export function normalizePhone(input: string, defaultCountry = '1'): string | null {
  const trimmed = input.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return null;
  let full: string;
  if (trimmed.startsWith('+')) full = digits;
  else if (trimmed.startsWith('00')) full = digits.slice(2);
  else if (defaultCountry === '1' && digits.length === 11 && digits.startsWith('1')) full = digits;
  else full = defaultCountry + digits.replace(/^0+/, '');
  if (full.length < 8 || full.length > 15 || full.startsWith('0')) return null;
  if (full.startsWith('1') && full.length !== 11) return null;
  return `+${full}`;
}

export function normalizeEmail(input: string): string | null {
  const email = input.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? email : null;
}

export function toContact(kind: Contact['kind'], input: string): Contact | null {
  const value = kind === 'phone' ? normalizePhone(input) : normalizeEmail(input);
  return value ? { kind, value } : null;
}

export const CODE_LENGTH = 6;
export const cleanCode = (input: string) => input.replace(/\D/g, '').slice(0, CODE_LENGTH);
export const codeComplete = (input: string) => cleanCode(input).length === CODE_LENGTH;

/** What we show back so someone can check where the code went without the whole thing on screen. */
export function mask(c: Contact): string {
  if (c.kind === 'phone') return `••• ${c.value.slice(-4)}`;
  const [name, domain] = c.value.split('@');
  return `${name.slice(0, 1)}•••@${domain}`;
}

export const RESEND_SECONDS = 30;
export const resendIn = (sentAt: number, now: number) => Math.max(0, Math.ceil(RESEND_SECONDS - (now - sentAt) / 1000));

export const methodLabel = (method: 'apple' | 'phone' | 'email' | null | undefined, label?: string | null) =>
  method === 'phone' ? `Signed in with phone ${label ?? ''}`.trim() : method === 'email' ? `Signed in as ${label ?? 'email'}` : 'Signed in with Apple';
