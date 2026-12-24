import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Story } from '@/logic/stories';
import { Playlist, useApp } from '@/store/app';

import { touch, Txt } from './kit';
import { Painted, photoFor } from './scene';
import { C, F } from './theme';

export const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function Heart({ id, light }: { id: string; light?: boolean }) {
  const on = useApp((s) => !!s.playlists.find((p) => p.system === 'favorites')?.storyIds.includes(id));
  const toggle = useApp((s) => s.toggleFavorite);
  return (
    <Pressable testID={`heart-${id}`} accessibilityRole="button" accessibilityLabel={on ? 'Remove from favorites' : 'Add to favorites'} accessibilityState={{ selected: on }} hitSlop={6} onPress={() => { touch(); toggle(id); }}
      style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Ionicons name={on ? 'heart' : 'heart-outline'} size={22} color={light ? C.onArt : on ? C.rose : C.faint} />
    </Pressable>
  );
}

/** A memory as a picture. The heart sits beside the play area, not inside it, so both can be reached by VoiceOver. */
export function StoryCard({ story, onPress, width = 196, height = 258 }: { story: Story; onPress: () => void; width?: number | '100%'; height?: number }) {
  return (
    <View style={{ width, height }}>
      <Pressable testID={`story-${story.id}`} accessibilityRole="button" accessibilityLabel={`Play ${story.title}`} onPress={onPress} style={({ pressed }) => [StyleSheet.absoluteFill, { opacity: pressed ? 0.88 : 1 }]}>
        <Painted category={story.category} seed={story.id} style={{ flex: 1, padding: 16, justifyContent: 'flex-end' }}>
          <Txt style={{ fontFamily: F.serif, fontSize: 19, lineHeight: 24, color: C.onArt }} numberOfLines={3}>{story.title}</Txt>
          <Txt v="small" style={{ marginTop: 6, color: C.onArtMuted }}>{story.minutes} min</Txt>
        </Painted>
      </Pressable>
      <View style={{ position: 'absolute', top: 4, right: 4 }}><Heart id={story.id} light /></View>
    </View>
  );
}

export function StoryRow({ story, onPress, onRemove, onArt, last }: { story: Story; onPress: () => void; onRemove?: () => void; onArt?: boolean; last?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', borderBottomWidth: last ? 0 : 1, borderBottomColor: onArt ? 'rgba(255,249,242,0.14)' : C.line }}>
      <Pressable testID={`row-${story.id}`} accessibilityRole="button" accessibilityLabel={`Play ${story.title}`} onPress={onPress}
        style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, opacity: pressed ? 0.7 : 1 })}>
        <Painted category={story.category} seed={story.id} shade={false} radius={12} style={{ width: 54, height: 54 }} />
        <View style={{ flex: 1 }}>
          <Txt style={{ fontFamily: F.serif, fontSize: 17, lineHeight: 22, color: onArt ? C.onArt : C.text }} numberOfLines={2}>{story.title}</Txt>
          <Txt v="small" style={{ marginTop: 2, color: onArt ? C.onArtMuted : C.muted }}>{story.minutes} min</Txt>
        </View>
      </Pressable>
      {onRemove ? (
        <Pressable testID={`remove-${story.id}`} accessibilityRole="button" accessibilityLabel={`Remove ${story.title}`} hitSlop={6} onPress={onRemove} style={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="remove-circle-outline" size={21} color={C.faint} />
        </Pressable>
      ) : null}
      {onArt ? null : <Heart id={story.id} />}
    </View>
  );
}

/** The memory on a playlist's cover: its first, unless a playlist above already shows that photograph. */
export function coverOf(id: string, playlists: Playlist[], stories: Record<string, Story>): Story | undefined {
  const shown = new Set<string>();
  for (const p of playlists) {
    const inside = p.storyIds.map((sid) => stories[sid]).filter(Boolean);
    const pick = inside.find((st) => !shown.has(photoFor(st.category, st.id))) ?? inside[0];
    if (p.id === id) return pick;
    if (pick) shown.add(photoFor(pick.category, pick.id));
  }
  return undefined;
}

/** Until a playlist holds a memory, a quiet mark stands in for its cover. */
export function Cover({ playlist, size = 64 }: { playlist: Playlist; size?: number }) {
  const first = useApp((s) => coverOf(playlist.id, s.playlists, s.stories));
  const mark = playlist.system === 'favorites' ? 'heart' : playlist.system === 'ondemand' ? 'moon' : 'musical-notes';
  if (first) return <Painted category={first.category} seed={first.id} shade={false} radius={size / 5} style={{ width: size, height: size }} />;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, borderRadius: size / 5, backgroundColor: C.tint, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={mark} size={size * 0.34} color={C.accent} />
    </View>
  );
}
