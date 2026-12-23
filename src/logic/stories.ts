import { Answers, isPartnered } from './quiz';
import { hash, rng, shuffled } from './rng';

export type Category = 'love' | 'wealth' | 'career' | 'confidence' | 'home' | 'peace' | 'open';
export type Story = {
  id: string; title: string; lines: string[]; category: Category; minutes: number;
  memoryDate: string; place: string; prompt?: string; instructions?: string;
};

const KEYWORDS: [Category, RegExp][] = [
  ['wealth', /\b(money|rich|wealth\w*|financ\w*|debt|income|salary|million\w*|abundan\w*|afford|savings?|rent)\b/i],
  ['career', /\b(career|job|work|promot\w*|business|startup|founder|compan\w*|boss|client\w*|launch\w*|book deal|degree|school|exam\w*)\b/i],
  ['confidence', /\b(confiden\w*|body|beaut\w*|self[- ]?(love|worth|esteem)|worthy|glow\w*|health\w*|fit|strong|weight|skin|brave)\b/i],
  ['love', /\b(love|soulmate|partner|boyfriend|girlfriend|husband|wife|marri\w*|relationship|romance|dating|wedding|engag\w*|friend\w*)\b/i],
  ['home', /\b(home|house|apartment|villa|cottage|penthouse|loft|cabin|farmhouse|countryside|move|moving|living in|garden|sea|beach)\b/i],
  ['peace', /\b(peace\w*|calm|anxi\w*|stress\w*|heal\w*|rest|sleep|still\w*|safe|quiet|happy|happiness|joy)\b/i],
];

export function categorize(text: string | undefined): Category {
  if (!text) return 'open';
  for (const [cat, re] of KEYWORDS) if (re.test(text)) return cat;
  return 'open';
}

export const PRIORITY_CATEGORY: Record<string, Category> = {
  Love: 'love', Wealth: 'wealth', Career: 'career', Confidence: 'confidence', Health: 'confidence',
  Family: 'home', Peace: 'peace', Adventure: 'open', Friendship: 'love', Creativity: 'career',
};
const ALL: Category[] = ['love', 'wealth', 'career', 'confidence', 'home', 'peace', 'open'];
export const CATEGORY_LABEL: Record<Category, string> = {
  love: 'Love', wealth: 'Abundance', career: 'Purpose', confidence: 'Confidence', home: 'Home', peace: 'Peace', open: 'Wonder',
};

