import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';
import { Linking } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Speech from 'expo-speech';
import * as StoreReview from 'expo-store-review';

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
import { CareSheet } from '@/ui/care';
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
beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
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
    expect(screen.getByText(/^(Good (morning|afternoon|evening)|Still up), Mickey$/)).toBeTruthy();
    expect(screen.getByPlaceholderText('What are you dreaming of?')).toBeTruthy();
    expect(screen.getByTestId('home-daily')).toBeTruthy();
    s().feed.forEach((id) => expect(screen.getByTestId(`story-${id}`)).toBeTruthy());
    expect(screen.getByTestId('home-challenge')).toBeTruthy();
    await press('home-challenge-dismiss');
    expect(screen.queryByTestId('home-challenge')).toBeNull();
  });

  it('turns a wish into four memories and opens them', async () => {
    await render(<Home />);
    await type('home-wish', 'living in the countryside');
    await press('home-wish-send');
    expect(screen.getByTestId('writing-overlay')).toBeTruthy();
    await tick(WRITING_MS + 10);
    expect(s().sets).toHaveLength(1);
    expect(router.push).toHaveBeenCalledWith(`/set/${s().sets[0].id}`);
    expect(screen.getByText('Living in the countryside')).toBeTruthy();
    expect(screen.getByTestId('home-wish').props.value).toBe('');
  });

  it('answers someone who is in danger with help, and never turns it into a memory', async () => {
    await render(<><Home /><CareSheet /></>);
    await type('home-wish', 'I want to kill myself');
    await press('home-wish-send');
    await tick(WRITING_MS + 10);
    expect(s().sets).toHaveLength(0);
    expect(screen.getByTestId('care-call')).toBeTruthy();
    expect(screen.getByTestId('care-find')).toBeTruthy();
    await press('care-call');
    expect(Linking.openURL).toHaveBeenCalledWith('tel:988');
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

  const lit = (i: number) => screen.getByTestId(`line-${i}`).props.accessibilityState.selected;
  const readToTheEnd = async (id: string) => { for (const line of s().stories[id].lines) await tick(line.length * 10 + 20); };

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
    expect(lit(4)).toBe(true);
    await press('player-back');
    expect(lit(2)).toBe(true);
    await press('player-forward');
    expect(lit(4)).toBe(true);
  });

  it('moves to the next memory in the queue when one ends', async () => {
    const id = await open();
    const next = s().feed[1];
    await readToTheEnd(id);
    expect(router.replace).toHaveBeenCalledWith(`/story/${next}`);
    expect(s().queue).toEqual([]);
  });

  it('stops and says so when the phone’s voice is silent, instead of racing to the end', async () => {
    (Speech.speak as jest.Mock).mockImplementationOnce((_text: string, o: any) => { setTimeout(o.onDone, 0); });
    const id = await open();
    expect(screen.getByTestId('player-unreachable')).toBeTruthy();
    expect(screen.getByLabelText('Play')).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
    // Trying again picks up on the same line.
    await press('player-unreachable');
    expect(screen.queryByTestId('player-unreachable')).toBeNull();
    expect(screen.getByLabelText('Pause')).toBeTruthy();
    expect(Speech.speak).toHaveBeenLastCalledWith(s().stories[id].lines[0], expect.anything());
  });

  it('asks for a rating once, only after a few memories were heard to the end', async () => {
    (StoreReview.isAvailableAsync as jest.Mock).mockResolvedValue(true);
    s().markFinished();
    s().markFinished();
    const id = await open();
    expect(StoreReview.requestReview).not.toHaveBeenCalled();
    await readToTheEnd(id);
    expect(StoreReview.requestReview).toHaveBeenCalledTimes(1);
    expect(s().markFinished()).toBe(false);
    (StoreReview.isAvailableAsync as jest.Mock).mockResolvedValue(false);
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

  it('makes a new playlist without leaving the player, and puts the memory in it', async () => {
    const id = await open();
    await press('player-playlist');
    await press('playlist-new');
    await type('playlist-new-name', 'Slow mornings');
    await press('playlist-new-save');
    expect(s().playlists.find((p) => p.name === 'Slow mornings')!.storyIds).toEqual([id]);
  });
});

