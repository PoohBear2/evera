import { hear, Heard, inTitle, locate, ownTitle, ownWords, Place, presence, shape, titleCase } from './listen';
import { Answers, isPartnered } from './quiz';
import { hash, rng, shuffled } from './rng';

export type Category = 'love' | 'wealth' | 'career' | 'confidence' | 'home' | 'peace' | 'open';
export type Story = {
  id: string; title: string; lines: string[]; category: Category; minutes: number;
  memoryDate: string; place: string; prompt?: string; instructions?: string;
};

const KEYWORDS: [Category, RegExp][] = [
  ['wealth', /\b(money|rich|wealth\w*|financ\w*|debt|income|salary|million\w*|lottery|jackpot|abundan\w*|afford|savings?|rent|pa(?:y|ying|id) off)\b/i],
  ['career', /\b(career|job|work|promot\w*|business|startup|founder|compan\w*|boss|client\w*|launch\w*|book deal|degree|school|exam\w*|bakery|caf[eé]|restaurant|shop|store|salon|brand|agency|novel|author|publish\w*|write (?:a|my) (?:first )?book|album|artist|gallery|my own (?:studio|practice|label))\b/i],
  ['confidence', /\b(confiden\w*|body|beaut\w*|self[- ]?(love|worth|esteem)|worthy|glow\w*|health\w*|fit|strong|weight|skin|brave)\b/i],
  ['love', /\b(love|loved|loving|soulmate|partner|boyfriend|girlfriend|husband|wife|marri\w*|relationship|romance|dating|wedding|engag\w*|friend\w*|lonel\w*|alone|divorce\w*|break ?up|heart ?br(?:eak|oken)\w*)\b/i],
  ['home', /\b(home|house|apartment|villa|cottage|penthouse|loft|cabin|farmhouse|kitchen|(?:my|our) (?:own|first|new) place|countryside|move|moving|living in|garden|sea|beach|bab(?:y|ies)|pregnan\w*|famil\w*|child\w*|parents?|mom|mum|dad|mother|father)\b/i],
  ['peace', /\b(peace\w*|calm|anxi\w*|stress\w*|heal\w*|rest|sleep|still\w*|safe|quiet|happy|happiness|joy)\b/i],
];

const UNWELL = /\b(forgiv\w*|grie(?:f|v\w*)|get(?:ting)? better|recover\w*|well again|sick(?! of)|ill|cancer|hospital|surgery)\b/i;

