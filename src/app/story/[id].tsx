import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { formatClock } from '@/logic/time';
import { SOUNDSCAPES } from '@/services/soundscape';
import { useApp } from '@/store/app';
import { Button, Field, IconButton, Orb, Screen, Sheet, Txt } from '@/ui/kit';
import { Heart, StoryRow } from '@/ui/story';
import { ART, C, F } from '@/ui/theme';
import { SPEEDS, usePlayer } from '@/ui/usePlayer';

const LINE_H = 30;

export default function Player() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const story = useApp((s) => s.stories[id ?? '']);
  const stories = useApp((s) => s.stories);
  const queue = useApp((s) => s.queue);
  const speed = useApp((s) => s.speed);
  const repeat = useApp((s) => s.repeat);
  const soundscape = useApp((s) => s.soundscape);
  const playlists = useApp((s) => s.playlists);
  const [sheet, setSheet] = useState<null | 'sound' | 'edit' | 'playlist'>(null);
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [rewriting, setRewriting] = useState(false);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const playNext = () => {
    const [next, ...rest] = useApp.getState().queue;
    if (!next) return;
    useApp.getState().setQueue(rest);
    router.replace(`/story/${next}` as any);
  };
  const p = usePlayer(story, playNext);

  useEffect(() => {
    scroll.current?.scrollTo({ y: Math.max(0, (p.index - 1) * LINE_H), animated: true });
  }, [p.index]);

  if (!story) return <Screen><IconButton name="chevron-down" label="Close" onPress={() => router.back()} /><Txt>This memory is no longer here.</Txt></Screen>;

  const openEdit = () => { setTitle(story.title); setInstructions(story.instructions ?? ''); setSheet('edit'); };
  const rewrite = () => {
    setRewriting(true);
    setTimeout(() => {
      useApp.getState().rewrite(story.id, { title, instructions });
      setRewriting(false);
      setSheet(null);
    }, 1400);
  };
  const cycleSpeed = () => useApp.getState().setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton testID="player-close" name="chevron-down" label="Close player" onPress={() => router.back()} />
        <Txt v="label">Evera</Txt>
        <View style={{ flexDirection: 'row' }}>
          <IconButton testID="player-sound" name={soundscape === 'none' ? 'musical-notes-outline' : 'musical-notes'} color={soundscape === 'none' ? C.text : C.accent} label="Soundscape" onPress={() => setSheet('sound')} />
          <Heart id={story.id} light />
        </View>
      </View>

      <Txt testID="player-title" style={{ fontFamily: F.serif, fontSize: 24, lineHeight: 31, textAlign: 'center', marginTop: 8 }}>{story.title}</Txt>
      <Txt v="label" style={{ textAlign: 'center', marginTop: 6 }}>A memory from {story.memoryDate} · {story.place}</Txt>

      <View style={{ alignItems: 'center', marginVertical: 4 }}>
        <Orb size={92} active={p.playing} colors={ART[story.category]} />
        {p.preparing && p.studio ? (
          <Txt v="label" testID="player-preparing" style={{ marginTop: 6 }}>{p.progress > 0 ? `Recording your memory · ${Math.round(p.progress * 100)}%` : 'Recording your memory…'}</Txt>
        ) : null}
        {p.unreachable ? (
          <Txt v="label" testID="player-unreachable" accessibilityRole="button" onPress={p.retry} style={{ marginTop: 6, color: C.rose, textAlign: 'center' }}>The voice studio is not answering · tap to try again</Txt>
        ) : null}
      </View>

      <ScrollView ref={scroll} style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 8 }}>
        {story.lines.map((line, i) => (
          <Pressable key={i} testID={`line-${i}`} accessibilityLabel={line} accessibilityState={{ selected: i === p.index }} onPress={() => p.seek(i)}>
            <Txt style={{ fontFamily: F.serif, fontSize: 18, lineHeight: 26, paddingVertical: 2, minHeight: LINE_H, color: i === p.index ? C.text : i < p.index ? C.muted : C.faint }}>{line}</Txt>
          </Pressable>
        ))}
        {queue.length ? (
          <View style={{ marginTop: 26 }}>
            <Txt v="label" style={{ marginBottom: 10 }}>Next up</Txt>
            {queue.slice(0, 4).map((qid) => stories[qid] && (
              <StoryRow key={qid} story={stories[qid]} onPress={() => { useApp.getState().setQueue(queue.slice(queue.indexOf(qid) + 1)); router.replace(`/story/${qid}` as any); }} />
            ))}
          </View>
        ) : null}
      </ScrollView>

      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 4 }}>
        <IconButton testID="player-playlist" name="add-circle-outline" label="Add to playlist" onPress={() => setSheet('playlist')} />
        <IconButton testID="player-edit" name="pencil-outline" size={20} label="Rewrite this memory" onPress={openEdit} />
      </View>
      <View style={{ height: 3, borderRadius: 2, backgroundColor: C.line, marginTop: 4 }}>
        <View style={{ height: 3, borderRadius: 2, backgroundColor: C.accent, width: `${p.total ? (p.elapsed / p.total) * 100 : 0}%` }} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
        <Txt v="label" testID="player-elapsed">{formatClock(p.elapsed / speed)}</Txt>
        <Txt v="label">{formatClock(p.total / speed)}</Txt>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.card, borderRadius: 34, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, height: 68, marginTop: 10 }}>
        <IconButton testID="player-repeat" name="repeat" label={repeat ? 'Repeat is on' : 'Repeat is off'} color={repeat ? C.accent : C.muted} onPress={() => useApp.getState().setRepeat(!repeat)} />
        <IconButton testID="player-back" name="play-back" label="Back two lines" onPress={() => p.skip(-2)} />
        <Pressable testID="player-toggle" accessibilityRole="button" accessibilityLabel={p.playing ? 'Pause' : 'Play'} onPress={p.toggle}
          style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={p.playing ? 'pause' : 'play'} size={24} color={C.fill} style={{ marginLeft: p.playing ? 0 : 3 }} />
        </Pressable>
        <IconButton testID="player-forward" name="play-forward" label="Forward two lines" onPress={() => p.skip(2)} />
        <Pressable testID="player-speed" accessibilityRole="button" accessibilityLabel={`Speed ${speed}x`} onPress={cycleSpeed} style={{ width: 42, height: 42, alignItems: 'center', justifyContent: 'center' }}>
          <Txt style={{ fontFamily: F.bold, fontSize: 14 }}>{speed}x</Txt>
        </Pressable>
      </View>

      <Sheet visible={sheet === 'sound'} onClose={() => setSheet(null)} title="Soundscape" testID="sound-sheet">
        {SOUNDSCAPES.map((sc) => (
          <Pressable key={sc.id} testID={`sound-${sc.id}`} accessibilityRole="button" accessibilityState={{ selected: soundscape === sc.id }} onPress={() => { useApp.getState().setSoundscape(sc.id); setSheet(null); }}
            style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.sheetLine }}>
            <View style={{ width: 34 }}><Ionicons name={sc.icon} size={20} color={C.ink} /></View>
            <Txt style={{ color: C.ink, flex: 1, fontFamily: F.medium }}>{sc.name}</Txt>
            {soundscape === sc.id ? <Ionicons name="checkmark" size={20} color={C.plum} /> : null}
          </Pressable>
        ))}
      </Sheet>

      <Sheet visible={sheet === 'edit'} onClose={() => setSheet(null)} title="Rewrite this memory" testID="edit-sheet">
        <Field light testID="edit-title" placeholder="Title" value={title} onChangeText={setTitle} maxLength={80} />
        <Field light testID="edit-instructions" placeholder="What should change? e.g. set it in Kyoto with my dog Biscuit" value={instructions} onChangeText={setInstructions} multiline maxLength={240} style={{ marginTop: 10 }} />
        <Button testID="edit-submit" kind="dark" label="Write New Story" busy={rewriting} disabled={!title.trim()} onPress={rewrite} style={{ marginTop: 14 }} />
      </Sheet>

      <Sheet visible={sheet === 'playlist'} onClose={() => setSheet(null)} title="Add to playlist" testID="playlist-sheet">
        {playlists.filter((pl) => pl.system !== 'favorites').map((pl) => {
          const has = pl.storyIds.includes(story.id);
          return (
            <Pressable key={pl.id} testID={`add-to-${pl.id}`} accessibilityRole="button" onPress={() => {
              if (has) useApp.getState().removeFromPlaylist(pl.id, story.id);
              else useApp.getState().addToPlaylist(pl.id, story.id);
            }} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.sheetLine }}>
              <Txt style={{ color: C.ink, flex: 1, fontFamily: F.medium }}>{pl.emoji}  {pl.name}</Txt>
              <Ionicons name={has ? 'checkmark-circle' : 'add-circle-outline'} size={22} color={has ? C.plum : C.inkMuted} />
            </Pressable>
          );
        })}
        <Pressable testID="playlist-new" accessibilityRole="button" onPress={() => { setSheet(null); Alert.prompt?.('New playlist', 'Give it a name', (name) => { const pid = useApp.getState().createPlaylist(name ?? ''); if (pid) useApp.getState().addToPlaylist(pid, story.id); }); }} style={{ alignItems: 'center', padding: 14 }}><Txt style={{ color: C.plum, fontFamily: F.bold }}>New playlist</Txt></Pressable>
      </Sheet>
    </Screen>
  );
}
