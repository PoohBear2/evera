/** Rules for the "record your own voice" step. Pure, so they can be tested without a microphone. */

export const MIN_SECONDS = 10;
export const MAX_SECONDS = 30;

/**
 * What the listener reads aloud. It is written in the tone the memories are read in, because a learned voice
 * carries over how the sample was spoken as well as how it sounds.
 */
export function passage(name?: string) {
  const hello = name?.trim() ? `Hi, it’s ${name.trim()}.` : 'Hi, it’s me.';
  return `${hello} I am taking a slow breath, and letting my shoulders soften. I am speaking gently, the way I would to someone I love. Everything I have been hoping for is already on its way to me, and I am ready to receive it.`;
}

export type Verdict = 'too_short' | 'ok';
export const verdict = (seconds: number): Verdict => (seconds < MIN_SECONDS ? 'too_short' : 'ok');

/** Where onboarding goes after the last question. The voice step only appears when a voice studio is connected. */
export const afterQuiz = (studioAvailable: boolean): 'ownvoice' | 'building' => (studioAvailable ? 'ownvoice' : 'building');

const WORDS = 'abcdefghijklmnopqrstuvwxyz0123456789';
/** A private, unguessable name for one person's voice sample. */
export function newVoiceId(random: () => number = Math.random) {
  let id = '';
  for (let i = 0; i < 20; i++) id += WORDS[Math.floor(random() * WORDS.length) % WORDS.length];
  return id;
}

const REASONS: Record<string, string> = {
  too_short: 'That was a little short. Read the whole passage, slowly, and try again.',
  too_quiet: 'I could barely hear you. Hold the phone a little closer and try again.',
  too_loud: 'That came through too loud. Hold the phone a little further away and try again.',
  unreadable: 'That recording did not come through. Please try again.',
};
/** Turns the voice studio's refusal into something kind to say. */
export const explain = (reason: string | undefined) => REASONS[reason ?? ''] ?? 'I could not reach the voice studio just now. You can try again, or carry on and I will choose a voice for you.';

export const clock = (seconds: number) => `0:${String(Math.max(0, Math.floor(seconds))).padStart(2, '0')}`;
