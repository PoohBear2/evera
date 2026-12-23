import { daysBetween } from './time';

export const CHALLENGE_DAYS = 21;
export type Challenge = { startedOn: string; days: string[] } | null;

export const startChallenge = (today: string): Challenge => ({ startedOn: today, days: [] });

export function markChallengeDay(c: Challenge, today: string): Challenge {
  if (!c || c.days.includes(today) || c.days.length >= CHALLENGE_DAYS) return c;
  return { ...c, days: [...c.days, today] };
}

export function challengeStatus(c: Challenge, today: string) {
  if (!c) return { active: false, day: 0, doneToday: false, completed: 0, finished: false };
  const completed = c.days.length;
  return {
    active: true,
    day: Math.min(CHALLENGE_DAYS, daysBetween(c.startedOn, today) + 1),
    doneToday: c.days.includes(today),
    completed,
    finished: completed >= CHALLENGE_DAYS,
  };
}
