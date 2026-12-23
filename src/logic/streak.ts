import { daysBetween } from './time';

export type Streak = { count: number; best: number; lastDay: string | null };
export const emptyStreak = (): Streak => ({ count: 0, best: 0, lastDay: null });

export function recordDay(s: Streak, day: string): Streak {
  if (s.lastDay === day) return s;
  const gap = s.lastDay ? daysBetween(s.lastDay, day) : null;
  const count = gap === 1 ? s.count + 1 : 1;
  return { count, best: Math.max(s.best, count), lastDay: day };
}

export function currentStreak(s: Streak, today: string): number {
  if (!s.lastDay) return 0;
  return daysBetween(s.lastDay, today) <= 1 ? s.count : 0;
}
