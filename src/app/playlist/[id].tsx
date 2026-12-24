import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { useApp } from '@/store/app';
import { openStory } from '@/ui/hooks';
import { Button, Field, Header, IconButton, Screen, Sheet, Txt } from '@/ui/kit';
import { count, Cover, StoryRow } from '@/ui/story';
import { C, F } from '@/ui/theme';

const EMPTY: Record<string, string> = { favorites: 'Tap the heart on a memory you love.', ondemand: 'Every wish you make will be kept here.' };

export default function PlaylistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const playlist = useApp((s) => s.playlists.find((p) => p.id === id));
  const stories = useApp((s) => s.stories);
  // One sheet that changes what it shows. Phones do not reliably open a second one while the first is still closing.
  const [sheet, setSheet] = useState<null | 'menu' | 'rename' | 'delete'>(null);
  const [name, setName] = useState('');
  if (!playlist) return <Screen><Header onBack={() => router.back()} /><Txt style={{ color: C.muted }}>This playlist has moved on.</Txt></Screen>;
  const list = playlist.storyIds.filter((sid) => stories[sid]);
  const close = () => setSheet(null);
  const rename = () => {
    useApp.getState().renamePlaylist(playlist.id, name);
    close();
  };
  const remove = () => {
    close();
    useApp.getState().deletePlaylist(playlist.id);
    router.back();
  };
  return (
    <Screen>
      <Header onBack={() => router.back()}
        right={!playlist.system ? <IconButton testID="playlist-menu" name="ellipsis-horizontal" label="Playlist options" onPress={() => setSheet('menu')} /> : undefined} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18, marginBottom: 14 }}>
        <Cover playlist={playlist} size={92} />
        <View style={{ flex: 1 }}>
          <Txt v="title" testID="playlist-title" numberOfLines={2} style={{ fontSize: 28, lineHeight: 34 }}>{playlist.name}</Txt>
          {list.length ? <Txt v="small" style={{ marginTop: 4 }}>{count(list.length, 'memory', 'memories')}</Txt> : null}
        </View>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
        {list.length ? (
          list.map((sid, i) => (
            <StoryRow key={sid} story={stories[sid]} last={i === list.length - 1} onPress={() => openStory(sid, list)}
              onRemove={playlist.system === 'favorites' ? undefined : () => useApp.getState().removeFromPlaylist(playlist.id, sid)} />
          ))
        ) : (
          <Txt testID="playlist-empty" style={{ color: C.muted, marginTop: 18 }}>{EMPTY[playlist.system ?? ''] ?? 'Add a memory while you listen.'}</Txt>
        )}
      </ScrollView>
      {list.length ? <Button testID="playlist-play" label="Listen" icon="play" onPress={() => openStory(list[0], list)} /> : null}

      <Sheet visible={!!sheet} onClose={close} title={sheet === 'rename' ? 'Rename' : sheet === 'delete' ? 'Delete this playlist?' : playlist.name} testID="menu-sheet">
        {sheet === 'rename' ? (
          <View>
            <Field light testID="rename-input" autoFocus value={name} onChangeText={setName} onSubmitEditing={rename} maxLength={40} placeholder="Name" />
            <Button testID="rename-save" kind="dark" label="Save" disabled={!name.trim()} onPress={rename} style={{ marginTop: 14 }} />
          </View>
        ) : sheet === 'delete' ? (
          <View>
            <Txt style={{ color: C.inkMuted }}>Your memories stay safe.</Txt>
            <Button testID="playlist-delete-yes" kind="dark" label="Delete" onPress={remove} style={{ marginTop: 20, backgroundColor: C.rose }} />
            <Button testID="playlist-delete-no" kind="ghost" label="Keep it" onPress={close} style={{ marginTop: 6 }} />
          </View>
        ) : (
          <View>
            <Pressable testID="playlist-rename" accessibilityRole="button" onPress={() => { setName(playlist.name); setSheet('rename'); }} style={{ paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: C.sheetLine }}>
              <Txt style={{ color: C.ink, fontFamily: F.medium }}>Rename</Txt>
            </Pressable>
            <Pressable testID="playlist-delete" accessibilityRole="button" onPress={() => setSheet('delete')} style={{ paddingVertical: 16 }}>
              <Txt style={{ color: C.rose, fontFamily: F.medium }}>Delete</Txt>
            </Pressable>
          </View>
        )}
      </Sheet>
    </Screen>
  );
}
