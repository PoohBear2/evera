/**
 * Hears what someone actually said. A wish arrives in any shape ("I live in Paris with my dog Biscuit",
 * "financial freedom", "I want to stop worrying"), and every shape has to come back as a line that is
 * grammatical, kind, and unmistakably theirs.
 */

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const clean = (s: string) => s.replace(/\s+/g, ' ').trim().replace(/[\s.!?…,;:]+$/, '');

/** Cities people type in lower case. Anything capitalised is already recognised as a name. */
const CITIES = ['new york', 'los angeles', 'san francisco', 'san diego', 'mexico city', 'cape town', 'hong kong', 'buenos aires', 'rio de janeiro', 'costa rica', 'new zealand', 'south of france', 'amalfi coast',
  'paris', 'london', 'lisbon', 'rome', 'florence', 'milan', 'venice', 'barcelona', 'madrid', 'berlin', 'amsterdam', 'copenhagen', 'stockholm', 'oslo', 'vienna', 'prague', 'athens', 'santorini', 'istanbul', 'dubai',
  'tokyo', 'kyoto', 'seoul', 'singapore', 'bangkok', 'bali', 'mumbai', 'delhi', 'sydney', 'melbourne', 'auckland', 'toronto', 'vancouver', 'montreal', 'chicago', 'boston', 'miami', 'austin', 'seattle', 'nashville',
  'hawaii', 'california', 'tuscany', 'provence', 'italy', 'france', 'spain', 'portugal', 'greece', 'japan', 'iceland', 'ireland', 'scotland', 'morocco', 'brazil', 'mexico', 'canada', 'australia', 'nyc', 'la'];
const titled = (s: string) => (s === 'nyc' || s === 'la' ? s.toUpperCase() : s.replace(/\b(?!(?:of|de)\b)\w/g, (c) => c.toUpperCase()));

/** A name the way its owner would write it. Only touches names typed entirely in lower case, so "McKenna" and "bell hooks Jr" keep theirs. */
export const asName = (raw: string) => {
  const t = raw.replace(/\s+/g, ' ').trim();
  if (t !== t.toLowerCase()) return t;
  return CITIES.includes(t) ? titled(t) : t.replace(/(^|[\s-])(\p{L})/gu, (_m, gap: string, c: string) => gap + c.toUpperCase());
};

