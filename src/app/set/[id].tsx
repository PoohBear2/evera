import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, View } from 'react-native';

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
  useEffect(() => { if (first) warmStories([useApp.getState().stories[first]]); }, [first]);
  if (!set) return <Screen><Header onBack={() => router.back()} /><Txt>These memories are no longer here.</Txt></Screen>;
  return (
    <Screen>
      <Header title="Your memories" onBack={() => router.back()} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
        <Txt style={{ fontFamily: F.serifItalic, fontSize: 26, lineHeight: 33 }}>“{set.prompt}”</Txt>
        <Txt style={{ color: C.muted, marginTop: 6, marginBottom: 18 }}>Four ways this already happened. Saved to On Demand.</Txt>
        <View testID="set-grid" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {set.storyIds.map((sid) => stories[sid] && (
            <View key={sid} style={{ width: '47.8%' }}>
              <StoryCard story={stories[sid]} width="100%" height={230} onPress={() => openStory(sid, set.storyIds)} />
            </View>
          ))}
        </View>
        <Button testID="set-play-all" label="Play all four" icon="play" onPress={() => openStory(set.storyIds[0], set.storyIds)} style={{ marginTop: 22 }} />
      </ScrollView>
    </Screen>
  );
}
