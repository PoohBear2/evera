import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, View } from 'react-native';

import { challengeStatus } from '@/logic/challenge';
import { currentStreak } from '@/logic/streak';
import { formatCountdown } from '@/logic/time';
import { useApp } from '@/store/app';
import { openStory, useClock } from '@/ui/hooks';
import { Button, Card, Field, LIFT, Orb, Screen, Sheet, Txt } from '@/ui/kit';
import { Heart, playlistEmoji, StoryCard, StoryRow } from '@/ui/story';
import { C, F } from '@/ui/theme';
import { warmStories } from '@/ui/usePlayer';

export const WRITING_MS = 2600;
const HINTS = ['I live in a house by the sea…', 'I am paid for work I love…', 'I wake up next to someone kind…', 'I feel at home in my body…'];

export default function Home() {
  const { today, untilMidnight } = useClock();
  const name = useApp((s) => s.answers.name);
  const streak = useApp((s) => currentStreak(s.listenStreak, today));
  const daily = useApp((s) => (s.daily ? s.stories[s.daily.storyId] : null));
  const feed = useApp((s) => s.feed);
  const stories = useApp((s) => s.stories);
  const sets = useApp((s) => s.sets);
  const recent = useApp((s) => s.recent);
  const challenge = useApp((s) => s.challenge);
  const bannerDismissed = useApp((s) => s.challengeBannerDismissed);
  const [wish, setWish] = useState('');
  const [writing, setWriting] = useState(false);
  const [hint, setHint] = useState(0);
  const [naming, setNaming] = useState(false);
  const [listName, setListName] = useState('');
  const playlists = useApp((s) => s.playlists);

  useEffect(() => { useApp.getState().ensureDaily(today); }, [today]);
  const voiceId = useApp((s) => s.voiceId);
  const firstFeed = feed[0];
  // Have today's moment (then the first suggestion) recorded before it is tapped.
  useEffect(() => { warmStories([daily ?? undefined, firstFeed ? useApp.getState().stories[firstFeed] : undefined]); }, [daily?.id, firstFeed, voiceId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const t = setInterval(() => setHint((h) => (h + 1) % HINTS.length), 3500);
    return () => clearInterval(t);
  }, []);

  const manifest = (raw: string) => {
    const text = raw.trim();
    if (!text || writing) return;
    Keyboard.dismiss();
    setWriting(true);
    setTimeout(() => {
      const set = useApp.getState().manifest(text);
      setWriting(false);
      setWish('');
      router.push(`/set/${set.id}` as any);
    }, WRITING_MS);
  };
  const status = challengeStatus(challenge, today);
  const createList = (text: string = listName) => {
    const id = useApp.getState().createPlaylist(text);
    if (!id) return;
    setListName('');
    setNaming(false);
    router.push(`/playlist/${id}` as any);
  };

  return (
    <Screen pad={false}>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 120 }}>
        <View style={{ paddingHorizontal: 22 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
            <Txt v="title" style={{ fontSize: 32, lineHeight: 38, flex: 1 }} numberOfLines={1}>Let’s manifest{name ? `, ${name}` : ''}</Txt>
            <Pressable testID="home-avatar" accessibilityRole="button" accessibilityLabel="Profile" onPress={() => router.push('/profile' as any)}
              style={[{ width: 46, height: 46, borderRadius: 23, backgroundColor: C.cardStrong, alignItems: 'center', justifyContent: 'center' }, LIFT]}>
              <Txt style={{ fontFamily: F.bold, fontSize: 17 }}>{(name || 'E').slice(0, 1).toUpperCase()}</Txt>
            </Pressable>
          </View>

          {daily ? (
            <View style={{ marginTop: 26 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
                <Txt style={{ fontFamily: F.bold, fontSize: 15, letterSpacing: 0.6 }}>Today’s Moment</Txt>
                <Txt testID="home-countdown" style={{ fontFamily: F.medium, fontSize: 12, color: C.muted }}>Refreshes in {formatCountdown(untilMidnight)}</Txt>
              </View>
              <Card testID="home-daily" label={`Play ${daily.title}`} onPress={() => openStory(daily.id, [daily.id, ...feed])} style={{ padding: 22, minHeight: 196, justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Heart id={daily.id} />
                  <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.fillSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="play" size={19} color={C.onFill} style={{ marginLeft: 3 }} />
                  </View>
                </View>
                <View style={{ marginTop: 26 }}>
                  <Txt style={{ fontFamily: F.serif, fontSize: 27, lineHeight: 33 }}>{daily.title}</Txt>
                  <Txt v="label" style={{ marginTop: 10 }}>Tap to listen</Txt>
                </View>
              </Card>
            </View>
          ) : null}

          <Card style={{ marginTop: 16, padding: 18 }}>
            <Txt style={{ fontFamily: F.bold, fontSize: 17, marginBottom: 12 }}>What do you want to manifest today?</Txt>
            <Field testID="home-wish" value={wish} onChangeText={setWish} placeholder={HINTS[hint]} canSubmit={wish.trim().length > 0} onSubmit={manifest} maxLength={140} />
          </Card>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 30, marginBottom: 12 }}>
            <Txt style={{ fontFamily: F.bold, fontSize: 15, letterSpacing: 0.6 }}>Playlists</Txt>
            <Pressable testID="home-playlist-add" accessibilityRole="button" accessibilityLabel="New playlist" hitSlop={12} onPress={() => setNaming(true)}>
              <Ionicons name="add-circle-outline" size={26} color={C.text} />
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {playlists.map((p) => (
              <Card key={p.id} testID={`home-playlist-${p.id}`} label={`${p.name}, ${p.storyIds.length} stories`} onPress={() => router.push(`/playlist/${p.id}` as any)} style={{ width: '47.8%', height: 138, padding: 16, justifyContent: 'space-between' }}>
                <Txt style={{ fontSize: 24, lineHeight: 30 }}>{playlistEmoji(p)}</Txt>
                <View>
                  <Txt style={{ fontFamily: F.serif, fontSize: 20 }} numberOfLines={1}>{p.name}</Txt>
                  <Txt v="small" style={{ marginTop: 6 }}>{p.storyIds.length} {p.storyIds.length === 1 ? 'story' : 'stories'}</Txt>
                </View>
              </Card>
            ))}
          </View>

          {!bannerDismissed || status.active ? (
            <Pressable testID="home-challenge" accessibilityRole="button" onPress={() => router.push('/challenge')}
              style={[{ marginTop: 22, backgroundColor: C.card, borderRadius: 22, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }, LIFT]}>
              <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: C.cardStrong, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="flame-outline" size={18} color={C.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt style={{ fontFamily: F.bold, fontSize: 14 }}>{status.active ? `21 days · day ${status.day} · ${streak} day streak` : 'The 21-day challenge is here'}</Txt>
                <Txt v="small">{status.active ? (status.doneToday ? 'Done for today. See you tomorrow.' : 'Listen to one memory to keep it going') : 'One memory a day until it feels like yours'}</Txt>
              </View>
              {!status.active ? (
                <Pressable testID="home-challenge-dismiss" accessibilityRole="button" accessibilityLabel="Dismiss" hitSlop={12} onPress={() => useApp.getState().dismissChallengeBanner()}>
                  <Ionicons name="close" size={18} color={C.muted} />
                </Pressable>
              ) : null}
            </Pressable>
          ) : null}

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 30, marginBottom: 12 }}>
            <Txt style={{ fontFamily: F.bold, fontSize: 15, letterSpacing: 0.6 }}>For you</Txt>
            <Pill testID="home-edit-desires" icon="pencil-outline" label="Edit desires" onPress={() => router.push('/desires')} />
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 22, gap: 12 }}>
          {feed.map((id) => stories[id] && <StoryCard key={id} story={stories[id]} onPress={() => openStory(id, feed)} />)}
        </ScrollView>

        {sets.length ? (
          <View style={{ paddingHorizontal: 22, marginTop: 28 }}>
            <Txt style={{ fontFamily: F.bold, fontSize: 15, letterSpacing: 0.6, marginBottom: 12 }}>Your wishes</Txt>
            {sets.slice(0, 5).map((set) => (
              <Pressable key={set.id} testID={`wish-${set.id}`} accessibilityRole="button" onPress={() => router.push(`/set/${set.id}` as any)}
                style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 16, marginBottom: 10 }}>
                <View style={{ flex: 1 }}>
                  <Txt style={{ fontFamily: F.serifItalic, fontSize: 17 }} numberOfLines={1}>“{set.prompt}”</Txt>
                  <Txt v="small">{set.storyIds.length} memories</Txt>
                </View>
                <Ionicons name="chevron-forward" size={18} color={C.muted} />
              </Pressable>
            ))}
          </View>
        ) : null}

        {recent.length ? (
          <View style={{ paddingHorizontal: 22, marginTop: 18 }}>
            <Txt style={{ fontFamily: F.bold, fontSize: 15, letterSpacing: 0.6, marginBottom: 12 }}>Recently played</Txt>
            {recent.slice(0, 3).map((id) => stories[id] && <StoryRow key={id} story={stories[id]} onPress={() => openStory(id, recent)} />)}
          </View>
        ) : null}
      </ScrollView>

      <Sheet visible={naming} onClose={() => setNaming(false)} title="New playlist" testID="home-create-sheet">
        <Field light testID="home-playlist-name" autoFocus placeholder="Morning walk, Before bed…" value={listName} onChangeText={setListName} maxLength={40} onSubmit={createList} canSubmit={!!listName.trim()} />
        <Button testID="home-playlist-save" kind="dark" label="Create" disabled={!listName.trim()} onPress={() => createList()} style={{ marginTop: 14 }} />
      </Sheet>

      <Modal visible={writing} transparent animationType="fade">
        <View testID="writing-overlay" style={{ flex: 1, backgroundColor: 'rgba(250,238,244,0.96)', alignItems: 'center', justifyContent: 'center', padding: 30 }}>
          <Orb size={96} />
          <Txt v="title" style={{ marginTop: 16, textAlign: 'center' }}>Writing your memories</Txt>
          <Txt style={{ color: C.muted, marginTop: 8 }}>This will take just a moment…</Txt>
        </View>
      </Modal>
    </Screen>
  );
}

function Pill({ icon, label, onPress, testID, a11y }: { icon: keyof typeof Ionicons.glyphMap; label?: string; onPress: () => void; testID: string; a11y?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={a11y ?? label} onPress={onPress}
      style={{ height: 40, minWidth: 40, paddingHorizontal: label ? 12 : 0, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
      <Ionicons name={icon} size={16} color={C.text} />
      {label ? <Txt style={{ fontFamily: F.medium, fontSize: 13 }}>{label}</Txt> : null}
    </Pressable>
  );
}
