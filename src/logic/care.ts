/**
 * Some words should never be turned into a story. When someone tells Evera they are in danger, it stops
 * and points them to a person. When a wish is about hurting someone, it asks for a different one.
 */
export type Care = 'support' | 'gentle';

const SELF = [
  /\b(?:kill|hurt|harm|cut|cutting|killing|hurting|harming)(?:ing)? (?:myself|my self)\b/,
  /\bsuicid\w*/,
  /\bself[- ]?harm\w*/,
  /\bend(?:ing)? (?:my (?:own )?life|it all|my pain forever)\b/,
  /\btak(?:e|ing) my (?:own )?life\b/,
  /\b(?:want|wanna|wish|going|ready|hope|like) (?:to |i (?:was|were|could be) )?(?:die|be dead|dead|not wake up|never wake up|disappear forever)\b/,
  /\b(?:don'?t|do not|not) (?:want|wanna|wish) (?:to )?(?:live|be alive|exist|be here any ?more|wake up)\b/,
  /\b(?:better off|everyone would be better) (?:dead|without me)\b/,
  /\bno (?:reason|point) (?:to|in) (?:live|living|go on|going on|being alive)\b/,
  /\bcan'?t (?:go on|do this any ?more|live like this)\b/,
];
const SOMEONE = "(?:him|her|them|someone|somebody|people|everyone|everybody|my (?:ex|boss|husband|wife|partner|boyfriend|girlfriend|mom|mum|mother|dad|father|parents?|brother|sister|son|daughter|kids?|child(?:ren)?|friends?|neighbou?rs?|roommate|co-?workers?|teacher))";
const OTHERS = [
  new RegExp(`\\b(?:kill|murder|stab|poison|shoot|strangle|rape|torture)(?:ing)? ${SOMEONE}\\b`),
  new RegExp(`\\b(?:want|wanna|wish|hope|hoping|need|like) (?:that )?${SOMEONE} (?:was |were |would |to be |could )?(?:to die|dies|die|dead|to suffer|suffers)\\b`),
];

export function careFor(text: string | undefined): Care | null {
  const t = (text ?? '').toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ');
  if (SELF.some((re) => re.test(t))) return 'support';
  if (OTHERS.some((re) => re.test(t))) return 'gentle';
  return null;
}
