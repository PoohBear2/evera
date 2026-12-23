const pad = (n: number) => String(n).padStart(2, '0');

export const dateKey = (d: Date = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function msUntilMidnight(now: Date = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
}

export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

/** Whole days from key a to key b (b - a), using calendar dates. */
export function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}

/** A time of day, as the daily reminder stores it. */
export type DayTime = { hour: number; minute: number };
/** "7:30 am" */
export const formatTime = (t: DayTime) => `${((t.hour + 11) % 12) + 1}:${pad(t.minute)} ${t.hour < 12 ? 'am' : 'pm'}`;
/** The times offered for the daily reminder. */
export const REMINDER_TIMES: DayTime[] = [{ hour: 6, minute: 30 }, { hour: 7, minute: 30 }, { hour: 8, minute: 30 }, { hour: 12, minute: 30 }, { hour: 21, minute: 0 }, { hour: 22, minute: 30 }];

export const formatClock = (seconds: number) => `${pad(Math.floor(Math.max(0, seconds) / 60))}:${pad(Math.floor(Math.max(0, seconds) % 60))}`;