export function categorize(text: string | undefined): Category {
  if (!text) return 'open';
  // Someone hoping a loved one gets well, or learning to forgive, needs calm, whatever else the sentence mentions.
  if (UNWELL.test(text)) return 'peace';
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

type Ctx = {
  name: string;
  /** The setting as a thing ("Lisbon", "the sea") and as somewhere to be ("in Lisbon", "by the sea"). */
  place: string; at: string;
  home: string; partner: string | null; friend: string | null; kid: string | null; work: string | null; love: string | null;
};

function context(a: Answers, seed: number, place?: Place): Ctx {
  const friends = a.people.filter((p) => !p.partner);
  const where = place ?? locate(readable(a.dreamPlace) ? a.dreamPlace! : readable(a.city) ? a.city! : 'the city I always wanted');
  const one = <T,>(xs: T[] | undefined) => (xs?.length ? xs[Math.abs(seed) % xs.length] : undefined);
  return {
    name: a.name || 'love',
    place: where.noun, at: where.at,
    home: a.home ? a.home.toLowerCase() : 'home',
    partner: isPartnered(a) && a.partnerName ? a.partnerName : null,
    friend: one(friends)?.name ?? null,
    kid: one(a.kids)?.name ?? null,
    work: readable(a.work) ? a.work!.toLowerCase() : null,
    love: one(a.lifestyle) ?? null,
  };
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const OPENINGS: ((c: Ctx) => string[])[] = [
  (c) => [`It is early ${c.at}, and the day is only just waking up.`, `Light comes through the window of my ${c.home} in long gold lines.`, 'I lie still for a moment and let myself notice where I am.'],
  (c) => [`The evening is warm ${c.at}.`, `I am standing at the door of my ${c.home}, keys still in my hand.`, 'I breathe in, slowly, because I want to keep this.'],
  (c) => [`It is a slow Sunday ${c.at}.`, `Somewhere inside my ${c.home} a kettle is starting to hum.`, 'Nothing is asking anything of me, and I let that be true.'],
  (c) => [`The afternoon sun is low ${c.at}.`, `I can see my ${c.home} from here, windows open, curtains moving.`, 'I slow my steps so the walk lasts a little longer.'],
  (c) => [`It rained in the night ${c.at}, and now everything shines.`, `I carry my coffee to the step of my ${c.home} and sit down.`, 'The cup is warm in both my hands.'],
  (c) => [`The first stars are out ${c.at}.`, `Behind me, the lamps are on in my ${c.home}.`, 'I stay outside one more minute, just to look back at it.'],
];

type Pack = { titles: ((c: Ctx) => string)[]; beats: ((c: Ctx) => string)[] };
const together = (c: Ctx) => c.partner ?? 'the person I love';
const PACKS: Record<Category, Pack> = {
  love: {
    titles: [
      (c) => `${titleCase(together(c))} Reaching for My Hand ${inTitle(c.at)}`,
      (c) => `A Slow Morning ${inTitle(c.at)}, Completely Chosen`,
      () => 'The Night I Stopped Wondering If I Was Enough',
      (c) => `Dancing in the Kitchen of My ${titleCase(c.home)}`,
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
      () => 'Someone has already poured my tea, exactly the way I take it.',
      () => 'I tell the long version of the story, and I am listened to all the way to the end.',
      () => 'We cook with the radio on, bumping into each other on purpose.',
      () => 'I fall asleep mid-sentence, and there is a blanket over me when I wake.',
    ],
  },
  wealth: {
    titles: [
      (c) => `Paying for Dinner ${inTitle(c.at)} Without Checking the Bill`,
      () => 'The Morning My Balance Made Me Laugh',
      () => 'Saying Yes Without Doing the Math',
      (c) => `Signing for My ${titleCase(c.home)}`,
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
      () => 'I fill the basket with the good olives, the ripe peaches, the flowers by the register.',
      () => 'I leave a tip that makes someone look up and grin.',
      () => 'The envelope is from the bank, and I open it standing up, humming.',
      () => 'I say no to the thing I would once have done for the money.',
    ],
  },
  career: {
    titles: [
      () => 'The Email That Said Yes',
      (c) => `My Name on the Door ${inTitle(c.at)}`,
      () => 'A Tuesday Doing Work I Love',
      () => 'The Room Went Quiet When I Spoke',
      () => 'Signing the Offer I Asked For',
    ],
    beats: [
      () => 'There is a message waiting for me, and the first word is congratulations.',
      () => 'People lean in when I speak, because what I say moves things.',
      (c) => (c.work ? `I think about my days as ${/^[aeiou]/.test(c.work) ? 'an' : 'a'} ${c.work}, and how every one of them led here.` : 'I think about every small step, and how each one led here.'),
      () => 'My calendar holds only the things I chose.',
      () => 'I am paid well for the thing I would do anyway.',
      () => 'Someone I admire tells me they have been following my work.',
      () => 'I close my laptop at a reasonable hour, proud and unhurried.',
      () => 'The work is hard in the way that feels good, like a muscle being used.',
      () => 'I asked for exactly what I wanted, and they said of course.',
      () => 'I lose track of time in the best way, and look up to find the light has moved.',
      () => 'Someone asks what I do, and I love the answer.',
      () => 'I hold the finished thing in my hands and turn it over, just to look.',
      () => 'I teach someone the trick that took me years, and watch their face light up.',
    ],
  },
  confidence: {
    titles: [
      () => 'Walking In Like I Belong',
      () => 'The Mirror and I Are Friends Now',
      (c) => `Taking Up Space ${inTitle(c.at)}`,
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
      () => 'I order first, and I order what I actually want.',
      () => 'I dance a little while I wait for the kettle, and I do not stop when someone sees.',
      () => 'I change my mind out loud, and the room simply nods.',
      () => 'I look at an old photo of me and think, you were lovely then, too.',
    ],
  },
  home: {
    titles: [
      (c) => `The First Morning in My ${titleCase(c.home)}`,
      (c) => `Coming Home ${inTitle(c.at)}`,
      () => 'Every Room Is Mine',
      () => 'Fresh Flowers on My Own Table',
      (c) => `Unlocking the Door ${inTitle(c.at)}`,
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
      () => 'My favorite cup has its own hook now.',
      () => 'Rain starts on the roof, and there is nowhere else I need to be.',
      () => 'There is a chair by the window that has already learned my shape.',
      () => 'Friends leave their shoes in a heap by the door, and I love the sight of it.',
    ],
  },
  peace: {
    titles: [
      () => 'A Mind as Quiet as Morning',
      () => 'Nothing to Fix Today',
      (c) => `Resting ${inTitle(c.at)}`,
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
      () => 'I read a whole chapter, and then I read another.',
      () => 'I hear a bird I cannot name, and I stay to listen until it is done.',
      () => 'The water is warm, and I let it run over my hands a moment longer.',
      () => 'Evening comes, and I have nothing left to replay.',
    ],
  },
  open: {
    titles: [
      (c) => `An Ordinary Day ${inTitle(c.at)} That Used to Be a Wish`,
      () => 'It All Worked Out',
      () => 'The Life I Asked For',
      (c) => `Golden Hour ${inTitle(c.at)}`,
      () => 'Exactly Where I Meant to Be',
    ],
    beats: [
      () => 'I look around and realize this is the life I once described out loud.',
      () => 'Nothing about today is remarkable, and that is what makes it perfect.',
      () => 'I think of the version of me who hoped for this, and I thank them.',
      () => 'The air smells clean, like the day has just been washed.',
      () => 'A stranger smiles at me, and I smile back with my whole face.',
      () => 'I have somewhere lovely to be, and no need to rush there.',
      () => 'Every small choice I made is visible from here, like a path seen from a hill.',
      () => 'I laugh out loud at nothing, just because I feel light.',
      () => 'It did not happen all at once. It happened, and then it stayed.',
      () => 'There is sand in my shoes and I am in no hurry to shake it out.',
      () => 'I take the long way, because the long way is beautiful.',
      () => 'I find an old list in a drawer, and I can cross off every line.',
      () => 'The song I love comes on, and I turn it up.',
    ],
  },
};

const PEOPLE: ((c: Ctx) => string | null)[] = [
  (c) => (c.partner ? `${c.partner} is close by. I can hear them moving through the next room.` : null),
  (c) => (c.friend ? `Later I will call ${c.friend} and tell them every detail.` : null),
  (c) => (c.kid ? `${c.kid} runs in to show me something, and I have all the time in the world to look.` : null),
];
const LITTLE: ((love: string) => string)[] = [
  (l) => `And there is ${l}, because the little things are mine too.`,
  (l) => `Somewhere in today there is ${l}. I made sure of it.`,
  (l) => `There is time for ${l}. There is always time now.`,
];
const CLOSINGS: ((c: Ctx) => string[])[] = [
  () => ['I let the feeling settle into my chest and stay there.', 'This is not a wish any more. It is a memory I am making.', 'And I get to keep it.'],
  (c) => ['I close my eyes for one breath, and open them, and it is all still here.', `This is my life, ${c.name}. This is really my life.`, 'I carry it with me into the rest of the day.'],
  () => ['I do not need to hold on tightly. It is not going anywhere.', 'It found me because it was always mine.', 'I breathe out, and I am home in it.'],
  () => ['Somewhere, an earlier version of me is hoping for exactly this.', 'I send a little warmth back to them.', 'Keep going, I tell them. You are closer than you think.'],
  () => ['Nobody takes a photo. I do not need one.', 'I will know this light anywhere.', 'I smile, and I stay a little longer.'],
  (c) => ['Before I sleep I will tell myself about today.', `I will say, ${c.name}, you were there. You felt it.`, 'And tomorrow I get to wake up inside it again.'],
];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const WORDS_PER_SECOND = 2.4;

export function estimateSeconds(lines: string[], rate = 1): number {
  const words = lines.join(' ').split(/\s+/).filter(Boolean).length;
  return Math.round((words / WORDS_PER_SECOND + lines.length * 0.7) / rate);
}

/** Changes someone can ask for in plain words when they rewrite a memory. */
const LONGER = /\b(longer|more detail\w*|slower)\b/i;
const SOFTER = /\b(calm\w*|gentl\w*|soft\w*|quiet\w*|sooth\w*|relax\w*)\b/i;
const SHORTER = /\b(shorter|short|quick\w*|brief)\b/i;

/** `avoid` holds the titles already on screen, so two memories side by side never share one. */
type WriteOptions = { category?: Category; instructions?: string; id?: string; title?: string; avoid?: string[] };

export function writeStory(a: Answers, prompt: string, seed: number, o: WriteOptions = {}): Story {
  const category = o.category ?? categorize(prompt);
  // Ready-made themes ("Love", "Peace") are ours. Anything else is something the listener said, and it belongs in the story.
  const theirs = readable(prompt) && !Object.values(CATEGORY_LABEL).includes(prompt);
  const wish: Heard = theirs ? hear(prompt) : { company: [], details: [] };
  const asked = hear(o.instructions);
  const heard: Heard = {
    place: asked.place ?? wish.place,
    company: [...new Set([...asked.company, ...wish.company])].slice(0, 3),
    details: [...asked.details, ...wish.details],
  };
  const c = context(a, seed, heard.place);
  const rand = rng(hash(`${prompt}|${seed}|${a.name ?? ''}|${o.instructions ?? ''}`));
  const pack = PACKS[category];
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];

  // Memories made together take turns, so no two of them begin, unfold or end the same way.
  const base = hash(`${prompt}|${a.name ?? ''}|${o.instructions ?? ''}`);
  const turn = <T,>(xs: readonly T[], step = 1) => xs[(base + seed * step) % xs.length];
  const opening = turn(OPENINGS)(c);
  const order = shuffled(pack.beats, rng(base));
  const beats = shuffled(Array.from({ length: 6 }, (_, i) => order[(seed * 3 + i) % order.length]), rand).map((b) => b(c));
  // "Make it calmer", "more about money": the feeling they ask for colours the middle of the memory.
  const tone = SOFTER.test(o.instructions ?? '') ? 'peace' : categorize(o.instructions);
  if (tone !== 'open' && tone !== category) shuffled(PACKS[tone].beats, rand).slice(0, 3).forEach((b, i) => { beats[i * 2] = b(c); });
  const named = (line: string) => heard.company.some((who) => line.includes(who.replace(/^my /, '')));
  const people = PEOPLE.map((p) => p(c)).filter((x): x is string => !!x && !named(x) && !(category === 'love' && x.includes('next room')));
  const little = c.love ? [pick(LITTLE)(c.love)] : [];
  const closing = turn(CLOSINGS)(c);
  const own = theirs ? ownWords(prompt, seed) : [];
  const count = SHORTER.test(o.instructions ?? '') ? 3 : 6;
  const middle = beats.slice(0, count);
  const more = LONGER.test(o.instructions ?? '') ? shuffled(PACKS.peace.beats, rand).filter((b) => !beats.includes(b(c))).slice(0, 4).map((b) => b(c)) : [];
  const lines = [...opening, ...own, ...middle.slice(0, 3), ...presence(heard), ...people.slice(0, 2), ...middle.slice(3), ...little, ...more, ...closing];

  const from = Math.abs(seed) % pack.titles.length;
  const titles = [...pack.titles.slice(from), ...pack.titles.slice(0, from)].map((t) => t(c));
  const title = o.title?.trim() || (titles.find((t) => !o.avoid?.includes(t)) ?? titles[0]);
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
  // The first memory carries their own words as its title whenever those words can stand as one.
  const title = readable(prompt) ? ownTitle(prompt) ?? undefined : undefined;
  return Array.from({ length: n }, (_, i) => writeStory(a, prompt, seed + i, i === 0 ? { title } : {}));
}

/**
 * The memory for one day. The very first one is about what they said they want most, under their own words
 * where those can stand as a title; after that the days move between everything that matters to them.
 */
export function dailyMemory(a: Answers, day: string, first = false, avoid: string[] = []): Story {
  const seed = hash(day) % 100000;
  const cats = preferred(a);
  const spoken = !!a.desire && readable(a.desire);
  const category = first && spoken ? categorize(a.desire) : cats[seed % cats.length];
  const title = first && spoken ? ownTitle(a.desire!) ?? undefined : undefined;
  return writeStory(a, spoken ? a.desire! : CATEGORY_LABEL[category], seed, { category, title, avoid, id: `daily_${day}` });
}

function preferred(a: Answers): Category[] {
  const fromDesire = categorize(a.desire);
  const list = [fromDesire, ...a.priorities.map((p) => PRIORITY_CATEGORY[p]).filter(Boolean)].filter((c) => c !== 'open');
  const unique = [...new Set(list)];
  return unique.length ? unique : ALL;
}

export function forYou(a: Answers, n = 6, avoid: string[] = []): Story[] {
  const order = [...new Set([...preferred(a), ...ALL])];
  const taken = [...avoid];
  return Array.from({ length: n }, (_, i) => {
    const category = order[i % order.length];
    const story = writeStory(a, CATEGORY_LABEL[category], 100 + i, { category, avoid: taken, id: `foryou_${category}_${i}` });
    taken.push(story.title);
    return story;
  });
}

export function rewriteStory(a: Answers, s: Story, change: { title?: string; instructions?: string }): Story {
  const seed = hash(`${s.id}|${change.instructions ?? ''}`) % 100000;
  const typed = change.title?.trim();
  // It is still the same day, told differently, so the date stays.
  const next = { ...writeStory(a, s.prompt ?? s.title, seed, {
    category: s.category, id: s.id, instructions: change.instructions?.trim() || undefined, title: typed || s.title,
  }), memoryDate: s.memoryDate };
  // A title the listener left alone should follow the story to its new setting.
  const untouched = !typed || typed === s.title;
  if (!untouched || !s.place || !next.place || next.place === s.place) return next;
  const [was, now] = [inTitle(locate(s.place).at), inTitle(locate(next.place).at)];
  return { ...next, title: next.title.split(was).join(now).split(s.place).join(titleCase(next.place)) };
}

const CATEGORY_LINE: Record<Category, string> = {
  love: 'The love you want is not too much to ask for. It’s exactly your size.',
  wealth: 'You deserve to feel safe and free. There is room for you to breathe.',
  career: 'You deserve days that mean something to you.',
  confidence: 'You deserve to feel at home in yourself. Everything good grows from there.',
  home: 'You deserve a place that is truly yours.',
  peace: 'You deserve to feel calm, all the way through.',
  open: 'Whatever shape it takes, it’s allowed to be yours.',
};

/** What someone typed, ready to sit inside a sentence. Null when it is too long to quote back. */
export const echo = (text: string) => {
  const t = text.trim().replace(/[.!?]+$/, '');
  return t.length <= 60 ? t.charAt(0).toLowerCase() + t.slice(1) : null;
};

/** The one moment mid-quiz where the app answers back, in two short sentences built from what was just typed. */
export function reflect(a: Answers): string {
  if (!readable(a.desire) || !readable(a.why)) {
    return `You don’t need the perfect words${a.name ? `, ${a.name}` : ''}. We’ll find them together.`;
  }
  const name = a.name ? `, ${a.name}` : '';
  // Someone who has just said something painful is met there first. The hopeful part can wait a screen.
  if (shape(a.desire!) === 'heavy' || shape(a.why!) === 'heavy') return `Thank you for trusting me with that${name}. You don’t have to carry it alone.`;
  return `Thank you for telling me${name}. ${CATEGORY_LINE[categorize(a.desire)]}`;
}
