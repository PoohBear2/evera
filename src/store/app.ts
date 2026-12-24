import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { Affirmation } from '@/logic/affirmations';
import { Challenge, markChallengeDay, startChallenge } from '@/logic/challenge';
import { gratitudeReply } from '@/logic/gratitude';
import { asName } from '@/logic/listen';
import { pickNarrator } from '@/logic/narrator';
import { cancelReminders, scheduleReminders } from '@/services/notifications';
import { clearRecordings } from '@/services/neural';
import { deleteVoice } from '@/services/ownVoice';
import { forgetPhoto } from '@/services/photos';
import { Answers, applyAnswer, emptyAnswers, stepById, STEPS } from '@/logic/quiz';
import { dailyMemory, forYou, rewriteStory, Story, writeSet } from '@/logic/stories';
import { emptyStreak, recordDay, Streak } from '@/logic/streak';
import { DayTime } from '@/logic/time';

export type Stage = 'welcome' | 'referral' | 'quiz' | 'ownvoice' | 'building' | 'paywall' | 'done';
export type Playlist = { id: string; name: string; emoji: string; storyIds: string[]; system?: 'favorites' | 'ondemand' };
export type StorySet = { id: string; prompt: string; storyIds: string[]; createdAt: number };
export type Gratitude = { id: string; day: string; text: string; reply: string };
export type WallItem = { id: string; title: string; photoUri?: string; cameTrue: boolean; createdAt: number };

export type SignInMethod = 'apple' | 'phone' | 'email';
/** A sample of the listener's own voice, kept on the voice server under a private id. */
export type OwnVoice = { id: string; createdAt: number };

type Data = {
  stage: Stage; stepId: string; answers: Answers; referralCode: string | null;
  entitled: boolean; subscribedAt: number | null;
  signedIn: boolean; appleUser: string | null; signInMethod: SignInMethod | null; accountLabel: string | null; signInPromptSeen: boolean;
  stories: Record<string, Story>; feed: string[]; sets: StorySet[]; daily: { day: string; storyId: string; first?: boolean } | null;
  playlists: Playlist[]; recent: string[]; queue: string[];
  savedAffirmations: Affirmation[]; deck: { day: string; index: number } | null;
  gratitude: Gratitude[]; gratitudeStreak: Streak; listenStreak: Streak;
  wall: WallItem[]; lifestyle: string[];
  voiceId: string; voiceAuto: boolean; ownVoice: OwnVoice | null; soundscape: string; speed: number; repeat: boolean;
  /** When the daily reminder goes out, as picked in onboarding. Null means they asked for none. */
  reminder: DayTime | null;
  challenge: Challenge; challengeBannerDismissed: boolean; counter: number;
  /** How many memories they have finished, and whether they were ever asked for a rating. */
  finished: number; askedForRating: boolean;
};

type Actions = {
  setStage: (stage: Stage) => void;
  setStep: (id: string) => void;
  answer: (stepId: string, value: unknown) => void;
  setReferral: (code: string | null) => void;
  prepareContent: (today: string) => void;
  completeOnboarding: (today: string) => void;
  ensureDaily: (today: string) => void;
  refreshFeed: () => void;
  /** Rewrites today's memory and the suggestions after something about their life changed. */
  retell: () => void;
  setEntitled: (on: boolean, at?: number) => void;
  setSignedIn: (user: string | null, method?: SignInMethod, label?: string) => void;
  markSignInPromptSeen: () => void;
  manifest: (prompt: string) => StorySet;
  rewrite: (id: string, change: { title?: string; instructions?: string }) => void;
  toggleFavorite: (id: string) => void;
  isFavorite: (id: string) => boolean;
  createPlaylist: (name: string) => string | null;
  renamePlaylist: (id: string, name: string) => void;
  deletePlaylist: (id: string) => void;
  addToPlaylist: (id: string, storyId: string) => void;
  removeFromPlaylist: (id: string, storyId: string) => void;
  markPlayed: (storyId: string, today: string) => void;
  /** Counts a memory heard to its end. True the one time it is right to ask for a rating. */
  markFinished: () => boolean;
  setQueue: (ids: string[]) => void;
  saveAffirmation: (a: Affirmation) => void;
  removeAffirmation: (id: string) => void;
  setDeckIndex: (day: string, index: number) => void;
  deckIndexFor: (day: string) => number;
  addGratitude: (text: string, today: string) => Gratitude | null;
  deleteGratitude: (id: string) => void;
  addWall: (item: { title: string; photoUri?: string }) => string | null;
  updateWall: (id: string, patch: Partial<Omit<WallItem, 'id'>>) => void;
  deleteWall: (id: string) => void;
  updateProfile: (patch: Partial<Answers>) => void;
  addPerson: (name: string, note: string) => void;
  removePerson: (id: string) => void;
  addChild: (name: string, age: number) => void;
  removeChild: (id: string) => void;
  addLifestyle: (tag: string) => void;
  removeLifestyle: (tag: string) => void;
  setVoice: (id: string) => void;
  setOwnVoice: (id: string, at?: number) => void;
  clearOwnVoice: () => void;
  setSoundscape: (id: string) => void;
  setSpeed: (speed: number) => void;
  setRepeat: (on: boolean) => void;
  setReminder: (at: DayTime | null) => void;
  beginChallenge: (today: string) => void;
  dismissChallengeBanner: () => void;
  reset: () => void;
};