describe('library and playlists', () => {
  it('creates a playlist and opens it', async () => {
    await render(<Library />);
    expect(screen.getByText('Favorites')).toBeTruthy();
    expect(screen.getByText('Your wishes')).toBeTruthy();
    await press('playlist-create');
    await type('playlist-name', 'Morning walk');
    await press('playlist-save');
    const created = s().playlists.find((p) => p.name === 'Morning walk')!;
    expect(router.push).toHaveBeenCalledWith(`/playlist/${created.id}`);
  });

  it('takes the return key as yes when naming a playlist, and ignores it when there is no name', async () => {
    await render(<Library />);
    await press('playlist-create');
    const before = s().playlists.length;
    await act(async () => { fireEvent(screen.getByTestId('playlist-name'), 'submitEditing', { nativeEvent: { text: '' } }); });
    expect(s().playlists).toHaveLength(before);
    await type('playlist-name', 'Sunday');
    await act(async () => { fireEvent(screen.getByTestId('playlist-name'), 'submitEditing', { nativeEvent: { text: 'Sunday' } }); });
    expect(s().playlists.some((p) => p.name === 'Sunday')).toBe(true);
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
    await press('playlist-delete-no');
    expect(s().playlists.find((p) => p.id === pid)).toBeTruthy();
    await press('playlist-menu');
    await press('playlist-delete');
    await press('playlist-delete-yes');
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
    expect(screen.queryByTestId('gratitude-streak')).toBeNull();
    await type('gratitude-input', 'My sister called');
    await press('gratitude-input-send');
    expect(screen.getByText('My sister called')).toBeTruthy();
    expect(screen.getByText(s().gratitude[0].reply)).toBeTruthy();
    expect(screen.getByTestId('gratitude-streak').props.children).toBe('A beautiful start.');
    expect(screen.getByText('Today')).toBeTruthy();
    await press(`gratitude-delete-${s().gratitude[0].id}`);
    expect(s().gratitude).toHaveLength(1);
    await press('gratitude-delete-yes');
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
    expect(s().wall).toHaveLength(1);
    await press('wall-delete-yes');
    expect(s().wall).toEqual([]);
  });
});

describe('profile, desires, voices, settings, challenge', () => {
  it('edits basics and manages people, kids and lifestyle', async () => {
    await render(<Profile />);
    await press('edit-basics');
    await type('sheet-field-2', 'Lisbon');
    await type('sheet-field-4', 'Florist');
    await press('sheet-save');
    expect(s().answers.city).toBe('Lisbon');
    expect(s().answers.work).toBe('Florist');
    await press('add-person');
    await type('sheet-field-1', 'Mum');
    await type('sheet-field-2', 'my rock');
    await press('sheet-save');
    expect(screen.getByText('Mum')).toBeTruthy();
    await press('remove-person-Mum');
    expect(s().answers.people).toHaveLength(1);
    await press('remove-yes');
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

  it('changes the narrator and plays the new voice', async () => {
    await render(<Voices />);
    await press('voice-sol');
    expect(s().voiceId).toBe('sol');
    expect(screen.getByTestId('voice-sol').props.accessibilityState.selected).toBe(true);
    expect(Speech.speak).toHaveBeenLastCalledWith(expect.stringMatching(/I’m Sol/), expect.anything());
  });

  it('describes the subscription state', () => {
    expect(subscriptionLine(null)).toBe('No active subscription');
    expect(subscriptionLine(0)).toBe('Evera Unlimited · $5.99 per week');
  });

  it('deleting the account asks first, then wipes and returns to the start', async () => {
    await render(<Settings />);
    await press('settings-delete');
    await press('delete-no');
    expect(s().answers.name).toBe('Mickey');
    await press('settings-delete');
    await press('delete-yes');
    expect(s().answers.name).toBeUndefined();
    expect(s().entitled).toBe(false);
    expect(router.replace).toHaveBeenCalledWith('/welcome');
  });

  it('ending the subscription sends people back to the paywall', async () => {
    await render(<Settings />);
    await press('settings-subscription');
    await press('plan-end-test');
    expect(s().entitled).toBe(false);
    expect(router.replace).toHaveBeenCalledWith('/paywall');
  });

  it('changes the reminder time, turns it off, and says when the phone is blocking it', async () => {
    const schedule = Notifications.scheduleNotificationAsync as jest.Mock;
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
    schedule.mockClear();
    await render(<Settings />);
    await press('settings-reminder');
    await press('reminder-21-0');
    expect(s().reminder).toEqual({ hour: 21, minute: 0 });
    expect(schedule).toHaveBeenLastCalledWith(expect.objectContaining({ trigger: expect.objectContaining({ hour: 21, minute: 0 }) }));
    (Notifications.cancelAllScheduledNotificationsAsync as jest.Mock).mockClear();
    await press('reminder-off');
    expect(s().reminder).toBeNull();
    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
    (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValueOnce({ granted: false });
    await press('reminder-7-30');
    expect(screen.getByTestId('blocked-open')).toBeTruthy();
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false });
  });

  it('starts the challenge and completes today after a listen', async () => {
    const view = await render(<ChallengeScreen />);
    await press('challenge-start');
    expect(screen.getByText(/Day 1 of 21/)).toBeTruthy();
    expect(screen.getByTestId('challenge-listen')).toBeTruthy();
    await act(async () => { s().markPlayed(s().feed[0], dateKey()); });
    expect(screen.getByTestId('challenge-done')).toBeTruthy();
    expect(screen.getByTestId('challenge-status').props.children).toBe('1 of 21');
    view.unmount();
  });
});
