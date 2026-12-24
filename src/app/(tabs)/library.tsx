import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { useApp } from '@/store/app';
import { openStory } from '@/ui/hooks';
import { Button, Field, IconButton, Screen, Sheet, Txt } from '@/ui/kit';
import { count, Cover, StoryRow } from '@/ui/story';
import { C, F } from '@/ui/theme';

export default function Library() {
  const playlists = useApp((s) => s.playlists);
  const recent = useApp((s) => s.recent);
  const stories = useApp((s) => s.stories);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const create = (text: string = name) => {
    const id = useApp.getState().createPlaylist(text);
    if (!id) return;
    setName('');
    setOpen(false);
    router.push(`/playlist/${id}` as any);
  };
  const heard = recent.filter((id) => stories[id]);
  return (
    <Screen docked pad={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 32 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, marginBottom: 10 }}>
          <Txt v="title">Library</Txt>
          <View style={{ marginRight: -10 }}><IconButton testID="playlist-create" name="add" size={28} label="New playlist" onPress={() => setOpen(true)} /></View>
        </View>
        {playlists.map((p) => (
          <Pressable key={p.id} testID={`playlist-${p.id}`} accessibilityRole="button" accessibilityLabel={`${p.name}, ${count(p.storyIds.length, 'memory', 'memories')}`} onPress={() => router.push(`/playlist/${p.id}` as any)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 10, opacity: pressed ? 0.7 : 1 })}>
            <Cover playlist={p} size={68} />
            <View style={{ flex: 1 }}>
              <Txt style={{ fontFamily: F.serif, fontSize: 20, lineHeight: 26 }} numberOfLines={1}>{p.name}</Txt>
              <Txt v="small" style={{ marginTop: 2 }}>{p.storyIds.length ? count(p.storyIds.length, 'memory', 'memories') : 'Waiting for its first memory'}</Txt>
            </View>
          </Pressable>
        ))}

        {heard.length ? (
          <View style={{ marginTop: 30 }}>
            <Txt v="heading" style={{ marginBottom: 4 }}>Recently played</Txt>
            {heard.map((id, i) => <StoryRow key={id} story={stories[id]} last={i === heard.length - 1} onPress={() => openStory(id, heard)} />)}
          </View>
        ) : (
          <Txt testID="library-empty" style={{ color: C.muted, marginTop: 30 }}>Everything you listen to will gather here.</Txt>
        )}
      </ScrollView>
      <Sheet visible={open} onClose={() => setOpen(false)} title="New playlist" testID="create-sheet">
        <Field light testID="playlist-name" autoFocus placeholder="Slow mornings" value={name} onChangeText={setName} onSubmitEditing={() => create()} maxLength={40} />
        <Button testID="playlist-save" kind="dark" label="Create" disabled={!name.trim()} onPress={() => create()} style={{ marginTop: 14 }} />
      </Sheet>
    </Screen>
  );
}
