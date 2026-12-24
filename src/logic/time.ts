const pad = (n: number) => String(n).padStart(2, '0');

export const dateKey = (d: Date = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** How to say hello at this hour. */
export const greeting = (hour: number) => (hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening');

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** A saved day as people say it: "Today", "Yesterday", "Tuesday", "December 3". */
export function friendlyDay(key: string, today: string): string {
  const ago = daysBetween(key, today);
  if (ago === 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  const [y, m, d] = key.split('-').map(Number);
  if (ago > 1 && ago < 7) return DAYS[new Date(y, m - 1, d).getDay()];
  return `${MONTHS[m - 1]} ${d}${y === Number(today.slice(0, 4)) ? '' : `, ${y}`}`;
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
