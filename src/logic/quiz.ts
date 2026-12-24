import { asName, locate } from './listen';

export type Person = { id: string; name: string; note: string; partner?: boolean };
export type Child = { id: string; name: string; age: number };
export type Relationship = 'single' | 'dating' | 'relationship' | 'married' | 'complicated';

export type Answers = {
  name?: string; city?: string; age?: number;
  hasKids?: boolean; kids: Child[];
  desire?: string; why?: string; obstacle?: string;
  relationship?: Relationship;
  partnerName?: string; partnerNote?: string; people: Person[];
  work?: string;
  priorities: string[]; dreamPlace?: string; home?: string; loveFeeling?: string;
  /** Small things they love, added in the profile: matcha, vinyl, early swims. */
  lifestyle?: string[];
};

/**
 * Questions collect an answer. 'voice', 'sound' and 'time' set up the real product (they save straight to the
 * listener's settings). 'reflection' and 'beat' are the short moments where the app answers back.
 */
export type StepKind = 'text' | 'number' | 'choice' | 'multi' | 'kids' | 'people' | 'reflection' | 'beat' | 'voice' | 'sound' | 'time';
export type Option = { label: string; value: string | boolean };
export type Step = {
  id: string;
  kind: StepKind;
  field?: keyof Answers;
  title: (a: Answers) => string;
  body?: (a: Answers) => string;
  placeholder?: string;
  options?: Option[];
  when?: (a: Answers) => boolean;
  multiline?: boolean;
};

export const emptyAnswers = (): Answers => ({ kids: [], people: [], priorities: [] });

export const isPartnered = (a: Answers) =>
  a.relationship === 'dating' || a.relationship === 'relationship' || a.relationship === 'married';

const you = (a: Answers) => (a.name ? `${a.name}, ` : '');
const opts = (...labels: string[]): Option[] => labels.map((label) => ({ label, value: label }));

export const HOME_TYPES = ['Luxury Penthouse', 'Beachfront Villa', 'Modern Loft', 'Cozy Cottage', 'Suburban Mansion', 'Farmhouse', 'Cabin', 'Tiny Home'];
export const PRIORITIES = ['Love', 'Wealth', 'Career', 'Confidence', 'Health', 'Family', 'Peace', 'Adventure', 'Friendship', 'Creativity'];

/**
 * One short question per screen, and only questions whose answer is used: each one ends up in the
 * memories, the narrator choice or the profile. Later questions use earlier answers. The last
 * steps are not questions: the listener builds their own session (voice, sound, time of day).
 */
export const STEPS: Step[] = [
  { id: 'name', kind: 'text', field: 'name', title: () => 'What should I call you?', placeholder: 'Your name' },
  { id: 'city', kind: 'text', field: 'city', title: (a) => `${you(a)}where do you live?`.replace(/^w/, 'W'), placeholder: 'Your city' },
  { id: 'age', kind: 'number', field: 'age', title: () => 'How old are you?', placeholder: '28' },
  { id: 'hasKids', kind: 'choice', field: 'hasKids', title: () => 'Do you have children?', options: [{ label: 'Yes', value: true }, { label: 'No', value: false }] },
  { id: 'kids', kind: 'kids', field: 'kids', title: () => 'Tell me about them.', when: (a) => a.hasKids === true },
  { id: 'desire', kind: 'text', field: 'desire', title: () => 'What do you want most?', placeholder: 'A love that stays', multiline: true },
  { id: 'why', kind: 'text', field: 'why', title: () => 'Why does it matter to you?', placeholder: 'I’m ready to feel at home', multiline: true },
  { id: 'reflectWhy', kind: 'reflection', title: () => '' },
  { id: 'obstacle', kind: 'text', field: 'obstacle', title: () => 'What feels hard right now?', placeholder: 'Doubt, timing, fear', multiline: true },
  { id: 'relationship', kind: 'choice', field: 'relationship', title: () => 'Is there someone special?', options: [
    { label: 'Single', value: 'single' }, { label: 'Dating', value: 'dating' }, { label: 'In a relationship', value: 'relationship' },
    { label: 'Married', value: 'married' }, { label: "It’s complicated", value: 'complicated' }] },
  { id: 'partnerName', kind: 'text', field: 'partnerName', title: () => 'What’s their name?', placeholder: 'Their name', when: isPartnered },
  { id: 'partnerNote', kind: 'text', field: 'partnerNote', title: (a) => `What do you love about ${a.partnerName || 'them'}?`, placeholder: 'The way they laugh', when: isPartnered, multiline: true },
  { id: 'people', kind: 'people', field: 'people', title: () => 'Who else do you love?' },
  { id: 'work', kind: 'text', field: 'work', title: () => 'What do you do?', placeholder: 'Teacher, nurse, student' },
  { id: 'priorities', kind: 'multi', field: 'priorities', title: () => 'What matters most to you?', options: opts(...PRIORITIES) },
  { id: 'dreamPlace', kind: 'text', field: 'dreamPlace', title: () => 'Where do you see yourself living?', placeholder: 'Lisbon, or by the sea' },
  { id: 'home', kind: 'choice', field: 'home', title: (a) => (a.dreamPlace ? `Your home ${locate(a.dreamPlace).at}?` : 'And your home?'), options: opts(...HOME_TYPES) },
  { id: 'loveFeeling', kind: 'text', field: 'loveFeeling', title: (a) => `${you(a)}how do you want to feel in ${isPartnered(a) ? 'your relationship' : 'love'}?`.replace(/^h/, 'H'), placeholder: 'Safe, chosen, adored', multiline: true },
  { id: 'beatYours', kind: 'beat', title: () => 'Here’s a glimpse.' },
  { id: 'voice', kind: 'voice', title: () => 'Who should read to you?' },
  { id: 'sound', kind: 'sound', title: () => 'Add a little atmosphere?' },
  { id: 'time', kind: 'time', title: () => 'When should I check in?' },
  { id: 'beatRoutine', kind: 'beat', title: () => '' },
];

