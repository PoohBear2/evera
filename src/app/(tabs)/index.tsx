import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { CHALLENGE_DAYS, challengeStatus } from '@/logic/challenge';
import { greeting } from '@/logic/time';
import { useApp } from '@/store/app';
import { needsCare } from '@/ui/care';
import { openStory, useClock } from '@/ui/hooks';
import { Field, Orb, Screen, Txt } from '@/ui/kit';
import { Painted } from '@/ui/scene';
import { Heart, StoryCard } from '@/ui/story';
import { C, F } from '@/ui/theme';
import { warmStories } from '@/ui/usePlayer';

export const WRITING_MS = 2600;
/** On an iPad the words keep a readable width while the row of memories runs to the edge of the glass. */
const COLUMN = { width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 22 } as const;

export default function Home() {
  const { today, hour } = useClock();
  const side = 22 + Math.max(0, (useWindowDimensions().width - 680) / 2);
  const name = useApp((s) => s.answers.name);
  const daily = useApp((s) => (s.daily ? s.stories[s.daily.storyId] : null));
  const feed = useApp((s) => s.feed);
  const stories = useApp((s) => s.stories);
  const sets = useApp((s) => s.sets);
  const challenge = useApp((s) => s.challenge);
  const bannerDismissed = useApp((s) => s.challengeBannerDismissed);
  const [wish, setWish] = useState('');
  const [writing, setWriting] = useState(false);

  useEffect(() => { useApp.getState().ensureDaily(today); }, [today]);
  const voiceId = useApp((s) => s.voiceId);
  const firstFeed = feed[0];
  // Have today's memory (then the first suggestion) recorded before it is tapped.
  useEffect(() => { warmStories([daily ?? undefined, firstFeed ? useApp.getState().stories[firstFeed] : undefined]); }, [daily?.id, firstFeed, voiceId]); // eslint-disable-line react-hooks/exhaustive-deps

  const manifest = (raw: string) => {
    const text = raw.trim();
    if (!text || writing) return;
    Keyboard.dismiss();
    if (needsCare(text)) return;
    setWriting(true);
    setTimeout(() => {
      const set = useApp.getState().manifest(text);
      setWriting(false);
      setWish('');
      router.push(`/set/${set.id}` as any);
    }, WRITING_MS);
  };
  const status = challengeStatus(challenge, today);

  return (
    <Screen docked pad={false} style={{ maxWidth: '100%' }}>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 32 }}>
        <View style={COLUMN}>
          <Txt v="title" testID="home-greeting" style={{ marginTop: 14 }}>{greeting(hour)}{name ? `, ${name}` : ''}</Txt>
          <Field testID="home-wish" voice value={wish} onChangeText={setWish} placeholder="What are you dreaming of?" canSubmit={wish.trim().length > 0} onSubmit={manifest} maxLength={140} style={{ marginTop: 18 }} />

          {daily ? (
            <View style={{ marginTop: 26, height: 372 }}>
              <Pressable testID="home-daily" accessibilityRole="button" accessibilityLabel={`Play today’s memory, ${daily.title}`} onPress={() => openStory(daily.id, [daily.id, ...feed])} style={({ pressed }) => [StyleSheet.absoluteFill, { opacity: pressed ? 0.92 : 1 }]}>
                <Painted category={daily.category} seed={daily.id} radius={26} style={{ flex: 1, padding: 22, justifyContent: 'flex-end' }}>
                  <Txt v="small" style={{ color: C.onArtMuted }}>Today</Txt>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 16, marginTop: 4 }}>
                    <Txt style={{ flex: 1, fontFamily: F.serif, fontSize: 28, lineHeight: 34, letterSpacing: -0.3, color: C.onArt }} numberOfLines={3}>{daily.title}</Txt>
                    <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: C.onArt, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="play" size={22} color={C.fill} style={{ marginLeft: 3 }} />
                    </View>
                  </View>
                </Painted>
              </Pressable>
              <View style={{ position: 'absolute', top: 8, right: 8 }}><Heart id={daily.id} light /></View>
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 34, marginBottom: 8 }}>
            <Txt v="heading">For you</Txt>
            <Pressable testID="home-edit-desires" accessibilityRole="button" accessibilityLabel="Edit what you want" hitSlop={8} onPress={() => router.push('/desires')} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Txt style={{ fontFamily: F.medium, fontSize: 15, color: C.accent }}>Edit</Txt>
            </Pressable>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: side, gap: 12 }}>
          {feed.map((id) => stories[id] && <StoryCard key={id} story={stories[id]} onPress={() => openStory(id, feed)} />)}
        </ScrollView>

        <View style={COLUMN}>
          {!bannerDismissed || status.active ? (
            <View style={{ marginTop: 30, flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line }}>
              <Pressable testID="home-challenge" accessibilityRole="button" onPress={() => router.push('/challenge')} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16 }}>
                <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: C.tint, alignItems: 'center', justifyContent: 'center' }}>
                  <Txt style={{ fontFamily: F.serifMedium, fontSize: 19, lineHeight: 25, color: C.fill }}>{status.active ? status.completed : CHALLENGE_DAYS}</Txt>
                </View>
                <View style={{ flex: 1 }}>
                  <Txt style={{ fontFamily: F.bold }}>{status.active ? `Day ${status.day} of ${CHALLENGE_DAYS}` : '21 days of you'}</Txt>
                  <Txt v="small">{status.finished ? 'You did it. All of it.' : status.active ? (status.doneToday ? 'See you tomorrow.' : 'Today’s memory is waiting.') : 'One memory a day.'}</Txt>
                </View>
              </Pressable>
              {!status.active ? (
                <Pressable testID="home-challenge-dismiss" accessibilityRole="button" accessibilityLabel="Dismiss" hitSlop={8} onPress={() => useApp.getState().dismissChallengeBanner()} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="close" size={20} color={C.faint} />
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {sets.length ? (
            <View style={{ marginTop: 32 }}>
              <Txt v="heading" style={{ marginBottom: 4 }}>Your wishes</Txt>
              {sets.slice(0, 5).map((set, i, all) => (
                <Pressable key={set.id} testID={`wish-${set.id}`} accessibilityRole="button" accessibilityLabel={`Your wish, ${set.prompt}`} onPress={() => router.push(`/set/${set.id}` as any)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16, borderBottomWidth: i === all.length - 1 ? 0 : 1, borderBottomColor: C.line }}>
                  <Txt style={{ flex: 1, fontFamily: F.serifItalic, fontSize: 18, lineHeight: 24 }} numberOfLines={1}>{set.prompt}</Txt>
                  <Ionicons name="chevron-forward" size={17} color={C.faint} />
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>

      <Modal visible={writing} transparent animationType="fade" statusBarTranslucent>
        <View testID="writing-overlay" style={{ flex: 1, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center', padding: 36 }}>
          <Orb size={108} />
          <Txt v="title" style={{ marginTop: 26, textAlign: 'center' }}>I hear you</Txt>
          <Txt style={{ color: C.muted, marginTop: 8, textAlign: 'center' }}>Writing it down for you now.</Txt>
        </View>
      </Modal>
    </Screen>
  );
}
