import { hash } from './rng';

const REPLIES = [
  'I love that you noticed this. The life you are building is made of moments exactly like it.',
  'Hold onto that one. It is proof that good things already know where to find you.',
  'That is a beautiful thing to be thankful for. Noticing it is how more of it arrives.',
  'Thank you for sharing that with me. Future you is smiling at this entry.',
  'Small, real and yours. That is what a good life is made of.',
];

export const gratitudeReply = (text: string, name?: string) => {
  const reply = REPLIES[hash(text) % REPLIES.length];
  return name ? `${name}, ${reply.charAt(0).toLowerCase()}${reply.slice(1)}`.replace(/^(\w+), i love/, '$1, I love') : reply;
};

export const GRATITUDE_PROMPTS = [
  'What made today a little softer?', 'Who are you glad exists?', 'What is something small that went right?',
  'What did your body let you do today?', 'What are you looking forward to?', 'What felt like a gift today?',
  'What is already better than it was a year ago?',
];
export const promptFor = (day: string) => GRATITUDE_PROMPTS[hash(day) % GRATITUDE_PROMPTS.length];
