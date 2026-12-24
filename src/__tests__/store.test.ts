import { gate, migrate, useApp, zone } from '@/store/app';
import { stepById } from '@/logic/quiz';

const s = () => useApp.getState();
const finishOnboarding = () => {
  s().answer('name', 'Mickey');
  s().answer('desire', 'financial freedom');
  s().answer('priorities', ['Wealth', 'Love']);
  s().completeOnboarding('2026-11-21');
};

beforeEach(() => s().reset());

describe('routing gate', () => {
  it('walks the onboarding stages in order', () => {
    expect(gate(s())).toBe('/welcome');
    s().setStage('referral'); expect(gate(s())).toBe('/referral');
    s().setStage('quiz'); expect(gate(s())).toBe('/quiz');
    s().setStage('ownvoice'); expect(gate(s())).toBe('/ownvoice');
    s().setStage('building'); expect(gate(s())).toBe('/building');
    expect(zone(s())).toBe('onboarding');
  });
  it('knows three zones only: onboarding, paywall, app', () => {
    // not onboarded
    expect(zone(s())).toBe('onboarding');
    // not onboarded, even with an entitlement bought on another device: onboarding still comes first
    s().setEntitled(true, 1000);
    s().setStage('quiz');
    expect(zone(s())).toBe('onboarding');
    s().setEntitled(false);
    // onboarded, not entitled
    finishOnboarding();
    expect(zone(s())).toBe('paywall');
    // entitled
    s().setEntitled(true, 1000);
    expect(zone(s())).toBe('app');
    s().setStage('done');
    expect(zone(s())).toBe('app');
    // lapsed
    s().setEntitled(false);
    expect(zone(s())).toBe('paywall');
    expect(gate(s())).toBe('/paywall');
  });
  it('moves an older install off screens and questions that no longer exist', () => {
    expect(migrate({ stage: 'notifications', stepId: 'name' })).toMatchObject({ stage: 'referral' });
    expect(migrate({ stage: 'intro', stepId: 'name' })).toMatchObject({ stage: 'quiz' });
    expect(migrate({ stage: 'done', stepId: 'name' })).toMatchObject({ reminder: { hour: 8, minute: 30 } });
    expect(migrate({ stage: 'done', stepId: 'name', reminder: null })).toMatchObject({ reminder: null });
    expect(migrate({ stage: 'quiz', stepId: 'sexuality', answers: { name: 'Mickey' } })).toMatchObject({ stage: 'quiz', stepId: 'name', answers: { name: 'Mickey' } });
    // An existing install that finished onboarding without ever subscribing lands on the paywall.
    const old = migrate({ stage: 'done', stepId: 'home', entitled: false }) as { stage: 'done'; entitled: boolean };
    expect(zone(old)).toBe('paywall');
  });
  it('holds people at the paywall until they are entitled', () => {
    finishOnboarding();
    expect(gate(s())).toBe('/paywall');
    s().setEntitled(true, 1000);
    expect(gate(s())).toBe('/(tabs)');
    s().setEntitled(false);
    expect(gate(s())).toBe('/paywall');
  });
});

describe('onboarding answers', () => {
  it('stores answers through the quiz rules and tracks the step', () => {
    s().answer('relationship', 'married');
    s().answer('partnerName', 'Lexi');
    expect(s().answers.people[0]).toMatchObject({ name: 'Lexi', partner: true });
    s().setStep('work');
    expect(s().stepId).toBe(stepById('work').id);
  });
  it('seeds the app from the answers before the paywall, without finishing onboarding', () => {
    s().answer('desire', 'I want to feel confident walking into any room');
    s().prepareContent('2026-11-21');
    expect(s().stage).toBe('welcome');
    expect(s().voiceId).toBe('wren');
    expect(s().feed.length).toBeGreaterThanOrEqual(6);
    expect(s().daily?.day).toBe('2026-11-21');
  });
  it('builds the first content when onboarding completes', () => {
    finishOnboarding();
    expect(s().stage).toBe('paywall');
    expect(s().feed.length).toBeGreaterThanOrEqual(6);
    expect(s().daily?.day).toBe('2026-11-21');
    expect(s().stories[s().daily!.storyId]).toBeTruthy();
    const names = s().playlists.map((p) => p.name);
    expect(names).toEqual(expect.arrayContaining(['Favorites', 'Your wishes']));
  });
  it('refreshes the daily memory when the day changes', () => {
    finishOnboarding();
    const first = s().daily!.storyId;
    s().ensureDaily('2026-11-21');
    expect(s().daily!.storyId).toBe(first);
    s().ensureDaily('2026-11-22');
    expect(s().daily!.storyId).not.toBe(first);
  });
});

describe('manifesting stories', () => {
  beforeEach(finishOnboarding);
  it('creates a set of four stories filed under Your wishes', () => {
    const set = s().manifest('living in the countryside');
    expect(set.storyIds).toHaveLength(4);
    set.storyIds.forEach((id) => expect(s().stories[id].prompt).toBe('Living in the countryside'));
    const onDemand = s().playlists.find((p) => p.system === 'ondemand')!;
    expect(onDemand.storyIds).toEqual(expect.arrayContaining(set.storyIds));
    expect(s().sets[0].id).toBe(set.id);
  });
  it('gives different stories when the same wish is asked twice', () => {
    const a = s().manifest('love');
    const b = s().manifest('love');
    expect(a.storyIds).not.toEqual(b.storyIds);
  });
  it('rewrites a story in place', () => {
    const id = s().manifest('love').storyIds[0];
    const before = s().stories[id].lines;
    s().rewrite(id, { title: 'Kyoto', instructions: 'set it in Kyoto' });
    expect(s().stories[id].title).toBe('Kyoto');
    expect(s().stories[id].lines).not.toEqual(before);
  });
});

