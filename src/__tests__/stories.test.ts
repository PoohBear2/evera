import { emptyAnswers } from '@/logic/quiz';
import { categorize, dailyMemory, estimateSeconds, forYou, reflect, rewriteStory, writeSet, writeStory } from '@/logic/stories';
import { dailyDeck } from '@/logic/affirmations';

const profile = {
  ...emptyAnswers(),
  name: 'Mickey', city: 'NYC', age: 28, desire: 'financial freedom', why: 'I want to stop worrying about rent',
  relationship: 'relationship' as const, partnerName: 'Lexi',
  people: [{ id: 'p', name: 'Lexi', note: 'kind', partner: true }],
  dreamPlace: 'Lisbon', home: 'Beachfront Villa', priorities: ['Wealth', 'Love'], work: 'designer',
};
const flat = (s: { title: string; lines: string[] }) => s.title + ' ' + s.lines.join(' ');

describe('categorize', () => {
  it.each([
    ['I want to find my soulmate', 'love'],
    ['Make more money and be debt free', 'wealth'],
    ['Get promoted to director', 'career'],
    ['feel confident in my body', 'confidence'],
    ['a house by the sea', 'home'],
    ['calm and inner peace', 'peace'],
    ['qwrtpsdf', 'open'],
  ])('%s -> %s', (text, cat) => expect(categorize(text)).toBe(cat));
});

describe('story writer', () => {
  it('never puts the same title on Home twice', () => {
    for (const home of ['Beachfront Villa', 'Cozy Cottage']) for (const day of ['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26']) {
      const who = { ...profile, home, desire: 'a house by the sea' };
      const today = dailyMemory(who, day);
      const feed = forYou(who, 6, [today.title]);
      expect(new Set([today, ...feed].map((s) => s.title)).size).toBe(7);
      expect(feed.map((s) => s.title)).not.toContain(dailyMemory(who, '2027-01-01', false, feed.map((s) => s.title)).title);
    }
  });

  it('writes a personalised future memory', () => {
    const s = writeStory(profile, 'financial freedom', 1);
    expect(s.lines.length).toBeGreaterThanOrEqual(12);
    expect(flat(s)).toMatch(/Lisbon/);
    expect(flat(s)).toMatch(/Lexi/);
    expect(s.category).toBe('wealth');
    expect(s.minutes).toBeGreaterThanOrEqual(1);
    expect(s.memoryDate).toMatch(/\d{4}/);
  });
  it('never leaks template tokens or blanks', () => {
    for (let seed = 0; seed < 40; seed++) {
      for (const d of ['love', 'money', 'my career', 'confidence', 'a home', 'peace', 'zzz']) {
        const text = flat(writeStory(seed % 2 ? profile : emptyAnswers(), d, seed));
        expect(text).not.toMatch(/undefined|null|\{|\}|NaN/);
        expect(text).not.toMatch(/\s{2,}| ,| \./);
      }
    }
  });
  it('is deterministic for a seed and varies across seeds', () => {
    expect(writeStory(profile, 'love', 3)).toEqual(writeStory(profile, 'love', 3));
    expect(writeStory(profile, 'love', 3).lines).not.toEqual(writeStory(profile, 'love', 4).lines);
  });
  it('does not mention a partner for single people', () => {
    const single = { ...profile, relationship: 'single' as const, partnerName: undefined, people: [] };
    for (let seed = 0; seed < 20; seed++) expect(flat(writeStory(single, 'love', seed))).not.toMatch(/Lexi/);
  });
  it('writes a set of four distinct stories', () => {
    const set = writeSet(profile, 'living in the countryside', 4, 9);
    expect(set).toHaveLength(4);
    expect(new Set(set.map((s) => s.title)).size).toBe(4);
    expect(new Set(set.map((s) => s.id)).size).toBe(4);
    set.forEach((s) => expect(s.prompt).toBe('living in the countryside'));
  });
  it('gives one daily memory per day', () => {
    expect(dailyMemory(profile, '2026-11-21').id).toBe(dailyMemory(profile, '2026-11-21').id);
    expect(dailyMemory(profile, '2026-11-21').lines).not.toEqual(dailyMemory(profile, '2026-11-22').lines);
  });
  it('builds a for-you feed from priorities', () => {
    const feed = forYou(profile, 6);
    expect(feed).toHaveLength(6);
    expect(feed.map((s) => s.category)).toEqual(expect.arrayContaining(['wealth', 'love']));
  });
  it('rewrites a story with new instructions but keeps its identity', () => {
    const s = writeStory(profile, 'love', 2);
    const r = rewriteStory(profile, s, { title: 'Sunday in Kyoto', instructions: 'set it in Kyoto with my dog Biscuit' });
    expect(r.id).toBe(s.id);
    expect(r.title).toBe('Sunday in Kyoto');
    expect(r.lines).not.toEqual(s.lines);
    expect(flat(r)).toMatch(/Kyoto/);
    expect(r.instructions).toBe('set it in Kyoto with my dog Biscuit');
  });
  it('moves an untouched title to the new place when a rewrite changes the setting', () => {
    const s = { ...writeStory(profile, 'a calm home', 3), title: 'Golden Hour in Lisbon', place: 'Lisbon' };
    const r = rewriteStory(profile, s, { title: s.title, instructions: 'set it in Kyoto' });
    expect(r.place).toBe('Kyoto');
    expect(r.title).toBe('Golden Hour in Kyoto');
    const kept = rewriteStory(profile, s, { title: 'My Own Title in Lisbon', instructions: 'set it in Kyoto' });
    expect(kept.title).toBe('My Own Title in Lisbon');
  });
  it('estimates listening time from words and speed', () => {
    const s = writeStory(profile, 'love', 2);
    expect(estimateSeconds(s.lines, 2)).toBeLessThan(estimateSeconds(s.lines, 1));
  });
});