export const stepById = (id: string): Step => {
  const s = STEPS.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown step ${id}`);
  return s;
};

export const activeSteps = (a: Answers) => STEPS.filter((s) => !s.when || s.when(a));

export function nextStepId(id: string, a: Answers): string | null {
  const list = activeSteps(a);
  const i = list.findIndex((s) => s.id === id);
  if (i === -1) {
    // current step became inactive: continue from its position in the full list
    const from = STEPS.findIndex((s) => s.id === id);
    return STEPS.slice(from + 1).find((s) => !s.when || s.when(a))?.id ?? null;
  }
  return list[i + 1]?.id ?? null;
}

export function prevStepId(id: string, a: Answers): string | null {
  const list = activeSteps(a);
  const i = list.findIndex((s) => s.id === id);
  return i > 0 ? list[i - 1].id : null;
}

export function progress(id: string, a: Answers): number {
  const list = activeSteps(a);
  const i = Math.max(0, list.findIndex((s) => s.id === id));
  return i / list.length;
}

export function validate(step: Step, value: unknown): string | null {
  switch (step.kind) {
    case 'text':
      return typeof value === 'string' && value.trim().length > 0 ? null : 'A few words is all it takes';
    case 'number': {
      const n = Number(value);
      if (!/^\d+$/.test(String(value).trim()) || !Number.isFinite(n)) return 'Just the number is perfect';
      if (n < 13 || n > 120) return 'Evera is for ages 13 and up';
      return null;
    }
    case 'choice':
      return value === undefined || value === null || value === '' ? 'Choose one to continue' : null;
    case 'multi':
      return Array.isArray(value) && value.length > 0 ? null : 'Choose at least one';
    case 'kids':
      return Array.isArray(value) && value.length > 0 ? null : 'Add at least one child';
    default:
      return null;
  }
}

/** Answers that are the name of a person or a place. */
const NAMES = new Set(['name', 'city', 'partnerName']);

export function applyAnswer(a: Answers, step: Step, value: unknown): Answers {
  if (!step.field) return a;
  let v: unknown = value;
  if (step.kind === 'text') v = NAMES.has(step.id) ? asName(String(value)) : String(value).trim();
  if (step.kind === 'number') v = Number(value);
  let next: Answers = { ...a, [step.field]: v };

  if (step.id === 'hasKids' && v === false) next.kids = [];
  if (step.id === 'relationship' && !isPartnered(next)) {
    next = { ...next, partnerName: undefined, partnerNote: undefined, people: next.people.filter((p) => !p.partner) };
  }
  if ((step.id === 'partnerName' || step.id === 'partnerNote') && next.partnerName) {
    const partner: Person = { id: 'partner', name: next.partnerName, note: next.partnerNote ?? '', partner: true };
    next.people = [partner, ...next.people.filter((p) => !p.partner)];
  }
  return next;
}