const CITY = new RegExp(`\\b(?:${CITIES.filter((c) => c.length > 2).join('|')})\\b`, 'g');
/** Fixes the capitals people skip when they type or speak: "i", and the names of places. */
const proper = (s: string) => s.replace(/\bi\b(?=['’ ]|$)/g, 'I').replace(CITY, titled);

/** Settings that are a kind of place rather than a name. */
const SCENERY = /\b(?:(by|near|beside|in|on) (the (?:sea|ocean|beach|coast|lake|river|mountains?|countryside|forest|woods|city|country|desert|island|hills)))\b/i;
/** Capitalised words that follow "in" or "to" without being a place. */
const NOT_A_PLACE = /^(?:I|I'm|I’m|My|God|Love|January|February|March|April|May|June|July|August|September|October|November|December|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$/;

/** A setting that reads properly both as a thing ("the sea") and as somewhere to be ("by the sea"). */
export type Place = { noun: string; at: string };

/** Turns whatever someone typed for a place into both forms. "by the beach" must never become "in by the beach". */
export function locate(raw: string): Place {
  const text = clean(raw);
  const m = text.match(/^(by|near|beside|in|on|at|somewhere (?:in|by|near|on)) (.+)$/i);
  if (m) return { noun: m[2], at: `${m[1].toLowerCase()} ${m[2]}` };
  // "Somewhere warm", "Close to my sister": already says where, so it takes no "in".
  if (/^(?:somewhere|anywhere|wherever|abroad|overseas|upstate|downtown|uptown|close to|next to|outside|right here|here)\b/i.test(text)) {
    const there = text[0].toLowerCase() + text.slice(1);
    return { noun: there, at: there };
  }
  if (/^(?:the |a |an )?(?:beach|sea|ocean|coast|lake|river)$/i.test(text)) return { noun: `the ${text.replace(/^(the|a|an) /i, '').toLowerCase()}`, at: `by the ${text.replace(/^(the|a|an) /i, '').toLowerCase()}` };
  const known = CITIES.includes(text.toLowerCase()) ? titled(text.toLowerCase()) : text;
  return { noun: known, at: `in ${known}` };
}

export type Heard = {
  place?: Place;
  /** Who they said is there: "my dog Biscuit", "Ana". */
  company: string[];
  /** Details they asked to have included. */
  details: string[];
};

/** Finds the place, the people and the details inside a sentence. */
export function hear(text: string | undefined): Heard {
  const said = clean(text ?? '');
  if (!said) return { company: [], details: [] };

  let place: Place | undefined;
  for (const m of said.matchAll(/\b(?:in|to|at|around|near) ((?:[A-Z][\w'’-]*)(?: (?:de |of |del |la )?[A-Z][\w'’-]*)*)/g)) {
    if (!NOT_A_PLACE.test(m[1])) { place = locate(m[1]); break; }
  }
  if (!place) {
    const city = CITIES.find((c) => new RegExp(`\\b(?:in|to|at|around|near) (?:the )?${c}\\b`, 'i').test(said));
    if (city) place = locate(titled(city));
  }
  if (!place) {
    const m = said.match(SCENERY);
    if (m) place = { noun: m[2].toLowerCase(), at: `${m[1].toLowerCase()} ${m[2].toLowerCase()}` };
  }

  const company: string[] = [];
  const group = said.match(/\bwith ((?:my |[A-Z]).+?)(?=[.;!?]|$| (?:in|at|by|near|on|to|while|when|where|who|and (?:I|we|a|the|have|feel|live))\b)/);
  if (group) {
    for (const part of group[1].split(/,| and /)) {
      const who = part.trim();
      if (/^(?:my [\w'’ -]+|[A-Z][\w'’-]*)$/.test(who) && who.split(' ').length <= 5) company.push(who);
    }
  }

  const details: string[] = [];
  const add = said.match(/\b(?:add|include|mention|put in) (?:some |more |in )?([^,.;]+)/i);
  if (add) details.push(clean(add[1]));

  return { place, company: company.slice(0, 3), details };
}

const list = (xs: string[]) => (xs.length <= 2 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

/** The lines that put the people and details they mentioned into the scene. */
export function presence(h: Heard): string[] {
  const lines: string[] = [];
  if (h.company.length) lines.push(`${cap(list(h.company))}, right here beside me. ${h.company.length > 1 ? 'All of us, together.' : 'Exactly where I want us to be.'}`);
  h.details.forEach((d) => lines.push(`And ${d}, just the way I pictured.`));
  return lines;
}

const PAIN = "lonely|alone|sad|anxious|anxiety|stress(?:ed)?|tired|depress\\w*|hopeless|scared|afraid|worr(?:y|ied|ying)|broke|stuck|hurt(?:ing)?|exhaust\\w*|overwhelm\\w*|heartbroken|cry(?:ing)?|fail(?:ed|ing|ure)?|worthless|ugly|ashamed|angry|debt|struggl\\w*";
const HEAVY = new RegExp(`\\b(?:${PAIN}|hate|not (?:good )?enough|can'?t|cannot|don'?t|do not|i(?:'ll| will)? never|never (?:be|find|have|get)|nobody|no one)\\b`, 'i');
/** Pain that the sentence itself says is over ("debt free", "I don't worry any more") is good news, not pain. */
const RELIEF = new RegExp(`\\b(?:debt[- ]free|can'?t wait|(?:free (?:of|from)|without|no more|not|never|no longer|don'?t|do not) (?:feel(?:ing)? |be(?:en|ing)? |have )?(?:so |that |any )?(?:${PAIN}))\\b`, 'gi');
const WANTING = /^(?:(?:i(?:'d| would)? (?:really |just |truly |always )?(?:want|wanna|wish|need|hope|like|love|dream|long|pray|wanted|wished)\b)|i can'?t wait\b|please\b|help me\b|let me\b|make me\b|can i\b|to )/i;
/** "Win the lottery", "find my person": a want with the "I want to" left off. */
const BARE = /^(?:win|get|find|become|have|make|own|buy|start|meet|travel|move|feel|be|build|lose|quit|learn|write|finish|pass|heal|land|launch|earn|marry|open|run|live|see|fall|stop|go|grow|publish|adopt|retire|graduate|wake|sleep|rest|forgive|trust)\b/i;
/** "My mom to get better", "someone to come home to": a hope for somebody, with the "I want" left off. */
const HOPED = /^(?:my|our|the|someone|somebody|everyone|people|him|her|them|us) (?:.+ )?to [a-z]+/i;
const STATED = /^(?:(?:i|i'm|i am|i've|we|we're|he|she|they)\b|(?:my|our) .*\b(?:is|are|has|have|feels?|loves?|looks?|comes?|pays?|sleeps?|knows?|says?)\b)/i;
const GERUND = /^(?!(?:something|anything|everything|nothing|morning|evening|spring|king|ring|thing|wedding|wellbeing)\b)[a-z]+ing\b/i;

export type Shape = 'heavy' | 'wanting' | 'stated' | 'doing' | 'thing';
export function shape(text: string): Shape {
  const t = clean(text).replace(/’/g, "'");
  if (HEAVY.test(t.replace(RELIEF, ' '))) return 'heavy';
  if (WANTING.test(t) || BARE.test(t) || HOPED.test(t)) return 'wanting';
  if (STATED.test(t)) return 'stated';
  if (GERUND.test(t)) return 'doing';
  return 'thing';
}

const pick = <T,>(xs: readonly T[], n: number) => xs[Math.abs(n) % xs.length];

/**
 * Their own words, inside the memory. Things they said are theirs already come back as plain fact. Wants
 * are remembered, because in the memory they have arrived. Anything painful is never affirmed: it is
 * held gently, in the past.
 */
export function ownWords(text: string, n = 0): string[] {
  const t = clean(text);
  if (!t) return [];
  const own = cap(proper(t));
  switch (shape(t)) {
    case 'heavy':
      return pick([
        [`I remember the day I said, “${own}.”`, 'I hold that version of me close. It feels so much softer now.'],
        [`“${own}.” I said that once, out loud.`, 'I was braver than I knew. Look how far I have come.'],
        [`There was a time I said, “${own}.”`, 'I am so proud of the person who kept going.'],
        [`I think of the night I whispered, “${own}.”`, 'I would tell them: it gets lighter. It really does.'],
      ], n);
    case 'wanting': {
      // "To open a bakery" and "win the lottery" are how people type; "I want to…" is how they say it.
      const low = t.charAt(0).toLowerCase() + t.slice(1);
      const own = cap(proper(/^to /i.test(t) || HOPED.test(t) ? `I want ${low}` : BARE.test(t) ? `I want to ${low}` : t));
      return pick([
        [`I remember saying, “${own}.”`, 'And here it is, all around me.'],
        [`“${own}.” I said it before I believed it.`, 'I believe it now. I am standing in it.'],
        [`Once, this was only a sentence: “${own}.”`, 'Now it is an ordinary, beautiful day.'],
        [`I still have the words I started with. “${own}.”`, 'Every one of them came true.'],
      ], n);
    }
    case 'stated':
      return pick([
        [`${own}.`, 'I say it softly, and it is simply true.'],
        [`${own}. It still makes me smile.`, 'This is not a daydream. This is my day.'],
        [`I say it to myself again. “${own}.”`, 'It fits. It fits like it was always mine.'],
        [`${own}.`, 'It took its time, and it was worth every minute.'],
      ], n);
    case 'doing': {
      const doing = proper(t.charAt(0).toLowerCase() + t.slice(1));
      return pick([
        [`I am ${doing}.`, 'The words still feel new, and they are true.'],
        [`I am ${doing}. Me. Today.`, 'I let that land.'],
        [`“${own}.” That was the wish.`, 'And this is me, inside it.'],
        [`I am really ${doing}.`, 'I used to picture this. Now I just look up.'],
      ], n);
    }
    default:
      return pick([
        [`${own}. I asked for this, and it came.`, 'It is even gentler than I imagined.'],
        [`I used to say it like a prayer: ${proper(t.charAt(0).toLowerCase() + t.slice(1))}.`, 'Now I say it like a fact.'],
        [`${own}. The waiting is over.`, 'I look around, and here it is.'],
        [`${own}. I say it out loud, just to hear it.`, 'It sounds like my life now.'],
      ], n);
  }
}

/** The wish itself, without the "I want to" in front of it. */
export function wishWords(text: string): string {
  const t = clean(text);
  const bare = t.replace(/’/g, "'").replace(/^(?:i(?: really| just| truly| always)? (?:want|wish|need|hope|long|dream)(?: to| for| of)? |i(?:'d| would) (?:like|love)(?: to)? |to |please )/i, '');
  return proper(bare || t);
}

const SMALL = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'in', 'on', 'by', 'at', 'to', 'for', 'with', 'near']);
/** "a calm home by the sea" -> "A Calm Home by the Sea" */
export const titleCase = (s: string) => clean(s).split(' ').map((w, i) => (i && SMALL.has(w.toLowerCase()) ? w.toLowerCase() : cap(w))).join(' ').replace(/\bNyc\b/, 'NYC');

/** The same, for the end of a title: "in lisbon" -> "in Lisbon", "by the sea" -> "by the Sea" */
export const inTitle = (at: string) => titleCase(`x ${at}`).slice(2);

/** A title made of their own words, when what they said already sounds like one. */
export function ownTitle(text: string): string | null {
  const t = clean(text);
  const words = t.split(' ').length;
  const s = shape(t);
  return (s === 'thing' || s === 'doing') && words >= 2 && t.length <= 38 && !/[,.;:“”"]/.test(t) ? titleCase(t) : null;
}