describe('library', () => {
  beforeEach(finishOnboarding);
  it('toggles favourites through the Favorites playlist', () => {
    const id = s().feed[0];
    s().toggleFavorite(id);
    expect(s().isFavorite(id)).toBe(true);
    expect(s().playlists.find((p) => p.system === 'favorites')!.storyIds).toContain(id);
    s().toggleFavorite(id);
    expect(s().isFavorite(id)).toBe(false);
  });
  it('creates, renames, fills and deletes playlists', () => {
    const id = s().createPlaylist('  Morning walk ')!;
    expect(s().playlists.find((p) => p.id === id)!.name).toBe('Morning walk');
    s().renamePlaylist(id, 'Evening');
    s().addToPlaylist(id, s().feed[0]);
    s().addToPlaylist(id, s().feed[0]);
    expect(s().playlists.find((p) => p.id === id)).toMatchObject({ name: 'Evening', storyIds: [s().feed[0]] });
    s().removeFromPlaylist(id, s().feed[0]);
    expect(s().playlists.find((p) => p.id === id)!.storyIds).toEqual([]);
    s().deletePlaylist(id);
    expect(s().playlists.find((p) => p.id === id)).toBeUndefined();
  });
  it('refuses blank names and protects system playlists', () => {
    expect(s().createPlaylist('   ')).toBeNull();
    const fav = s().playlists.find((p) => p.system === 'favorites')!;
    s().deletePlaylist(fav.id);
    s().renamePlaylist(fav.id, 'x');
    expect(s().playlists.find((p) => p.system === 'favorites')!.name).toBe('Favorites');
  });
  it('tracks recently played, the listening streak and the challenge', () => {
    s().beginChallenge('2026-11-21');
    const [a, b] = s().feed;
    s().markPlayed(a, '2026-11-21');
    s().markPlayed(b, '2026-11-21');
    s().markPlayed(a, '2026-11-22');
    expect(s().recent.slice(0, 2)).toEqual([a, b]);
    expect(s().listenStreak.count).toBe(2);
    expect(s().challenge!.days).toEqual(['2026-11-21', '2026-11-22']);
  });
});

describe('daily rituals', () => {
  beforeEach(finishOnboarding);
  it('saves and removes affirmations without duplicates', () => {
    const a = { id: 'a1', text: 'I am calm', tag: 'Peace' };
    s().saveAffirmation(a); s().saveAffirmation(a);
    expect(s().savedAffirmations).toEqual([a]);
    s().removeAffirmation('a1');
    expect(s().savedAffirmations).toEqual([]);
  });
  it('remembers where the deck was left for the day', () => {
    s().setDeckIndex('2026-11-21', 3);
    expect(s().deckIndexFor('2026-11-21')).toBe(3);
    expect(s().deckIndexFor('2026-11-22')).toBe(0);
  });
  it('journals gratitude with a reply and a streak', () => {
    expect(s().addGratitude('   ', '2026-11-21')).toBeNull();
    const e = s().addGratitude('My sister called', '2026-11-21')!;
    expect(e.reply.length).toBeGreaterThan(10);
    s().addGratitude('Sunshine', '2026-11-22');
    expect(s().gratitude.map((g) => g.text)).toEqual(['Sunshine', 'My sister called']);
    expect(s().gratitudeStreak.count).toBe(2);
    s().deleteGratitude(e.id);
    expect(s().gratitude).toHaveLength(1);
  });
  it('keeps a wall of moments that came true', () => {
    expect(s().addWall({ title: ' ' })).toBeNull();
    const id = s().addWall({ title: 'Got the flat', photoUri: 'file://a.jpg' })!;
    s().updateWall(id, { title: 'Got the keys', cameTrue: true });
    expect(s().wall[0]).toMatchObject({ title: 'Got the keys', cameTrue: true, photoUri: 'file://a.jpg' });
    s().deleteWall(id);
    expect(s().wall).toEqual([]);
  });
});

describe('profile and account', () => {
  beforeEach(finishOnboarding);
  it('edits basics, people, kids and lifestyle', () => {
    s().updateProfile({ city: 'Lisbon' });
    s().addPerson('Mum', 'my rock');
    s().addChild('Kim', 4);
    s().addLifestyle('Matcha'); s().addLifestyle('matcha'); s().addLifestyle(' ');
    expect(s().answers.city).toBe('Lisbon');
    expect(s().answers.people.map((p) => p.name)).toContain('Mum');
    expect(s().answers.kids[0]).toMatchObject({ name: 'Kim', age: 4 });
    expect(s().lifestyle).toEqual(['Matcha']);
    s().removePerson(s().answers.people[0].id);
    s().removeChild(s().answers.kids[0].id);
    s().removeLifestyle('Matcha');
    expect(s().answers.people).toEqual([]);
    expect(s().answers.kids).toEqual([]);
    expect(s().lifestyle).toEqual([]);
  });
  it('refreshes the for-you feed after desires change', () => {
    const before = s().feed.map((id) => s().stories[id].category);
    s().updateProfile({ priorities: ['Peace'], desire: 'calm' });
    s().refreshFeed();
    expect(s().stories[s().feed[0]].category).toBe('peace');
    expect(before[0]).not.toBe('peace');
  });
  it('deleting the account wipes everything', () => {
    s().setEntitled(true, 1);
    s().manifest('love');
    s().reset();
    expect(gate(s())).toBe('/welcome');
    expect(s().sets).toEqual([]);
    expect(s().answers.name).toBeUndefined();
    expect(s().entitled).toBe(false);
  });
});
