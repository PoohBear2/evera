import { locate, shape, wishWords } from './listen';
import { Answers, isPartnered, PRIORITIES } from './quiz';
import { categorize, echo, PRIORITY_CATEGORY, readable, Story } from './stories';
import { DayTime, formatTime } from './time';

/** Everything onboarding says back to the person, built only from what they answered. */

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const list = (names: string[]) => (names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/** The wish in their own words, or null when it is unreadable, too long, or too tender to put in quotation marks. */
const wishOf = (a: Answers) => (readable(a.desire) && shape(a.desire!) !== 'heavy' ? echo(wishWords(a.desire!)) : null);
const placeOf = (a: Answers) => (readable(a.dreamPlace) ? locate(a.dreamPlace!) : null);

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
    place ? `Setting it ${place.at}` : 'Finding the light',
    who.length ? `Adding ${list(who)}` : 'Adding the little details',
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
  const home = a.home ? (place ? `${a.home} ${place.at}` : a.home) : place ? cap(place.noun) : null;
  const lines: (SummaryLine | null)[] = [
    wish ? { label: 'Your wish', value: cap(wish) } : null,
    home ? { label: 'Where', value: home } : null,
    who.length ? { label: 'With', value: list(who) } : null,
    { label: 'Read by', value: setup.voice },
    setup.sound ? { label: 'Sound', value: setup.sound } : null,
    setup.at ? { label: 'Every day', value: formatTime(setup.at) } : null,
  ];
  return lines.filter((l): l is SummaryLine => l !== null);
}

/** The moment in their own first memory that could only have been written for them. */
export function ownLine(a: Answers, story: Pick<Story, 'lines'>): string {
  // Best of all is their own wish, coming back to them as something that happened.
  const wish = wishOf(a);
  const at = wish ? story.lines.findIndex((l) => l.toLowerCase().includes(wish.toLowerCase())) : -1;
  if (at >= 0) return [story.lines[at], story.lines[at + 1]].filter(Boolean).join(' ');
  const marks = [placeOf(a)?.noun, ...company(a), a.home?.toLowerCase()].filter((m): m is string => !!m);
  const score = (l: string) => marks.filter((m) => l.includes(m)).length;
  return [...story.lines].sort((x, y) => score(y) - score(x))[0];
}

/** The first few lines of a memory: what the pre-paywall sample reads aloud. */
export const sampleLines = (story: Pick<Story, 'lines'>) => story.lines.slice(0, 3);

/** Their daily routine, in nothing but their own numbers: the length of their memory and the time they picked. */
export function routine(minutes: number, at: DayTime | null): { title: string; line: string } {
  return {
    title: at ? `Every day at ${formatTime(at)}.` : 'Whenever you need it.',
    line: `${minutes === 1 ? 'One quiet minute' : `${cap(NUMBERS[minutes] ?? String(minutes))} quiet minutes`}, just for you.`,
  };
}
const NUMBERS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/** The paywall headline. It says what is true: the memories exist. It never promises that a wish will. */
export const paywallHeadline = (a: Answers) => `Your memories are ready${a.name ? `, ${a.name}` : ''}.`;

/** Their wish, quoted above the headline. Null when it is too long to read at a glance. */
export function paywallWish(a: Answers): string | null {
  const wish = wishOf(a);
  return wish && wish.length <= 40 ? `“${cap(wish)}”` : null;
}
