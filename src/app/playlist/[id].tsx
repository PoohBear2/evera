import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { useApp } from '@/store/app';
import { openStory } from '@/ui/hooks';
import { Button, Field, Header, IconButton, Screen, Sheet, Txt } from '@/ui/kit';
import { StoryRow } from '@/ui/story';
import { C, F } from '@/ui/theme';

export default function PlaylistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const playlist = useApp((s) => s.playlists.find((p) => p.id === id));
  const stories = useApp((s) => s.stories);
  const [menu, setMenu] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState('');
  if (!playlist) return <Screen><Header onBack={() => router.back()} /><Txt>This playlist is gone.</Txt></Screen>;
  const list = playlist.storyIds.filter((sid) => stories[sid]);
  const confirmDelete = () => {
    setMenu(false);
    Alert.alert('Delete playlist?', `"${playlist.name}" will be removed. Your memories stay in your library.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { useApp.getState().deletePlaylist(playlist.id); router.back(); } },
    ]);
  };
  return (
    <Screen>
      <Header title="Playlist" onBack={() => router.back()}
        right={!playlist.system ? <IconButton testID="playlist-menu" name="ellipsis-horizontal" label="Playlist options" onPress={() => setMenu(true)} /> : undefined} />
      <Txt v="title" testID="playlist-title" style={{ fontSize: 30 }}>{playlist.emoji} {playlist.name}</Txt>
      <Txt style={{ color: C.muted, marginTop: 4, marginBottom: 16 }}>{list.length} {list.length === 1 ? 'memory' : 'memories'}</Txt>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
        {list.length ? (
          list.map((sid) => (
            <StoryRow key={sid} story={stories[sid]} onPress={() => openStory(sid, list)}
              onRemove={playlist.system === 'favorites' ? undefined : () => useApp.getState().removeFromPlaylist(playlist.id, sid)} />
          ))
        ) : (
          <View style={{ padding: 26, backgroundColor: C.card, borderRadius: 20, borderWidth: 1, borderColor: C.line }}>
            <Txt style={{ color: C.muted, textAlign: 'center' }}>
              {playlist.system === 'favorites' ? 'Tap the heart on any memory to keep it here.' : playlist.system === 'ondemand' ? 'Memories you ask for on the home screen are saved here.' : 'Open any memory and tap + to add it here.'}
            </Txt>
          </View>
        )}
      </ScrollView>
      {list.length ? <Button testID="playlist-play" label="Play all" icon="play" onPress={() => openStory(list[0], list)} /> : null}

      <Sheet visible={menu} onClose={() => setMenu(false)} title={playlist.name} testID="menu-sheet">
        <Pressable testID="playlist-rename" accessibilityRole="button" onPress={() => { setMenu(false); setName(playlist.name); setRenaming(true); }} style={{ paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: C.sheetLine }}>
          <Txt style={{ color: C.ink, fontFamily: F.medium }}>Rename</Txt>
        </Pressable>
        <Pressable testID="playlist-delete" accessibilityRole="button" onPress={confirmDelete} style={{ paddingVertical: 16 }}>
          <Txt style={{ color: '#B3261E', fontFamily: F.medium }}>Delete playlist</Txt>
        </Pressable>
      </Sheet>
      <Sheet visible={renaming} onClose={() => setRenaming(false)} title="Rename playlist" testID="rename-sheet">
        <Field light testID="rename-input" autoFocus value={name} onChangeText={setName} maxLength={40} />
        <Button testID="rename-save" kind="dark" label="Save" disabled={!name.trim()} onPress={() => { useApp.getState().renamePlaylist(playlist.id, name); setRenaming(false); }} style={{ marginTop: 14 }} />
      </Sheet>
    </Screen>
  );
}
