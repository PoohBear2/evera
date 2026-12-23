import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { useApp } from '@/store/app';
import { openStory } from '@/ui/hooks';
import { Art, Button, Field, IconButton, Screen, Sheet, Txt } from '@/ui/kit';
import { playlistEmoji, StoryRow } from '@/ui/story';
import { C, F } from '@/ui/theme';

const TINT = ['love', 'wealth', 'peace', 'career', 'home', 'confidence', 'open'];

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
  return (
    <Screen pad={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 120 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <Txt v="title" style={{ fontSize: 30 }}>Library</Txt>
          <IconButton testID="playlist-create" name="add" label="New playlist" bg={C.card} onPress={() => setOpen(true)} />
        </View>
        <Txt v="label" style={{ marginBottom: 10 }}>Playlists</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {playlists.map((p, i) => (
            <Pressable key={p.id} testID={`playlist-${p.id}`} accessibilityRole="button" accessibilityLabel={`${p.name}, ${p.storyIds.length} memories`} onPress={() => router.push(`/playlist/${p.id}` as any)} style={{ width: '47.8%' }}>
              <Art category={TINT[i % TINT.length]} style={{ height: 130, padding: 14, justifyContent: 'space-between' }}>
                <Txt style={{ fontSize: 22, lineHeight: 28 }}>{playlistEmoji(p)}</Txt>
                <View>
                  <Txt style={{ fontFamily: F.serif, fontSize: 19 }} numberOfLines={1}>{p.name}</Txt>
                  <Txt v="small" style={{ color: C.text }}>{p.storyIds.length} {p.storyIds.length === 1 ? 'story' : 'stories'}</Txt>
                </View>
              </Art>
            </Pressable>
          ))}
        </View>

        <Txt v="label" style={{ marginTop: 28, marginBottom: 10 }}>Recently played</Txt>
        {recent.length ? (
          recent.map((id) => stories[id] && <StoryRow key={id} story={stories[id]} onPress={() => openStory(id, recent)} />)
        ) : (
          <View style={{ alignItems: 'center', padding: 26, backgroundColor: C.card, borderRadius: 20, borderWidth: 1, borderColor: C.line }}>
            <Ionicons name="headset-outline" size={26} color={C.muted} />
            <Txt style={{ color: C.muted, marginTop: 8, textAlign: 'center' }}>Memories you listen to will appear here.</Txt>
          </View>
        )}
      </ScrollView>
      <Sheet visible={open} onClose={() => setOpen(false)} title="New playlist" testID="create-sheet">
        <Field light testID="playlist-name" autoFocus placeholder="Morning walk, Before bed…" value={name} onChangeText={setName} maxLength={40} onSubmit={create} canSubmit={!!name.trim()} />
        <Button testID="playlist-save" kind="dark" label="Create" disabled={!name.trim()} onPress={() => create()} style={{ marginTop: 14 }} />
      </Sheet>
    </Screen>
  );
}
