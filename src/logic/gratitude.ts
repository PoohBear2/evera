import { shape } from './listen';
import { hash } from './rng';

const REPLIES = [
  'I love that you noticed this.',
  'Hold on to this one. It’s yours.',
  'What a lovely thing to carry into tomorrow.',
  'Thank you for sharing that with me.',
  'Small, real and beautiful.',
  'That made me smile too.',
];
const TENDER = [
  'That sounds like a lot. I’m glad you’re here.',
  'Thank you for being honest. Be gentle with yourself tonight.',
  'Even noticing one good thing today took strength.',
];

/** A short, warm answer to an entry. Someone writing through a hard day gets tenderness, not cheer. */
export const gratitudeReply = (text: string) => {
  const list = shape(text) === 'heavy' ? TENDER : REPLIES;
  return list[hash(text) % list.length];
};

export const GRATITUDE_PROMPTS = [
  'What made today a little softer?', 'Who are you glad exists?', 'What is something small that went right?',
  'What did your body let you do today?', 'What are you looking forward to?', 'What felt like a gift today?',
  'What is already better than it was a year ago?',
];
export const promptFor = (day: string) => GRATITUDE_PROMPTS[hash(day) % GRATITUDE_PROMPTS.length];
