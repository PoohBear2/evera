import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';
import { Alert } from 'react-native';

import Daily from '@/app/(tabs)/daily';
import Home, { WRITING_MS } from '@/app/(tabs)/index';
import Library from '@/app/(tabs)/library';
import Profile from '@/app/(tabs)/profile';
import ChallengeScreen from '@/app/challenge';
import Desires from '@/app/desires';
import PlaylistScreen from '@/app/playlist/[id]';
import SetScreen from '@/app/set/[id]';
import Settings, { subscriptionLine } from '@/app/settings';
import Player from '@/app/story/[id]';
import Voices from '@/app/voices';
import { dateKey } from '@/logic/time';
import { useApp } from '@/store/app';

let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), push: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => mockParams,
  Redirect: () => null,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const s = () => useApp.getState();
const tick = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const press = async (id: string) => { await act(async () => { fireEvent.press(screen.getByTestId(id)); }); };
const type = async (id: string, text: string) => { await act(async () => { fireEvent.changeText(screen.getByTestId(id), text); }); };
/** Presses the button with this label on the most recent native alert. */
const alertPress = async (label: string) => {
  const calls = (Alert.alert as jest.Mock).mock.calls;
  const buttons = calls[calls.length - 1][2] as { text: string; onPress?: () => void }[];
  await act(async () => { buttons.find((b) => b.text === label)!.onPress?.(); });
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  s().reset();
  s().answer('name', 'Mickey');
  s().answer('desire', 'financial freedom');
  s().answer('priorities', ['Wealth', 'Love']);
  s().completeOnboarding(dateKey());
  s().setEntitled(true, Date.now());
  s().setStage('done');
  (router.push as jest.Mock).mockClear();
  (router.replace as jest.Mock).mockClear();
  (router.back as jest.Mock).mockClear();
  mockParams = {};
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

describe('home', () => {
  it('greets by name and shows today, for-you and the challenge banner', async () => {
    await render(<Home />);
    expect(screen.getByText(/Let’s manifest, Mickey/)).toBeTruthy();
    expect(screen.getByText('What do you want to manifest today?')).toBeTruthy();
    expect(screen.getByTestId('home-playlist-favorites')).toBeTruthy();
    expect(screen.getByTestId('home-playlist-ondemand')).toBeTruthy();
    expect(screen.getByTestId('home-daily')).toBeTruthy();
    expect(screen.getByTestId('home-countdown').props.children.join('')).toMatch(/Refreshes in \d\d:\d\d:\d\d/);
    s().feed.forEach((id) => expect(screen.getByTestId(`story-${id}`)).toBeTruthy());
    expect(screen.getByText(/21-day challenge is here/)).toBeTruthy();
    await press('home-challenge-dismiss');
    expect(screen.queryByText(/21-day challenge is here/)).toBeNull();
  });

  it('turns a wish into four memories and opens them', async () => {
    await render(<Home />);
    await type('home-wish', 'living in the countryside');
    await press('home-wish-send');
    expect(screen.getByText('Writing your memories')).toBeTruthy();
    await tick(WRITING_MS + 10);
    expect(s().sets).toHaveLength(1);
    expect(router.push).toHaveBeenCalledWith(`/set/${s().sets[0].id}`);
    expect(screen.getByText('“living in the countryside”')).toBeTruthy();
  });

  it('ignores an empty wish', async () => {
    await render(<Home />);
    await type('home-wish', '   ');
    await press('home-wish-send');
    await tick(WRITING_MS + 10);
    expect(s().sets).toHaveLength(0);
  });

  it('opens the daily memory with the feed queued behind it', async () => {
    await render(<Home />);
    await press('home-daily');
    expect(router.push).toHaveBeenCalledWith(`/story/${s().daily!.storyId}`);
    expect(s().queue).toEqual(s().feed);
  });

  it('favourites straight from a card', async () => {
    await render(<Home />);
    const id = s().feed[0];
    await press(`heart-${id}`);
    expect(s().isFavorite(id)).toBe(true);
  });
});

describe('story set', () => {
  it('shows the four stories and plays them in order', async () => {
    const set = s().manifest('a house by the sea');
    mockParams = { id: set.id };
    await render(<SetScreen />);
    set.storyIds.forEach((id) => expect(screen.getByTestId(`story-${id}`)).toBeTruthy());
    await press('set-play-all');
    expect(router.push).toHaveBeenCalledWith(`/story/${set.storyIds[0]}`);
    expect(s().queue).toEqual(set.storyIds.slice(1));
  });
});

describe('player', () => {
  const open = async () => {
    const id = s().feed[0];
    s().setQueue([s().feed[1]]);
    mockParams = { id };
    await render(<Player />);
    await tick(10);
    return id;
  };

  it('starts reading, counts the listen and highlights lines', async () => {
    const id = await open();
    expect(screen.getByTestId('player-title').props.children).toBe(s().stories[id].title);
    expect(s().recent[0]).toBe(id);
    expect(s().listenStreak.count).toBe(1);
    expect(screen.getByLabelText('Pause')).toBeTruthy();
    await press('player-toggle');
    expect(screen.getByLabelText('Play')).toBeTruthy();
  });

  it('jumps to a tapped line and skips', async () => {
    await open();
    await press('player-toggle');
    await press('line-4');
    expect(screen.getByTestId('line-4').props.accessibilityState.selected).toBe(true);
    await press('player-back');
    expect(screen.getByTestId('line-2').props.accessibilityState.selected).toBe(true);
    await press('player-forward');
    expect(screen.getByTestId('line-4').props.accessibilityState.selected).toBe(true);
  });

  it('moves to the next memory in the queue when one ends', async () => {
    const id = await open();
    const next = s().feed[1];
    for (let i = 0; i < s().stories[id].lines.length + 2; i++) await tick(5);
    expect(router.replace).toHaveBeenCalledWith(`/story/${next}`);
    expect(s().queue).toEqual([]);
  });

  it('cycles speed, toggles repeat and picks a soundscape', async () => {
    await open();
    await press('player-speed');
    expect(s().speed).toBe(1.2);
    await press('player-repeat');
    expect(s().repeat).toBe(true);
    await press('player-sound');
    await press('sound-rain');
    expect(s().soundscape).toBe('rain');
  });

  it('rewrites the memory from the edit sheet', async () => {
    const id = await open();
    const before = s().stories[id].lines;
    await press('player-edit');
    await type('edit-title', 'Sunday in Kyoto');
    await type('edit-instructions', 'set it in Kyoto');
    await press('edit-submit');
    await tick(1500);
    expect(s().stories[id].title).toBe('Sunday in Kyoto');
    expect(s().stories[id].lines).not.toEqual(before);
    expect(screen.getByTestId('player-title').props.children).toBe('Sunday in Kyoto');
  });

  it('adds the memory to a playlist', async () => {
    const pid = s().createPlaylist('Bedtime')!;
    const id = await open();
    await press('player-playlist');
    await press(`add-to-${pid}`);
    expect(s().playlists.find((p) => p.id === pid)!.storyIds).toEqual([id]);
  });
});

describe('library and playlists', () => {
  it('creates a playlist and opens it', async () => {
    await render(<Library />);
    expect(screen.getByText('Favorites')).toBeTruthy();
    expect(screen.getByText('On Demand')).toBeTruthy();
    await press('playlist-create');
    await type('playlist-name', 'Morning walk');
    await press('playlist-save');
    const created = s().playlists.find((p) => p.name === 'Morning walk')!;
    expect(router.push).toHaveBeenCalledWith(`/playlist/${created.id}`);
  });

  it('renames, empties and deletes a playlist with confirmation', async () => {
    const pid = s().createPlaylist('Bedtime')!;
    s().addToPlaylist(pid, s().feed[0]);
    mockParams = { id: pid };
    await render(<PlaylistScreen />);
    await press('playlist-menu');
    await press('playlist-rename');
    await type('rename-input', 'Wind down');
    await press('rename-save');
    expect(s().playlists.find((p) => p.id === pid)!.name).toBe('Wind down');
    await press(`remove-${s().feed[0]}`);
    expect(s().playlists.find((p) => p.id === pid)!.storyIds).toEqual([]);
    await press('playlist-menu');
    await press('playlist-delete');
    await alertPress('Cancel');
    expect(s().playlists.find((p) => p.id === pid)).toBeTruthy();
    await press('playlist-menu');
    await press('playlist-delete');
    await alertPress('Delete');
    expect(s().playlists.find((p) => p.id === pid)).toBeUndefined();
    expect(router.back).toHaveBeenCalled();
  });

  it('does not offer rename or delete on system playlists', async () => {
    mockParams = { id: 'favorites' };
    await render(<PlaylistScreen />);
    expect(screen.queryByTestId('playlist-menu')).toBeNull();
  });
});

describe('daily rituals', () => {
  it('keeps or passes affirmations until the deck is done', async () => {
    await render(<Daily />);
    const first = screen.getByTestId('affirmation-text').props.children;
    await press('affirmation-save');
    await tick(250);
    expect(s().savedAffirmations.map((a) => a.text)).toEqual([first]);
    expect(screen.getByTestId('affirmation-text').props.children).not.toBe(first);
    for (let i = 0; i < 6; i++) { await press('affirmation-pass'); await tick(250); }
    expect(screen.getByTestId('deck-done')).toBeTruthy();
    expect(s().savedAffirmations).toHaveLength(1);
    await press('saved-open');
    expect(screen.getByText(first)).toBeTruthy();
    await press(`unsave-${s().savedAffirmations[0].id}`);
    expect(s().savedAffirmations).toEqual([]);
  });

  it('journals gratitude, replies and builds the streak', async () => {
    await render(<Daily />);
    await press('segment-gratitude');
    expect(screen.getByTestId('gratitude-streak').props.children).toBe(0);
    await type('gratitude-input', 'My sister called');
    await press('gratitude-input-send');
    expect(screen.getByText('My sister called')).toBeTruthy();
    expect(screen.getByText(s().gratitude[0].reply)).toBeTruthy();
    expect(screen.getByTestId('gratitude-streak').props.children).toBe(1);
    await press(`gratitude-delete-${s().gratitude[0].id}`);
    await alertPress('Delete');
    expect(s().gratitude).toEqual([]);
  });

  it('adds, marks, filters and deletes moments on the wall', async () => {
    await render(<Daily />);
    await press('segment-wall');
    expect(screen.getByTestId('wall-empty')).toBeTruthy();
    await type('wall-input', 'Got the flat');
    await press('wall-input-send');
    const id = s().wall[0].id;
    await press(`wall-${id}`);
    await type('wall-edit-title', 'Got the keys');
    await act(async () => { fireEvent(screen.getByTestId('wall-came-true'), 'valueChange', true); });
    await press('wall-save');
    expect(s().wall[0]).toMatchObject({ title: 'Got the keys', cameTrue: true });
    await press('segment-coming');
    expect(screen.queryByTestId(`wall-${id}`)).toBeNull();
    await press('segment-true');
    await press(`wall-${id}`);
    await press('wall-delete');
    await alertPress('Delete');
    expect(s().wall).toEqual([]);
  });
});

describe('profile, desires, voices, settings, challenge', () => {
  it('edits basics and manages people, kids and lifestyle', async () => {
    await render(<Profile />);
    await press('edit-basics');
    await type('sheet-field-2', 'Lisbon');
    await press('sheet-save');
    expect(s().answers.city).toBe('Lisbon');
    await press('add-person');
    await type('sheet-field-1', 'Mum');
    await type('sheet-field-2', 'my rock');
    await press('sheet-save');
    expect(screen.getByText('Mum')).toBeTruthy();
    await press('remove-person-Mum');
    await alertPress('Remove');
    expect(s().answers.people).toEqual([]);
    await press('add-kid');
    await type('sheet-field-1', 'Kim');
    await type('sheet-field-2', '4');
    await press('sheet-save');
    expect(screen.getByText('4 years old')).toBeTruthy();
    await press('add-lifestyle');
    await type('sheet-field-1', 'Matcha');
    await press('sheet-save');
    await press('tag-Matcha');
    expect(s().lifestyle).toEqual([]);
  });

  it('saving desires refreshes the for-you feed', async () => {
    await render(<Desires />);
    await press('priority-Wealth');
    await press('priority-Love');
    await press('priority-Peace');
    await type('desire-input', 'calm');
    await press('desires-save');
    expect(s().answers.priorities).toEqual(['Peace']);
    expect(s().stories[s().feed[0]].category).toBe('peace');
    expect(router.back).toHaveBeenCalled();
  });

  it('changes the narrator and confirms it', async () => {
    await render(<Voices />);
    await press('voice-sol');
    expect(s().voiceId).toBe('sol');
    expect(Alert.alert).toHaveBeenCalledWith('Voice Changed', expect.stringContaining('Sol'), expect.anything());
  });

  it('describes the subscription state', () => {
    expect(subscriptionLine(null)).toBe('No active subscription');
    expect(subscriptionLine(0)).toBe('Evera Unlimited · $5.99 per week');
  });

  it('deleting the account asks first, then wipes and returns to the start', async () => {
    await render(<Settings />);
    await press('settings-delete');
    await alertPress('Cancel');
    expect(s().answers.name).toBe('Mickey');
    await press('settings-delete');
    await alertPress('Delete everything');
    expect(s().answers.name).toBeUndefined();
    expect(s().entitled).toBe(false);
    expect(router.replace).toHaveBeenCalledWith('/welcome');
  });

  it('ending the subscription sends people back to the paywall', async () => {
    await render(<Settings />);
    await press('settings-subscription');
    await alertPress('End subscription (test)');
    expect(s().entitled).toBe(false);
    expect(router.replace).toHaveBeenCalledWith('/paywall');
  });

  it('starts the challenge and completes today after a listen', async () => {
    const view = await render(<ChallengeScreen />);
    await press('challenge-start');
    expect(screen.getByText(/Day 1 of 21/)).toBeTruthy();
    expect(screen.getByTestId('challenge-listen')).toBeTruthy();
    await act(async () => { s().markPlayed(s().feed[0], dateKey()); });
    expect(screen.getByTestId('challenge-done')).toBeTruthy();
    expect(screen.getByTestId('challenge-status').props.children.join('')).toMatch(/^1 of 21 days complete/);
    view.unmount();
  });
});