/** True when text looks like real words rather than keyboard mashing. */
export function readable(text: string | undefined): boolean {
  if (!text) return false;
  const words = text.toLowerCase().match(/[a-z']+/g) ?? [];
  if (!words.length) return false;
  const ok = words.filter((w) => /[aeiouy]/.test(w) && !/[^aeiouy']{5,}/.test(w) && (w.length < 9 || vowelRatio(w) > 0.25));
  return ok.length / words.length >= 0.6;
}
const vowelRatio = (w: string) => (w.match(/[aeiouy]/g)?.length ?? 0) / w.length;

type Ctx = { name: string; place: string; home: string; partner: string | null; friend: string | null; kid: string | null; work: string | null; extra: string[] };

function context(a: Answers, placeOverride?: string): Ctx {
  const partner = isPartnered(a) && a.partnerName ? a.partnerName : null;
  const friend = a.people.find((p) => !p.partner)?.name ?? null;
  return {
    name: a.name || 'love',
    place: placeOverride || (readable(a.dreamPlace) ? a.dreamPlace! : readable(a.city) ? a.city! : 'the city I always wanted'),
    home: a.home ? a.home.toLowerCase() : 'home',
    partner, friend,
    kid: a.kids[0]?.name ?? null,
    work: readable(a.work) ? a.work! : null,
    extra: [],
  };
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const OPENINGS: ((c: Ctx) => string[])[] = [
  (c) => [`It is early, and ${c.place} is only just waking up.`, `Light comes through the window of my ${c.home} in long gold lines.`, 'I lie still for a moment and let myself notice where I am.'],
  (c) => [`The evening is warm in ${c.place}.`, `I am standing at the door of my ${c.home}, keys still in my hand.`, 'I breathe in, slowly, because I want to keep this.'],
  (c) => [`It is a slow Sunday in ${c.place}.`, `Somewhere inside my ${c.home} a kettle is starting to hum.`, 'Nothing is asking anything of me, and I let that be true.'],
  (c) => [`The afternoon sun is low over ${c.place}.`, `I can see my ${c.home} from here, windows open, curtains moving.`, 'I slow my steps so the walk lasts a little longer.'],
];

type Pack = { titles: ((c: Ctx) => string)[]; beats: ((c: Ctx) => string)[] };
const together = (c: Ctx) => c.partner ?? 'the person I love';
const PACKS: Record<Category, Pack> = {
  love: {
    titles: [
      (c) => `${together(c).replace(/^the/, 'The')} Reaching for My Hand in ${c.place}`,
      (c) => `A Slow Morning in ${c.place}, Completely Chosen`,
      () => 'The Night I Stopped Wondering If I Was Enough',
      (c) => `Dancing in the Kitchen of My ${cap(c.home)}`,
      () => 'Being Loved Out Loud',
    ],
    beats: [
      (c) => `${cap(together(c))} looks up when I walk in, and their whole face softens.`,
      () => 'A hand finds mine without either of us deciding it should.',
      () => 'I am not performing. I am not earning. I am simply here, and I am wanted.',
      (c) => `${cap(together(c))} laughs at the thing I said, the real laugh, the one I love.`,
      () => 'There is a text on my phone that says, thinking about you. There always is now.',
      () => 'I say what I need, plainly, and it is met with a yes.',
      () => 'We walk without hurrying, shoulders touching, talking about nothing important.',
      () => 'I catch my reflection in a window and I look like someone who is loved.',
      () => 'The quiet between us is comfortable. It asks for nothing.',
    ],
  },
  wealth: {
    titles: [
      (c) => `Paying for Dinner in ${c.place} Without Checking the Bill`,
      () => 'The Morning My Balance Made Me Laugh',
      () => 'Saying Yes Without Doing the Math',
      (c) => `Signing for My ${cap(c.home)}`,
      () => 'Money Arriving While I Sleep',
    ],
    beats: [
      () => 'I open my banking app out of habit, and the number is calm and large and mine.',
      () => 'The bill arrives and I hand over my card without the old flicker in my chest.',
      () => 'I send money to someone I love, just because I can, and it costs me nothing.',
      () => 'Every account is paid. There is nothing overdue, nothing waiting, nothing to dread.',
      () => 'I choose the one I actually want, not the one that is on sale.',
      () => 'My shoulders sit lower than they used to. My body knows we are safe.',
      () => 'A payment lands while I am making coffee. I smile and keep stirring.',
      () => 'I book the trip in the time it takes to finish a sentence.',
      () => 'I remember when this felt impossible, and I feel tender toward the person who kept going.',
    ],
  },
  career: {
    titles: [
      () => 'The Email That Said Yes',
      (c) => `My Name on the Door in ${c.place}`,
      () => 'A Tuesday Doing Work I Love',
      () => 'The Room Went Quiet When I Spoke',
      () => 'Signing the Offer I Asked For',
    ],
    beats: [
      () => 'There is a message waiting for me, and the first word is congratulations.',
      () => 'People lean in when I speak, because what I say moves things.',
      (c) => (c.work ? `I think about my days as a ${c.work}, and how every one of them led here.` : 'I think about every small step, and how each one led here.'),
      () => 'My calendar holds only the things I chose.',
      () => 'I am paid well for the thing I would do anyway.',
      () => 'Someone I admire tells me they have been following my work.',
      () => 'I close my laptop at a reasonable hour, proud and unhurried.',
      () => 'The work is hard in the way that feels good, like a muscle being used.',
      () => 'I asked for exactly what I wanted, and they said of course.',
    ],
  },
  confidence: {
    titles: [
      () => 'Walking In Like I Belong',
      () => 'The Mirror and I Are Friends Now',
      (c) => `Taking Up Space in ${c.place}`,
      () => 'I Wore the Thing I Was Saving',
      () => 'My Voice, Steady and Clear',
    ],
    beats: [
      () => 'I pass a mirror and, without thinking, I smile at the person in it.',
      () => 'My body feels strong and easy to live in.',
      () => 'I walk into the room and do not scan it for permission.',
      () => 'Someone compliments me, and I say thank you and nothing else.',
      () => 'I am wearing the thing I used to save for a braver day.',
      () => 'My voice comes out steady. I say the true thing the first time.',
      () => 'I take the photo, and I like it, and I post it without editing.',
      () => 'There is nothing to fix this morning. There is only me, and that is plenty.',
      () => 'I catch myself standing tall, and it is not an effort any more.',
    ],
  },
  home: {
    titles: [
      (c) => `The First Morning in My ${cap(c.home)}`,
      (c) => `Coming Home in ${c.place}`,
      () => 'Every Room Is Mine',
      () => 'Fresh Flowers on My Own Table',
      (c) => `Unlocking the Door in ${c.place}`,
    ],
    beats: [
      () => 'The key turns the way it always does, and the door opens onto my life.',
      () => 'Every object in this room is here because I chose it.',
      () => 'There are fresh flowers on the table, because there always are.',
      () => 'The floor is warm under my bare feet.',
      () => 'From the window I can see the view I used to keep as a screenshot.',
      () => 'The kitchen smells like coffee and something baking.',
      () => 'I run my hand along the wall as I walk, the way you touch something to check it is real.',
      () => 'My name is on the paperwork. Nobody can ask me to leave.',
      () => 'I open every window and let the whole place breathe.',
    ],
  },
  peace: {
    titles: [
      () => 'A Mind as Quiet as Morning',
      () => 'Nothing to Fix Today',
      (c) => `Resting in ${c.place}`,
      () => 'The Day My Shoulders Dropped',
      () => 'Sleeping Through the Night',
    ],
    beats: [
      () => 'I wake up before my alarm, rested all the way through.',
      () => 'The thought that used to circle is simply not here today.',
      () => 'My breath goes all the way down, and comes all the way back.',
      () => 'I drink my tea while it is still hot.',
      () => 'I leave my phone in the other room and do not miss it.',
      () => 'Something goes slightly wrong, and I notice I am fine.',
      () => 'My jaw is soft. My hands are open.',
      () => 'I have time. I have so much time.',
      () => 'I am not waiting for anything. This is the thing I was waiting for.',
    ],
  },
  open: {
    titles: [
      (c) => `An Ordinary Day in ${c.place} That Used to Be a Wish`,
      () => 'It All Worked Out',
      () => 'The Life I Asked For',
      (c) => `Golden Hour in ${c.place}`,
      () => 'Exactly Where I Meant to Be',
    ],
    beats: [
      () => 'I look around and realise this is the life I once described out loud.',
      () => 'Nothing about today is remarkable, and that is what makes it perfect.',
      () => 'I think of the version of me who hoped for this, and I thank them.',
      () => 'The air smells clean, like the day has just been washed.',
      () => 'A stranger smiles at me, and I smile back with my whole face.',
      () => 'I have somewhere lovely to be, and no need to rush there.',
      () => 'Every small choice I made is visible from here, like a path seen from a hill.',
      () => 'I laugh out loud at nothing, just because I feel light.',
      () => 'It did not happen all at once. It happened, and then it stayed.',
    ],
  },
};

const PEOPLE: ((c: Ctx) => string | null)[] = [
  (c) => (c.partner ? `${c.partner} is close by. I can hear them moving through the next room.` : null),
  (c) => (c.friend ? `Later I will call ${c.friend} and tell them every detail.` : null),
  (c) => (c.kid ? `${c.kid} runs in to show me something, and I have all the time in the world to look.` : null),
];
const CLOSINGS: ((c: Ctx) => string[])[] = [
  () => ['I let the feeling settle into my chest and stay there.', 'This is not a wish any more. It is a memory I am making.', 'And I get to keep it.'],
  (c) => ['I close my eyes for one breath, and open them, and it is all still here.', `This is my life, ${c.name}. This is really my life.`, 'I carry it with me into the rest of the day.'],
  () => ['I do not need to hold on tightly. It is not going anywhere.', 'It found me because it was always mine.', 'I breathe out, and I am home in it.'],
  () => ['Somewhere, an earlier version of me is hoping for exactly this.', 'I send a little warmth back to them.', 'Keep going, I tell them. You are closer than you think.'],
];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const WORDS_PER_SECOND = 2.4;

export function estimateSeconds(lines: string[], rate = 1): number {
  const words = lines.join(' ').split(/\s+/).filter(Boolean).length;
  return Math.round((words / WORDS_PER_SECOND + lines.length * 0.7) / rate);
}

function parseInstructions(text: string | undefined) {
  if (!text) return { place: undefined as string | undefined, lines: [] as string[] };
  const place = text.match(/\b(?:in|to|at) ([A-Z][\w'-]*(?: [A-Z][\w'-]*)*)/)?.[1];
  const lines: string[] = [];
  const withWho = text.match(/\bwith (my [\w' -]+?|[A-Z][\w'-]*)(?=[,.;]|$| and | in | at )/);
  if (withWho) lines.push(`${cap(withWho[1])} is right here beside me, exactly where they belong.`);
  return { place, lines };
}

type WriteOptions = { category?: Category; instructions?: string; id?: string; title?: string };

export function writeStory(a: Answers, prompt: string, seed: number, o: WriteOptions = {}): Story {
  const parsed = parseInstructions(o.instructions);
  const c = context(a, parsed.place);
  const category = o.category ?? categorize(prompt);
  const rand = rng(hash(`${prompt}|${seed}|${a.name ?? ''}|${o.instructions ?? ''}`));
  const pack = PACKS[category];
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];

  const opening = pick(OPENINGS)(c);
  const beats = shuffled(pack.beats, rand).slice(0, 6).map((b) => b(c));
  const people = PEOPLE.map((p) => p(c)).filter((x): x is string => !!x && !(category === 'love' && x.includes('next room')));
  const closing = pick(CLOSINGS)(c);
  const lines = [...opening, ...beats.slice(0, 3), ...parsed.lines, ...people.slice(0, 2), ...beats.slice(3), ...closing];

  const title = o.title?.trim() || pack.titles[Math.abs(seed) % pack.titles.length](c);
  const year = new Date().getFullYear() + 1 + Math.floor(rand() * 3);
  return {
    id: o.id ?? `s_${hash(`${prompt}|${seed}|${category}`).toString(36)}`,
    title, lines, category,
    minutes: Math.max(1, Math.round(estimateSeconds(lines) / 60)),
    memoryDate: `${pick(MONTHS)} ${year}`,
    place: c.place,
    prompt, instructions: o.instructions,
  };
}

export function writeSet(a: Answers, prompt: string, n = 4, seed = 0): Story[] {
  return Array.from({ length: n }, (_, i) => writeStory(a, prompt, seed + i));
}

export function dailyMemory(a: Answers, day: string): Story {
  const seed = hash(day) % 100000;
  const cats = preferred(a);
  const category = cats[seed % cats.length];
  return writeStory(a, a.desire && readable(a.desire) ? a.desire : CATEGORY_LABEL[category], seed, { category, id: `daily_${day}` });
}

function preferred(a: Answers): Category[] {
  const fromDesire = categorize(a.desire);
  const list = [fromDesire, ...a.priorities.map((p) => PRIORITY_CATEGORY[p]).filter(Boolean)].filter((c) => c !== 'open');
  const unique = [...new Set(list)];
  return unique.length ? unique : ALL;
}

export function forYou(a: Answers, n = 6): Story[] {
  const order = [...new Set([...preferred(a), ...ALL])];
  return Array.from({ length: n }, (_, i) => {
    const category = order[i % order.length];
    return writeStory(a, CATEGORY_LABEL[category], 100 + i, { category, id: `foryou_${category}_${i}` });
  });
}

export function rewriteStory(a: Answers, s: Story, change: { title?: string; instructions?: string }): Story {
  const seed = hash(`${s.id}|${change.instructions ?? ''}`) % 100000;
  const typed = change.title?.trim();
  const next = writeStory(a, s.prompt ?? s.title, seed, {
    category: s.category, id: s.id, instructions: change.instructions?.trim() || undefined, title: typed || s.title,
  });
  // A title the listener left alone should follow the story to its new setting.
  const untouched = !typed || typed === s.title;
  if (untouched && s.place && next.place && next.place !== s.place && next.title.includes(s.place)) {
    return { ...next, title: next.title.split(s.place).join(next.place) };
  }
  return next;
}

const CATEGORY_LINE: Record<Category, string> = {
  love: 'The love you are describing is not too much to ask for. It is the right size for you.',
  wealth: 'Wanting to feel safe and free with money is not greed. It is wanting room to breathe.',
  career: 'Wanting work that fits you is not ambition for its own sake. It is wanting your days to mean something.',
  confidence: 'Wanting to feel at home in yourself is the foundation everything else stands on.',
  home: 'A place that is truly yours changes how every single day begins.',
  peace: 'Peace is not a small thing to want. It is the thing underneath every other wish.',
  open: 'A wish that is hard to name is still a real wish.',
};

/** What someone typed, ready to sit inside a sentence. Null when it is too long to quote back. */
export const echo = (text: string) => {
  const t = text.trim().replace(/[.!?]+$/, '');
  return t.length <= 60 ? t.charAt(0).toLowerCase() + t.slice(1) : null;
};

/** The one moment mid-quiz where the app answers back, in two short sentences built from what was just typed. */
export function reflect(a: Answers): string {
  const hi = a.name ? `${a.name}, ` : '';
  if (!readable(a.desire) || !readable(a.why)) {
    return `You do not need the perfect words${a.name ? `, ${a.name}` : ''}. We will find them together.`;
  }
  const wish = echo(a.desire!);
  const first = wish ? `${hi}wanting ${wish} makes complete sense.` : `${hi}what you want makes complete sense.`;
  return `${cap(first)} ${CATEGORY_LINE[categorize(a.desire)]}`;
}
