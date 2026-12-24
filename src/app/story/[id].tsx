import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as StoreReview from 'expo-store-review';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatClock } from '@/logic/time';
import { SOUNDSCAPES } from '@/services/soundscape';
import { useApp } from '@/store/app';
import { needsCareIn } from '@/ui/care';
import { Button, Field, Header, IconButton, Screen, Sheet, touch, Txt } from '@/ui/kit';
import { deepTone, Scene } from '@/ui/scene';
import { Heart, StoryRow } from '@/ui/story';
import { C, F } from '@/ui/theme';
import { SPEEDS, usePlayer } from '@/ui/usePlayer';

export default function Player() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const story = useApp((s) => s.stories[id ?? '']);
  const stories = useApp((s) => s.stories);
  const queue = useApp((s) => s.queue);
  const speed = useApp((s) => s.speed);
  const repeat = useApp((s) => s.repeat);
  const soundscape = useApp((s) => s.soundscape);
  const playlists = useApp((s) => s.playlists);
  const [sheet, setSheet] = useState<null | 'sound' | 'edit' | 'playlist' | 'new'>(null);
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [listName, setListName] = useState('');
  const [rewriting, setRewriting] = useState(false);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  // Where each line really is on screen: they wrap differently on every phone and text size.
  const tops = useRef<number[]>([]);

  const ended = () => {
    if (useApp.getState().markFinished()) StoreReview.isAvailableAsync().then((ok) => { if (ok) StoreReview.requestReview(); }).catch(() => {});
    const [next, ...rest] = useApp.getState().queue;
    if (!next) return;
    useApp.getState().setQueue(rest);
    router.replace(`/story/${next}` as any);
  };
  const p = usePlayer(story, ended);

  useEffect(() => {
    scroll.current?.scrollTo({ y: Math.max(0, (tops.current[p.index] ?? 0) - 96), animated: true });
  }, [p.index]);

  if (!story) return <Screen><Header onBack={() => router.back()} /><Txt style={{ color: C.muted }}>This memory has moved on.</Txt></Screen>;

  const openEdit = () => { setTitle(story.title); setInstructions(story.instructions ?? ''); setSheet('edit'); };
  const rewrite = () => {
    if (needsCareIn(() => setSheet(null), instructions, title)) return;
    setRewriting(true);
    setTimeout(() => {
      useApp.getState().rewrite(story.id, { title, instructions });
      setRewriting(false);
      setSheet(null);
    }, 1400);
  };
  const newList = () => {
    const pid = useApp.getState().createPlaylist(listName);
    if (pid) useApp.getState().addToPlaylist(pid, story.id);
    setListName('');
    setSheet('playlist');
  };
  const cycleSpeed = () => useApp.getState().setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]);
  const deep = deepTone(story.category, story.id);
  const titleGap = Math.max(36, height * 0.28 - insets.top - 50);
  // Where the words begin, as a share of the photograph: it has faded away completely by then.
  const wordsTop = insets.top + 50 + titleGap + 72 + 42;
  const faded = Math.min(0.71, (wordsTop + height * 0.05) / (height * 0.61));

  return (
    <View style={{ flex: 1, backgroundColor: deep }}>
      <StatusBar style="light" />
      <View style={{ position: 'absolute', top: -height * 0.05, left: 0, right: 0, height: height * 0.61 }}>
        <Scene category={story.category} seed={story.id} />
        <LinearGradient pointerEvents="none" colors={[`${deep}73`, `${deep}40`, deep]} locations={[0, faded / 2, faded]} style={StyleSheet.absoluteFill} />
      </View>

      <View style={{ flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center', paddingTop: insets.top + 6, paddingBottom: insets.bottom + 10, paddingHorizontal: 24 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -10 }}>
          <IconButton testID="player-close" name="chevron-down" size={26} color={C.onArt} label="Close player" onPress={() => router.back()} />
          <Heart id={story.id} light />
        </View>

        {/* Always room for two lines, so the words begin where the photograph has already faded away. */}
        <View style={{ minHeight: 72, justifyContent: 'flex-end', marginTop: titleGap }}>
          <Txt testID="player-title" style={{ fontFamily: F.serif, fontSize: 29, lineHeight: 36, letterSpacing: -0.4, color: C.onArt }}>{story.title}</Txt>
        </View>
        {/* On the same line as the date, so the words below never jump when the voice is ready. */}
        <View style={{ flexDirection: 'row', marginTop: 6 }}>
          <Txt v="small" style={{ color: C.onArtMuted }}>{story.memoryDate}</Txt>
          {p.preparing && p.studio ? <Txt v="small" testID="player-preparing" style={{ color: C.onArtMuted }}>{` · Getting ready${p.progress > 0 ? ` ${Math.round(p.progress * 100)}%` : ''}`}</Txt> : null}
        </View>
        {p.unreachable ? (
          <Pressable testID="player-unreachable" accessibilityRole="button" accessibilityLabel="The voice paused. Try again" onPress={p.retry} style={{ marginTop: 14, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: 'rgba(255,249,242,0.16)' }}>
            <Ionicons name="refresh" size={17} color={C.onArt} />
            <Txt style={{ fontFamily: F.medium, fontSize: 15, color: C.onArt }}>The voice paused. Try again</Txt>
          </Pressable>
        ) : null}

        <LinearGradient pointerEvents="none" colors={[`${deep}F2`, `${deep}00`]} style={{ height: 26, marginTop: 16, marginBottom: -26, zIndex: 1 }} />
        <ScrollView ref={scroll} style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
          {story.lines.map((line, i) => (
            <Pressable key={i} testID={`line-${i}`} accessibilityLabel={line} accessibilityState={{ selected: i === p.index }} onLayout={(e) => { tops.current[i] = e.nativeEvent.layout.y; }} onPress={() => p.seek(i)}>
              <Txt style={{ fontFamily: F.serif, fontSize: 23, lineHeight: 31, paddingVertical: 7, color: i === p.index ? C.onArt : C.onArtFaint }}>{line}</Txt>
            </Pressable>
          ))}
          {queue.some((qid) => stories[qid]) ? (
            <View style={{ marginTop: 30 }}>
              <Txt v="small" style={{ color: C.onArtMuted }}>Up next</Txt>
              {queue.filter((qid) => stories[qid]).slice(0, 4).map((qid, i, all) => (
                <StoryRow key={qid} onArt last={i === all.length - 1} story={stories[qid]} onPress={() => { useApp.getState().setQueue(queue.slice(queue.indexOf(qid) + 1)); router.replace(`/story/${qid}` as any); }} />
              ))}
            </View>
          ) : null}
        </ScrollView>

        <LinearGradient pointerEvents="none" colors={[`${deep}00`, deep]} style={{ height: 30, marginTop: -30 }} />
        <View style={{ height: 3, borderRadius: 2, backgroundColor: 'rgba(255,249,242,0.2)', marginTop: 6 }}>
          <View style={{ height: 3, borderRadius: 2, backgroundColor: C.onArt, width: `${p.total ? (p.elapsed / p.total) * 100 : 0}%` }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
          <Txt v="small" testID="player-elapsed" style={{ fontSize: 12, color: C.onArtMuted, fontVariant: ['tabular-nums'] }}>{formatClock(p.elapsed / speed)}</Txt>
          <Txt v="small" style={{ fontSize: 12, color: C.onArtMuted, fontVariant: ['tabular-nums'] }}>{formatClock(p.total / speed)}</Txt>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 34, marginTop: 4 }}>
          <IconButton testID="player-back" name="play-back" size={26} color={C.onArt} label="Back two lines" onPress={() => p.skip(-2)} />
          <Pressable testID="player-toggle" accessibilityRole="button" accessibilityLabel={p.playing ? 'Pause' : 'Play'} onPress={() => { touch(); p.toggle(); }}
            style={({ pressed }) => ({ width: 70, height: 70, borderRadius: 35, backgroundColor: C.onArt, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}>
            <Ionicons name={p.playing ? 'pause' : 'play'} size={30} color={deep} style={{ marginLeft: p.playing ? 0 : 4 }} />
          </Pressable>
          <IconButton testID="player-forward" name="play-forward" size={26} color={C.onArt} label="Forward two lines" onPress={() => p.skip(2)} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
          <Pressable testID="player-speed" accessibilityRole="button" accessibilityLabel={`Speed ${speed}x`} onPress={cycleSpeed} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Txt style={{ fontFamily: F.bold, fontSize: 15, color: speed === 1 ? C.onArtMuted : C.onArt }}>{speed}×</Txt>
          </Pressable>
          <IconButton testID="player-repeat" name="repeat" label={repeat ? 'Repeat is on' : 'Repeat is off'} color={repeat ? C.onArt : C.onArtFaint} onPress={() => useApp.getState().setRepeat(!repeat)} />
          <IconButton testID="player-sound" name={soundscape === 'none' ? 'musical-notes-outline' : 'musical-notes'} color={soundscape === 'none' ? C.onArtMuted : C.onArt} label="Background sound" onPress={() => setSheet('sound')} />
          <IconButton testID="player-playlist" name="add-circle-outline" size={24} color={C.onArtMuted} label="Add to playlist" onPress={() => setSheet('playlist')} />
          <IconButton testID="player-edit" name="create-outline" size={23} color={C.onArtMuted} label="Rewrite this memory" onPress={openEdit} />
        </View>
      </View>

      <Sheet visible={!!sheet} onClose={() => setSheet(null)} testID={`${sheet ?? 'player'}-sheet`}
        title={sheet === 'sound' ? 'Sound' : sheet === 'edit' ? 'Rewrite it' : sheet === 'new' ? 'New playlist' : 'Add to playlist'}>
        {sheet === 'sound' ? SOUNDSCAPES.map((sc, i) => (
          <Pressable key={sc.id} testID={`sound-${sc.id}`} accessibilityRole="button" accessibilityLabel={sc.name} accessibilityState={{ selected: soundscape === sc.id }} onPress={() => { useApp.getState().setSoundscape(sc.id); setSheet(null); }}
            style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: i === SOUNDSCAPES.length - 1 ? 0 : 1, borderBottomColor: C.sheetLine }}>
            <View style={{ width: 36 }}><Ionicons name={sc.icon} size={20} color={C.ink} /></View>
            <Txt style={{ color: C.ink, flex: 1, fontFamily: F.medium }}>{sc.name}</Txt>
            {soundscape === sc.id ? <Ionicons name="checkmark" size={20} color={C.plum} /> : null}
          </Pressable>
        )) : null}
        {sheet === 'edit' ? (
          <View>
            <Field light testID="edit-title" placeholder="Title" value={title} onChangeText={setTitle} maxLength={80} />
            <Field light testID="edit-instructions" placeholder="What would you change?" value={instructions} onChangeText={setInstructions} multiline maxLength={240} style={{ marginTop: 10 }} />
            <Button testID="edit-submit" kind="dark" label="Rewrite" busy={rewriting} disabled={!title.trim()} onPress={rewrite} style={{ marginTop: 14 }} />
          </View>
        ) : null}
        {sheet === 'new' ? (
          <View>
            <Field light testID="playlist-new-name" autoFocus placeholder="Slow mornings" value={listName} onChangeText={setListName} onSubmitEditing={newList} maxLength={40} />
            <Button testID="playlist-new-save" kind="dark" label="Create" disabled={!listName.trim()} onPress={newList} style={{ marginTop: 14 }} />
          </View>
        ) : null}
        {sheet === 'playlist' ? (
          <View>
            {playlists.filter((pl) => pl.system !== 'favorites').map((pl) => {
              const has = pl.storyIds.includes(story.id);
              return (
                <Pressable key={pl.id} testID={`add-to-${pl.id}`} accessibilityRole="button" accessibilityLabel={pl.name} accessibilityState={{ selected: has }} onPress={() => {
                  if (has) useApp.getState().removeFromPlaylist(pl.id, story.id);
                  else useApp.getState().addToPlaylist(pl.id, story.id);
                }} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: C.sheetLine }}>
                  <Txt style={{ color: C.ink, flex: 1, fontFamily: F.medium }}>{pl.name}</Txt>
                  <Ionicons name={has ? 'checkmark-circle' : 'add-circle-outline'} size={23} color={has ? C.plum : C.faint} />
                </Pressable>
              );
            })}
            <Pressable testID="playlist-new" accessibilityRole="button" accessibilityLabel="New playlist" onPress={() => setSheet('new')} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 16 }}>
              <Ionicons name="add" size={20} color={C.accent} />
              <Txt style={{ color: C.accent, fontFamily: F.medium }}>New playlist</Txt>
            </Pressable>
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}
