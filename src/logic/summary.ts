import { Answers, isPartnered, PRIORITIES } from './quiz';
import { categorize, echo, PRIORITY_CATEGORY, readable, Story } from './stories';
import { DayTime, formatTime } from './time';

/** Everything onboarding says back to the person, built only from what they answered. */

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const list = (names: string[]) => (names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/** The wish in their own words, or null when it is unreadable or too long to quote. */
const wishOf = (a: Answers) => (readable(a.desire) ? echo(a.desire!) : null);
const placeOf = (a: Answers) => (readable(a.dreamPlace) ? a.dreamPlace! : null);

/** Partner first, then kids, then everyone else they named. At most four, so it stays one line. */
export function company(a: Answers): string[] {
  const partner = isPartnered(a) && a.partnerName ? [a.partnerName] : [];
  const others = a.people.filter((p) => !p.partner).map((p) => p.name);
  return [...new Set([...partner, ...a.kids.map((k) => k.name), ...others])].slice(0, 4);
}

/** The priority their wish already implies, preselected so they are not asked for it twice. */
export function suggestedPriorities(a: Answers): string[] {
  const category = categorize(a.desire);
  const match = category === 'open' ? undefined : PRIORITIES.find((p) => PRIORITY_CATEGORY[p] === category);
  return match ? [match] : [];
}

/** What the building screen says it is doing, one line at a time. */
export function buildSteps(a: Answers): string[] {
  const wish = wishOf(a);
  const place = placeOf(a);
  const who = company(a);
  return [
    wish ? `Writing “${wish}” into your future` : 'Writing your first memories',
    place ? `Setting it in ${place}` : 'Finding where it happens',
    who.length ? `Adding ${list(who)}` : 'Adding the people you love',
    'Choosing your voice',
  ];
}

export type Setup = { voice: string; sound: string | null; at: DayTime | null };
export type SummaryLine = { label: string; value: string };

/** The short recap shown right before the paywall: what they asked for, and the session they built. */
export function summaryLines(a: Answers, setup: Setup): SummaryLine[] {
  const wish = wishOf(a);
  const place = placeOf(a);
  const who = company(a);
  const home = a.home ? (place ? `${a.home} in ${place}` : a.home) : place;
  const lines: (SummaryLine | null)[] = [
    wish ? { label: 'About', value: cap(wish) } : null,
    home ? { label: 'Set in', value: home } : null,
    who.length ? { label: 'With', value: list(who) } : null,
    { label: 'Read by', value: setup.voice },
    setup.sound ? { label: 'Over', value: setup.sound } : null,
    setup.at ? { label: 'Every day at', value: formatTime(setup.at) } : null,
  ];
  return lines.filter((l): l is SummaryLine => l !== null);
}

/** The session they built, on one line. */
export const setupLine = (setup: Setup) =>
  [`Read by ${setup.voice}`, setup.sound, setup.at ? `daily at ${formatTime(setup.at)}` : null].filter(Boolean).join(' · ');

/** What every affirmation app says to everybody. Shown only next to the listener's own line, as the contrast. */
export const GENERIC_LINE = 'I am worthy of everything I desire.';

/** The line of their own first memory that could only have been written for them. */
export function ownLine(a: Answers, story: Pick<Story, 'lines'>): string {
  const marks = [placeOf(a), ...company(a), a.home?.toLowerCase()].filter((m): m is string => !!m);
  return story.lines.find((l) => marks.some((m) => l.includes(m))) ?? story.lines[0];
}

/** The first few lines of a memory: what the pre-paywall sample reads aloud. */
export const sampleLines = (story: Pick<Story, 'lines'>) => story.lines.slice(0, 3);

/**
 * Their daily routine, stated with nothing but their own numbers: the length of their memory,
 * the time they picked, and seven days in a week.
 */
export function routine(a: Answers, minutes: number, at: DayTime | null): { title: string; lines: string[] } {
  const wish = wishOf(a);
  const mins = (n: number) => `${n} ${n === 1 ? 'minute' : 'minutes'}`;
  return {
    title: at ? `${formatTime(at)}. ${cap(mins(minutes))}. Every day.` : `${cap(mins(minutes))} a day, whenever you choose.`,
    lines: [
      `That is ${mins(minutes * 7)} a week inside ${wish ? `“${wish}”` : 'the life you described'}.`,
      'A new memory every morning, written from your answers.',
    ],
  };
}

/** The paywall headline: their own wish, by name. */
export function paywallHeadline(a: Answers): string {
  const wish = wishOf(a);
  const tail = a.name ? `, ${a.name}` : '';
  return wish ? `“${cap(wish)}” starts today${tail}.` : `Your future starts today${tail}.`;
}

/** The whole case for the app in one honest line: what makes this different from affirmations written for everyone. */
export function contrastLine(a: Answers): string {
  const who = company(a);
  const place = placeOf(a);
  const about = [place ? `in ${place}` : null, who.length ? `with ${list(who)}` : null].filter(Boolean).join(', ');
  return about ? `Not affirmations written for everyone. Your own future, ${about}.` : 'Not affirmations written for everyone. Written from your answers.';
}

/** One line under the headline: how much is ready, and where it is set. */
export function paywallLine(a: Answers, count: number, first?: string): string {
  const place = placeOf(a);
  const ready = `${count} ${count === 1 ? 'memory is' : 'memories are'} written for you${place ? `, set in ${place}` : ''}.`;
  return first ? `${ready} First: “${first}”.` : ready;
}
