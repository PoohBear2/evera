import { Answers } from './quiz';
import { Story } from './stories';

/**
 * The narrator is chosen from what someone tells us in onboarding.
 * Every automatic choice is a soft feminine voice; the others stay available by hand.
 */
const CALM = /\b(anxi\w*|overwhelm\w*|stress\w*|tired|exhaust\w*|burn\w*|worr\w*|panic\w*|rest|peace\w*|calm|sleep|heal\w*|grie\w*|lonely|alone)\b/i;
const DRIVE = /\b(confiden\w*|career|job|business|money|rich|wealth\w*|promot\w*|success\w*|brave|bold|launch\w*|doubt\w*|imposter|worthy)\b/i;
const LOVE = /\b(love\w*|partner|husband|wife|marri\w*|relationship|soulmate|chosen|adored|him|her)\b/i;

type Lean = 'calm' | 'drive' | 'love';

function lean(a: Answers): Lean | null {
  const said = [a.desire, a.why, a.obstacle, a.loveFeeling].filter(Boolean).join(' ');
  const score: Record<Lean, number> = { calm: 0, drive: 0, love: 0 };
  a.priorities.forEach((p, i) => {
    const weight = i === 0 ? 2 : 1;
    if (['Peace', 'Health'].includes(p)) score.calm += weight;
    if (['Career', 'Wealth', 'Confidence'].includes(p)) score.drive += weight;
    if (['Love', 'Family'].includes(p)) score.love += weight;
  });
  if (CALM.test(a.obstacle ?? '')) score.calm += 3;
  if (CALM.test(said)) score.calm += 1;
  if (DRIVE.test(said)) score.drive += 2;
  if (LOVE.test(said)) score.love += 2;
  const best = (['love', 'calm', 'drive'] as Lean[]).sort((x, y) => score[y] - score[x])[0];
  return score[best] > 0 ? best : null;
}

const BY_LEAN: Record<Lean, string> = { calm: 'isla', drive: 'wren', love: 'aurora' };

export function pickNarrator(a: Answers): string {
  const l = lean(a);
  return l ? BY_LEAN[l] : 'aurora';
}

export function narratorReason(a: Answers): string {
  const l = lean(a);
  if (l === 'calm') return 'Chosen for you: slow and soft, because you asked for more ease.';
  if (l === 'drive') return 'Chosen for you: light and sure, for the life you are building.';
  if (l === 'love') return 'Chosen for you: warm and close, for the love you described.';
  return 'Chosen for you: warm, close and unhurried.';
}

/** How a memory should be read. pace is a multiplier on natural speech and never above 1. */
export type Mood = { id: 'tender' | 'calm' | 'bright' | 'grounded'; pace: number; pitch: number; stability: number; style: number };

const MOODS: Record<Mood['id'], Mood> = {
  tender: { id: 'tender', pace: 0.9, pitch: 1.0, stability: 0.5, style: 0.3 },
  calm: { id: 'calm', pace: 0.86, pitch: 0.98, stability: 0.62, style: 0.12 },
  bright: { id: 'bright', pace: 0.96, pitch: 1.03, stability: 0.42, style: 0.38 },
  grounded: { id: 'grounded', pace: 0.92, pitch: 0.99, stability: 0.55, style: 0.2 },
};
const MOOD_BY_CATEGORY: Record<Story['category'], Mood['id']> = {
  love: 'tender', peace: 'calm', home: 'calm', wealth: 'bright', career: 'bright', confidence: 'grounded', open: 'tender',
};

export const moodFor = (story: Pick<Story, 'category'>): Mood => MOODS[MOOD_BY_CATEGORY[story.category] ?? 'tender'];
