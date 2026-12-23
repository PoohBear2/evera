import { dateKey, formatCountdown, msUntilMidnight } from '@/logic/time';
import { currentStreak, emptyStreak, recordDay } from '@/logic/streak';
import { challengeStatus, CHALLENGE_DAYS, markChallengeDay, startChallenge } from '@/logic/challenge';

describe('time', () => {
  it('makes local date keys', () => expect(dateKey(new Date(2026, 10, 21, 23, 59))).toBe('2026-11-21'));
  it('counts down to the next local midnight', () => {
    expect(msUntilMidnight(new Date(2026, 10, 21, 23, 0, 0))).toBe(3600_000);
  });
  it('formats a countdown', () => {
    expect(formatCountdown(6 * 3600_000 + 5 * 60_000 + 23_000)).toBe('06:05:23');
    expect(formatCountdown(-5)).toBe('00:00:00');
  });
});

describe('streak', () => {
  it('starts at one and grows on consecutive days', () => {
    let s = recordDay(emptyStreak(), '2026-11-20');
    expect(s.count).toBe(1);
    s = recordDay(s, '2026-11-21');
    expect(s.count).toBe(2);
    expect(s.best).toBe(2);
  });
  it('does not double count the same day', () => {
    let s = recordDay(emptyStreak(), '2026-11-21');
    s = recordDay(s, '2026-11-21');
    expect(s.count).toBe(1);
  });
  it('resets after a missed day but keeps the best', () => {
    let s = recordDay(recordDay(emptyStreak(), '2026-11-18'), '2026-11-19');
    s = recordDay(s, '2026-11-21');
    expect(s.count).toBe(1);
    expect(s.best).toBe(2);
  });
  it('shows zero once the streak has lapsed', () => {
    const s = recordDay(emptyStreak(), '2026-11-18');
    expect(currentStreak(s, '2026-11-19')).toBe(1);
    expect(currentStreak(s, '2026-11-20')).toBe(0);
  });
  it('handles month and year boundaries', () => {
    const s = recordDay(recordDay(emptyStreak(), '2026-12-31'), '2027-01-01');
    expect(s.count).toBe(2);
  });
});

describe('21-day challenge', () => {
  it('tracks days from the start date', () => {
    let c = startChallenge('2026-11-21');
    expect(challengeStatus(c, '2026-11-21')).toMatchObject({ day: 1, doneToday: false, completed: 0, finished: false });
    c = markChallengeDay(c, '2026-11-21');
    c = markChallengeDay(c, '2026-11-21');
    expect(challengeStatus(c, '2026-11-21')).toMatchObject({ doneToday: true, completed: 1 });
    expect(challengeStatus(c, '2026-11-23').day).toBe(3);
  });
  it('finishes after 21 completed days', () => {
    let c = startChallenge('2026-11-01');
    for (let i = 1; i <= CHALLENGE_DAYS; i++) c = markChallengeDay(c, `2026-11-${String(i).padStart(2, '0')}`);
    expect(challengeStatus(c, '2026-11-21').finished).toBe(true);
  });
  it('ignores days when no challenge is running', () => {
    expect(markChallengeDay(null, '2026-11-21')).toBeNull();
  });
});