describe('reflection', () => {
  it('uses the name and responds to the desire', () => {
    const r = reflect(profile);
    expect(r).toMatch(/Mickey/);
    expect(r.length).toBeGreaterThan(60);
    expect(r.split(/(?<=[.!?])\s+/).length).toBeLessThanOrEqual(3);
  });
  it('stays gentle when the answer is unreadable', () => {
    const r = reflect({ ...profile, desire: 'hdksjdbbfisks', why: 'jxldjshdbf' });
    expect(r).toMatch(/Mickey/);
    expect(r).not.toMatch(/hdksjdbbfisks/);
  });
});

describe('affirmations', () => {
  it('deals a stable deck per day that changes daily', () => {
    const a = dailyDeck(profile, '2026-11-21');
    expect(a).toHaveLength(7);
    expect(dailyDeck(profile, '2026-11-21')).toEqual(a);
    expect(dailyDeck(profile, '2026-11-22').map((x) => x.text)).not.toEqual(a.map((x) => x.text));
    expect(new Set(a.map((x) => x.id)).size).toBe(7);
    a.forEach((x) => { expect(x.text.length).toBeGreaterThan(20); expect(x.tag).toBeTruthy(); });
  });
});

describe('matching a wish to its picture', () => {
  it.each([['Our own garden', 'home'], ['The keys to my own place', 'home'], ['A sunny new kitchen', 'home'], ['Paying off my car', 'wealth'], ['A wedding on the beach', 'love']])('%s is about %s', (wish, about) => {
    expect(categorize(wish)).toBe(about);
  });
});

it('keeps the day when a memory is told again', () => {
  const who = { name: 'Maya', people: [], children: [] } as unknown as Parameters<typeof writeSet>[0];
  const [first] = writeSet(who, 'Sunday lunch with mom');
  const again = rewriteStory(who, first, { instructions: 'Softer, with my dog Biscuit' });
  expect(again.memoryDate).toBe(first.memoryDate);
  expect(again.lines.join(' ')).toMatch(/dog Biscuit/);
});
