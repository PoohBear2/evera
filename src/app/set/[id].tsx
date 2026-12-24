import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';

import { useApp } from '@/store/app';
import { openStory } from '@/ui/hooks';
import { Button, Header, Screen, Txt } from '@/ui/kit';
import { StoryCard } from '@/ui/story';
import { C, F } from '@/ui/theme';
import { warmStories } from '@/ui/usePlayer';

export default function SetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const set = useApp((s) => s.sets.find((x) => x.id === id));
  const stories = useApp((s) => s.stories);
  const first = set?.storyIds[0];
  // Two rows fill the page on a tall screen, and scroll on a short one.
  const card = Math.max(232, Math.min(420, (useWindowDimensions().height - 440) / 2));
  useEffect(() => { if (first) warmStories([useApp.getState().stories[first]]); }, [first]);
  if (!set) return <Screen><Header onBack={() => router.back()} /><Txt style={{ color: C.muted }}>These memories have moved on.</Txt></Screen>;
  return (
    <Screen>
      <Header onBack={() => router.back()} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <Txt testID="set-prompt" style={{ fontFamily: F.serifItalic, fontSize: 29, lineHeight: 37, letterSpacing: -0.3 }}>{set.prompt}</Txt>
        <View testID="set-grid" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 24 }}>
          {set.storyIds.map((sid) => stories[sid] && (
            <View key={sid} style={{ flexGrow: 1, flexBasis: '46%' }}>
              <StoryCard story={stories[sid]} width="100%" height={card} onPress={() => openStory(sid, set.storyIds)} />
            </View>
          ))}
        </View>
      </ScrollView>
      <Button testID="set-play-all" label="Listen" icon="play" onPress={() => openStory(set.storyIds[0], set.storyIds)} />
    </Screen>
  );
}