export type AppState = Data & Actions;

const initial = (): Data => ({
  stage: 'welcome', stepId: 'name', answers: emptyAnswers(), referralCode: null,
  entitled: false, subscribedAt: null,
  signedIn: false, appleUser: null, signInMethod: null, accountLabel: null, signInPromptSeen: false,
  stories: {}, feed: [], sets: [], daily: null,
  playlists: [
    { id: 'favorites', name: 'Favorites', emoji: '', storyIds: [], system: 'favorites' },
    { id: 'ondemand', name: 'Your wishes', emoji: '', storyIds: [], system: 'ondemand' },
  ],
  recent: [], queue: [],
  savedAffirmations: [], deck: null,
  gratitude: [], gratitudeStreak: emptyStreak(), listenStreak: emptyStreak(),
  wall: [], lifestyle: [],
  voiceId: 'aurora', voiceAuto: true, ownVoice: null, soundscape: 'none', speed: 1, repeat: false,
  reminder: { hour: 8, minute: 30 },
  challenge: null, challengeBannerDismissed: false, counter: 0,
  finished: 0, askedForRating: false,
});

const index = (list: Story[]) => Object.fromEntries(list.map((s) => [s.id, s]));
const mapPlaylist = (ps: Playlist[], id: string, fn: (p: Playlist) => Playlist) => ps.map((p) => (p.id === id ? fn(p) : p));

/** What someone typed or said, starting with a capital, the way they would write it down. */
const asWritten = (text: string) => text.trim().replace(/^./, (c) => c.toUpperCase());

