import { Ionicons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

import { CATEGORY_LABEL, Story } from '@/logic/stories';
import { useApp } from '@/store/app';

import { Art, Txt } from './kit';
import { C, F } from './theme';

/** Stella-style tile marks: a red heart for favourites, sparkles for on demand. */
export function playlistEmoji(p: { emoji: string; system?: string }) {
  return p.system === 'favorites' ? '❤️' : p.system === 'ondemand' ? '✨' : p.emoji;
}

export function Heart({ id, light }: { id: string; light?: boolean }) {
  const on = useApp((s) => !!s.playlists.find((p) => p.system === 'favorites')?.storyIds.includes(id));
  const toggle = useApp((s) => s.toggleFavorite);
  return (
    <Pressable testID={`heart-${id}`} accessibilityRole="button" accessibilityLabel={on ? 'Remove from favorites' : 'Add to favorites'} accessibilityState={{ selected: on }} hitSlop={10} onPress={() => toggle(id)}
      style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: light ? 'transparent' : 'rgba(255,255,255,0.7)', alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={on ? 'heart' : 'heart-outline'} size={20} color={on ? C.rose : C.muted} />
    </Pressable>
  );
}

export function StoryCard({ story, onPress, width = 230, height = 300 }: { story: Story; onPress: () => void; width?: number | '100%'; height?: number }) {
  const compact = width === '100%';
  return (
    <Pressable testID={`story-${story.id}`} accessibilityRole="button" accessibilityLabel={`Play ${story.title}`} onPress={onPress} style={{ width }}>
      <Art category={story.category} style={{ height, padding: 14, justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ paddingHorizontal: 10, height: 26, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.7)', justifyContent: 'center' }}>
            <Txt v="label" style={{ color: C.text, fontSize: 9 }}>{CATEGORY_LABEL[story.category]}</Txt>
          </View>
          <Heart id={story.id} />
        </View>
        <View style={{ alignSelf: 'stretch' }}>
          <Txt style={{ fontFamily: F.serifItalic, fontSize: 19, lineHeight: 24 }} numberOfLines={4}>{story.title}</Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
            <View style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
              <Txt v="label" numberOfLines={1} style={{ color: C.text }}>{compact ? story.memoryDate : `${story.minutes} min · ${story.memoryDate}`}</Txt>
            </View>
            <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.fillSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="play" size={15} color={C.onFill} style={{ marginLeft: 2 }} />
            </View>
          </View>
        </View>
      </Art>
    </Pressable>
  );
}

export function StoryRow({ story, onPress, onRemove }: { story: Story; onPress: () => void; onRemove?: () => void }) {
  return (
    <Pressable testID={`row-${story.id}`} accessibilityRole="button" accessibilityLabel={`Play ${story.title}`} onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 10, marginBottom: 10 }}>
      <Art category={story.category} style={{ width: 54, height: 54, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="play" size={16} color={C.fillSoft} />
      </Art>
      <View style={{ flex: 1 }}>
        <Txt style={{ fontFamily: F.serif, fontSize: 16, lineHeight: 21 }} numberOfLines={2}>{story.title}</Txt>
        <Txt v="small" style={{ marginTop: 2 }}>{story.minutes} min · {CATEGORY_LABEL[story.category]}</Txt>
      </View>
      {onRemove ? (
        <Pressable testID={`remove-${story.id}`} accessibilityRole="button" accessibilityLabel={`Remove ${story.title}`} hitSlop={10} onPress={onRemove} style={{ padding: 8 }}>
          <Ionicons name="remove-circle-outline" size={20} color={C.muted} />
        </Pressable>
      ) : null}
      <Heart id={story.id} light />
    </Pressable>
  );
}
