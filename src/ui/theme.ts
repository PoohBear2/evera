/** Soft blush palette: near-white pages, frosted cards, plum ink. */
export const C = {
  night: '#F9ECF3', indigo: '#F6E6EF', ember: '#ECD9E6',
  text: '#2E1A2E', muted: 'rgba(46,26,46,0.58)', faint: 'rgba(46,26,46,0.34)',
  card: 'rgba(255,255,255,0.55)', cardStrong: 'rgba(255,255,255,0.82)', line: 'rgba(46,26,46,0.07)',
  fill: '#4A2343', fillSoft: '#7A5C76', onFill: '#FFFFFF',
  plum: '#4A2343', ink: '#2E1A2E', inkMuted: 'rgba(46,26,46,0.58)',
  accent: '#7A5574', rose: '#E0486E',
  sheet: '#FFF8FB', sheetLine: 'rgba(46,26,46,0.10)', scrim: 'rgba(46,26,46,0.28)',
};
/** Page washes. PALE is the everyday app, ROSE is the warmer onboarding. */
export const PALE = ['#FCF1F6', '#F8E9F1', '#F1DFEA', '#ECD9E6'] as const;
export const ROSE = ['#FCEEE8', '#F8DDDF', '#F0BDD2', '#E3A1C2'] as const;
export const F = {
  serif: 'InstrumentSerif_400Regular', serifItalic: 'InstrumentSerif_400Regular_Italic',
  sans: 'Figtree_400Regular', medium: 'Figtree_500Medium', bold: 'Figtree_600SemiBold',
};
/** A barely-there tint per theme, used to wash frosted cards. */
export const ART: Record<string, readonly [string, string, string]> = {
  love: ['#FFFFFF', '#FBE3EC', '#F6CFDE'], wealth: ['#FFFFFF', '#FBEEDC', '#F6E0C4'], career: ['#FFFFFF', '#E8EDFB', '#D8E0F8'],
  confidence: ['#FFFFFF', '#F8E2F1', '#F1CFE6'], home: ['#FFFFFF', '#FBE9DF', '#F6D9C9'], peace: ['#FFFFFF', '#E2F3F0', '#CFEAE5'],
  open: ['#FFFFFF', '#EEE6FA', '#E1D5F5'],
};