export const useApp = create<AppState>()(
  persist(
    (set, get) => {
      const uid = (prefix: string) => {
        const counter = get().counter + 1;
        set({ counter });
        return `${prefix}_${counter}`;
      };
      /** Everything the stories are written from. */
      const life = (): Answers => ({ ...get().answers, lifestyle: get().lifestyle });
      /** A memory they saved to a playlist or rewrote themselves is theirs now and is never written over. */
      const theirs = (id: string) => !!get().stories[id]?.instructions || get().playlists.some((p) => p.storyIds.includes(id));
      /** Changes a detail of their life, and lets the memories follow once there are any. */
      const change = (patch: Partial<Data>) => {
        set(patch);
        if (get().feed.length) get().retell();
      };
      return {
        ...initial(),
        setStage: (stage) => set({ stage }),
        setStep: (id) => set({ stepId: stepById(id).id }),
        answer: (stepId, value) => set({ answers: applyAnswer(get().answers, stepById(stepId), value) }),
        setReferral: (code) => set({ referralCode: code?.trim() || null }),

        prepareContent: (today) => {
          if (get().voiceAuto) set({ voiceId: pickNarrator(get().answers) });
          get().refreshFeed();
          get().ensureDaily(today);
        },
        completeOnboarding: (today) => {
          get().prepareContent(today);
          set({ stage: 'paywall' });
        },
        ensureDaily: (today) => {
          if (get().daily?.day === today) return;
          const first = get().daily === null;
          const story = dailyMemory(life(), today, first, get().feed.map((id) => get().stories[id]?.title));
          set({ stories: { ...get().stories, [story.id]: story }, daily: { day: today, storyId: story.id, first } });
        },
        retell: () => {
          get().refreshFeed();
          const today = get().daily;
          if (!today || theirs(today.storyId)) return;
          const story = dailyMemory(life(), today.day, today.first, get().feed.map((id) => get().stories[id]?.title));
          set({ stories: { ...get().stories, [story.id]: story } });
        },
        refreshFeed: () => {
          const daily = get().daily;
          const list = forYou(life(), 6, daily ? [get().stories[daily.storyId]?.title] : []).map((s) => (theirs(s.id) ? { ...s, id: uid(s.id) } : s));
          set({ stories: { ...get().stories, ...index(list) }, feed: list.map((s) => s.id) });
        },

        setEntitled: (on, at) => set({ entitled: on, subscribedAt: on ? (at ?? get().subscribedAt ?? Date.now()) : get().subscribedAt }),
        setSignedIn: (user, method = 'apple', label) => set({ signedIn: !!user, appleUser: user, signInMethod: user ? method : null, accountLabel: user ? label ?? null : null }),
        markSignInPromptSeen: () => set({ signInPromptSeen: true }),

        manifest: (said) => {
          const prompt = asWritten(said);
          const id = uid('set');
          const seed = get().counter * 10;
          const list = writeSet(life(), prompt, 4, seed).map((s, i) => ({ ...s, id: `${id}_${i}` }));
          const entry: StorySet = { id, prompt, storyIds: list.map((s) => s.id), createdAt: Date.now() };
          set({
            stories: { ...get().stories, ...index(list) },
            sets: [entry, ...get().sets],
            playlists: mapPlaylist(get().playlists, 'ondemand', (p) => ({ ...p, storyIds: [...entry.storyIds, ...p.storyIds] })),
          });
          return entry;
        },
        rewrite: (id, change) => {
          const story = get().stories[id];
          if (story) set({ stories: { ...get().stories, [id]: rewriteStory(life(), story, change) } });
        },

        toggleFavorite: (id) =>
          set({
            playlists: mapPlaylist(get().playlists, 'favorites', (p) => ({
              ...p, storyIds: p.storyIds.includes(id) ? p.storyIds.filter((x) => x !== id) : [id, ...p.storyIds],
            })),
          }),
        isFavorite: (id) => !!get().playlists.find((p) => p.system === 'favorites')?.storyIds.includes(id),
        createPlaylist: (name) => {
          const clean = name.trim();
          if (!clean) return null;
          const id = uid('pl');
          set({ playlists: [...get().playlists, { id, name: clean, emoji: '', storyIds: [] }] });
          return id;
        },
        renamePlaylist: (id, name) => {
          const clean = name.trim();
          if (clean) set({ playlists: mapPlaylist(get().playlists, id, (p) => (p.system ? p : { ...p, name: clean })) });
        },
        deletePlaylist: (id) => set({ playlists: get().playlists.filter((p) => p.id !== id || p.system) }),
        addToPlaylist: (id, storyId) =>
          set({ playlists: mapPlaylist(get().playlists, id, (p) => (p.storyIds.includes(storyId) ? p : { ...p, storyIds: [...p.storyIds, storyId] })) }),
        removeFromPlaylist: (id, storyId) =>
          set({ playlists: mapPlaylist(get().playlists, id, (p) => ({ ...p, storyIds: p.storyIds.filter((x) => x !== storyId) })) }),
        markPlayed: (storyId, today) =>
          set({
            recent: [storyId, ...get().recent.filter((x) => x !== storyId)].slice(0, 12),
            listenStreak: recordDay(get().listenStreak, today),
            challenge: markChallengeDay(get().challenge, today),
          }),
        markFinished: () => {
          const finished = get().finished + 1;
          const ask = finished >= 3 && !get().askedForRating;
          set({ finished, ...(ask ? { askedForRating: true } : {}) });
          return ask;
        },
        setQueue: (ids) => set({ queue: ids }),

        saveAffirmation: (a) => {
          if (!get().savedAffirmations.some((x) => x.id === a.id)) set({ savedAffirmations: [a, ...get().savedAffirmations] });
        },
        removeAffirmation: (id) => set({ savedAffirmations: get().savedAffirmations.filter((x) => x.id !== id) }),
        setDeckIndex: (day, i) => set({ deck: { day, index: i } }),
        deckIndexFor: (day) => (get().deck?.day === day ? get().deck!.index : 0),

        addGratitude: (text, today) => {
          const clean = asWritten(text);
          if (!clean) return null;
          const entry: Gratitude = { id: uid('g'), day: today, text: clean, reply: gratitudeReply(clean) };
          set({ gratitude: [entry, ...get().gratitude], gratitudeStreak: recordDay(get().gratitudeStreak, today) });
          return entry;
        },
        deleteGratitude: (id) => set({ gratitude: get().gratitude.filter((g) => g.id !== id) }),

        addWall: ({ title, photoUri }) => {
          const clean = asWritten(title);
          if (!clean) return null;
          const id = uid('w');
          set({ wall: [{ id, title: clean, photoUri, cameTrue: false, createdAt: Date.now() }, ...get().wall] });
          return id;
        },
        updateWall: (id, patch) => {
          const old = get().wall.find((w) => w.id === id)?.photoUri;
          if (patch.photoUri && old !== patch.photoUri) forgetPhoto(old);
          set({ wall: get().wall.map((w) => (w.id === id ? { ...w, ...patch, title: patch.title?.trim() || w.title } : w)) });
        },
        deleteWall: (id) => {
          forgetPhoto(get().wall.find((w) => w.id === id)?.photoUri);
          set({ wall: get().wall.filter((w) => w.id !== id) });
        },

        updateProfile: (patch) => change({ answers: { ...get().answers, ...patch } }),
        addPerson: (name, note) => {
          if (name.trim()) change({ answers: { ...get().answers, people: [...get().answers.people, { id: uid('p'), name: asName(name), note: note.trim() }] } });
        },
        removePerson: (id) => {
          const a = get().answers;
          const gone = a.people.find((p) => p.id === id);
          change({ answers: { ...a, people: a.people.filter((p) => p.id !== id), ...(gone?.partner ? { partnerName: undefined, partnerNote: undefined } : {}) } });
        },
        addChild: (name, age) => {
          if (name.trim()) change({ answers: { ...get().answers, hasKids: true, kids: [...get().answers.kids, { id: uid('k'), name: asName(name), age }] } });
        },
        removeChild: (id) => change({ answers: { ...get().answers, kids: get().answers.kids.filter((k) => k.id !== id) } }),
        addLifestyle: (tag) => {
          const clean = tag.trim();
          if (clean && !get().lifestyle.some((t) => t.toLowerCase() === clean.toLowerCase())) change({ lifestyle: [...get().lifestyle, clean] });
        },
        removeLifestyle: (tag) => change({ lifestyle: get().lifestyle.filter((t) => t !== tag) }),

        setVoice: (voiceId) => set({ voiceId, voiceAuto: false }),
        setOwnVoice: (id, at = Date.now()) => {
          const old = get().ownVoice;
          if (old && old.id !== id) deleteVoice(old.id);
          set({ ownVoice: { id, createdAt: at }, voiceId: 'me', voiceAuto: false });
        },
        clearOwnVoice: () => {
          const old = get().ownVoice;
          if (old) deleteVoice(old.id);
          set({ ownVoice: null, ...(get().voiceId === 'me' ? { voiceId: pickNarrator(get().answers), voiceAuto: true } : {}) });
        },
        setSoundscape: (soundscape) => set({ soundscape }),
        setSpeed: (speed) => set({ speed }),
        setRepeat: (repeat) => set({ repeat }),
        setReminder: (reminder) => {
          set({ reminder });
          // During onboarding nothing is scheduled yet; that happens once they are in.
          if (zone(get()) === 'app') scheduleReminders(get().answers.name, reminder);
        },
        beginChallenge: (today) => set({ challenge: startChallenge(today), challengeBannerDismissed: true }),
        dismissChallengeBanner: () => set({ challengeBannerDismissed: true }),
        reset: () => {
          const old = get().ownVoice;
          if (old) deleteVoice(old.id);
          get().wall.forEach((w) => forgetPhoto(w.photoUri));
          clearRecordings();
          cancelReminders();
          set(initial());
        },
      };
    },
    { name: 'evera-v1', storage: createJSONStorage(() => AsyncStorage), version: 3, migrate: (saved) => migrate(saved) as AppState }
  )
);

