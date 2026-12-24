import { Answers } from './quiz';
import { hash, rng, shuffled } from './rng';

export type Affirmation = { id: string; text: string; tag: string };

const POOL: Record<string, string[]> = {
  Love: [
    'I am loved in the exact way I have always needed.', 'Love finds me easily and stays without being asked.',
    'I am chosen, every day, without having to audition.', 'My heart is open and it is safe to keep it that way.',
    'The right people move toward me without effort.', 'I receive affection as easily as I give it.',
  ],
  Wealth: [
    'Money comes to me in expected and unexpected ways.', 'I am calm, capable and well resourced.',
    'There is more than enough, and it keeps arriving.', 'I make generous choices from a full account.',
    'My income grows while my worry shrinks.', 'I am safe to want more and safe to have it.',
  ],
  Career: [
    'My work is seen, valued and well rewarded.', 'Doors open because of who I already am.',
    'I speak, and the room makes space for it.', 'I am trusted with the things I am best at.',
    'The right opportunity is already on its way to me.', 'I build something I am proud to put my name on.',
  ],
  Confidence: [
    'I walk into every room already belonging there.', 'I speak my truth with ease and it is heard.',
    'My body is a good place to live.', 'I do not shrink to make anyone comfortable.',
    'I trust myself to handle whatever today brings.', 'I am magnetic simply by being at ease.',
  ],
  Health: [
    'My body knows how to heal and it is doing so now.', 'I wake up rested, light and strong.',
    'Every breath leaves me steadier than the last.', 'I move through my day with easy energy.',
  ],
  Family: [
    'My home is full of warmth and easy laughter.', 'The people I love are safe, well and near.',
    'I am the calm center my family gathers around.', 'We understand each other a little better every day.',
  ],
  Peace: [
    'I release what I cannot control and feel lighter for it.', 'My mind is quiet and my heart is steady.',
    'Nothing is chasing me. I have time.', 'I am allowed to rest before I am finished.',
    'I let today be simple.', 'Peace is my normal state and I return to it easily.',
  ],
  Adventure: [
    'The world keeps showing me how big my life can be.', 'I say yes to the thing that scares and delights me.',
    'New places feel like home the moment I arrive.', 'My life is wide, bright and full of stories.',
  ],
  Friendship: [
    'I am surrounded by people who are glad I exist.', 'My friendships are easy, loyal and full of laughter.',
    'I am the kind of friend I always wanted to find.', 'I am invited, included and missed when I am gone.',
  ],
  Creativity: [
    'Ideas arrive faster than I can write them down.', 'What I make matters to the people it reaches.',
    'I create freely and share it without apology.', 'My imagination is a place I can always return to.',
  ],
};

export function dailyDeck(a: Answers, day: string, n = 7): Affirmation[] {
  const rand = rng(hash(`${day}|${a.name ?? ''}`));
  const mine = a.priorities.filter((p) => POOL[p]);
  const tags = mine.length ? mine : Object.keys(POOL);
  const others = Object.keys(POOL).filter((t) => !tags.includes(t));
  const from = (ts: string[]) => shuffled(ts.flatMap((tag) => POOL[tag].map((text) => ({ id: `a_${hash(text).toString(36)}`, text, tag }))), rand);
  const primary = from(tags);
  const secondary = from(others);
  const lead = Math.min(primary.length, Math.max(n - 2, n - secondary.length));
  return shuffled([...primary.slice(0, lead), ...secondary.slice(0, n - lead)], rand).slice(0, n);
}