/** Installs saved before onboarding was shortened may be parked on a screen or question that no longer exists. */
export function migrate(saved: unknown): unknown {
  if (!saved || typeof saved !== 'object') return saved;
  const s = { ...(saved as Record<string, unknown>) };
  if (s.stage === 'notifications') s.stage = 'referral';
  if (s.stage === 'intro') s.stage = 'quiz';
  if (!STEPS.some((step) => step.id === s.stepId)) s.stepId = STEPS[0].id;
  if ('trialStartedAt' in s) {
    if (s.subscribedAt === undefined) s.subscribedAt = s.trialStartedAt;
    delete s.trialStartedAt;
  }
  if (Array.isArray(s.playlists)) s.playlists = (s.playlists as Playlist[]).map((p) => ({ ...p, emoji: '', name: p.system === 'ondemand' ? 'Your wishes' : p.name }));
  if (s.reminder === undefined) s.reminder = { hour: 8, minute: 30 };
  return s;
}

export type Zone = 'onboarding' | 'paywall' | 'app';

/**
 * The only three places anyone can be. There is no free tier: the app itself opens only for someone
 * who has finished onboarding and holds an active entitlement. Everyone else who has finished
 * onboarding (never subscribed, lapsed, refunded) is at the paywall.
 */
export function zone(s: Pick<AppState, 'stage' | 'entitled'>): Zone {
  if (s.stage !== 'paywall' && s.stage !== 'done') return 'onboarding';
  return s.entitled ? 'app' : 'paywall';
}

/** The screen that belongs to that zone, given what the person has done so far. */
export function gate(s: Pick<AppState, 'stage' | 'entitled'>): string {
  const z = zone(s);
  if (z === 'app') return '/(tabs)';
  return z === 'paywall' ? '/paywall' : `/${s.stage}`;
}
