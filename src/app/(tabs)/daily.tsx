import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useMemo, useRef, useState } from 'react';
import { Animated, Image, PanResponder, Pressable, ScrollView, Share, Switch, useWindowDimensions, View } from 'react-native';

import { dailyDeck } from '@/logic/affirmations';
import { promptFor } from '@/logic/gratitude';
import { categorize, PRIORITY_CATEGORY } from '@/logic/stories';
import { currentStreak } from '@/logic/streak';
import { friendlyDay } from '@/logic/time';
import { keepPhoto, photoUri } from '@/services/photos';
import { useApp } from '@/store/app';
import { needsCare, needsCareIn } from '@/ui/care';
import { useClock } from '@/ui/hooks';
import { Button, Field, IconButton, Screen, Segmented, Sheet, touch, Txt } from '@/ui/kit';
import { Painted } from '@/ui/scene';
import { C, F } from '@/ui/theme';

type Tab = 'affirmations' | 'gratitude' | 'wall';

/** The colour behind an affirmation, from what it is about. */
const mood = (tag: string) => PRIORITY_CATEGORY[tag] ?? 'open';

export default function Daily() {
  const [tab, setTab] = useState<Tab>('affirmations');
  return (
    <Screen docked pad={false}>
      <View style={{ paddingHorizontal: 22 }}>
        <Txt v="title" style={{ marginTop: 14, marginBottom: 14 }}>Daily</Txt>
        <Segmented value={tab} onChange={setTab} options={[{ id: 'affirmations', label: 'Affirmations' }, { id: 'gratitude', label: 'Gratitude' }, { id: 'wall', label: 'Vision' }]} />
      </View>
      {tab === 'affirmations' ? <Affirmations /> : tab === 'gratitude' ? <GratitudeTab /> : <Wall />}
    </Screen>
  );
}

function Affirmations() {
  const { today } = useClock();
  const answers = useApp((s) => s.answers);
  const saved = useApp((s) => s.savedAffirmations);
  const index = useApp((s) => (s.deck?.day === today ? s.deck.index : 0));
  const deck = useMemo(() => dailyDeck(answers, today), [answers, today]);
  const [showSaved, setShowSaved] = useState(false);
  const pan = useRef(new Animated.ValueXY()).current;
  const tall = Math.max(560, useWindowDimensions().height * 0.6);
  const card = deck[index];
  const latest = useRef({ card, index, today });
  latest.current = { card, index, today };

  const decide = (save: boolean) => {
    const cur = latest.current;
    if (!cur.card) return;
    Animated.timing(pan, { toValue: { x: save ? 420 : -420, y: 0 }, duration: 200, useNativeDriver: true }).start(() => {
      if (save) useApp.getState().saveAffirmation(cur.card);
      useApp.getState().setDeckIndex(cur.today, cur.index + 1);
      pan.setValue({ x: 0, y: 0 });
    });
  };
  const decideRef = useRef(decide);
  decideRef.current = decide;
  const responder = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderMove: Animated.event([null, { dx: pan.x }], { useNativeDriver: false }),
    onPanResponderRelease: (_e, g) => {
      if (g.dx > 90) decideRef.current(true);
      else if (g.dx < -90) decideRef.current(false);
      else Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: true }).start();
    },
  })).current;

  if (showSaved) {
    return (
      <ScrollView contentContainerStyle={{ padding: 22, paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <Pressable testID="saved-back" accessibilityRole="button" accessibilityLabel="Today" onPress={() => setShowSaved(false)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, marginLeft: -4 }}>
          <Ionicons name="chevron-back" size={18} color={C.accent} /><Txt style={{ fontFamily: F.medium, color: C.accent }}>Today</Txt>
        </Pressable>
        {saved.length ? saved.map((a, i) => (
          <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 16, borderBottomWidth: i === saved.length - 1 ? 0 : 1, borderBottomColor: C.line }}>
            <Txt style={{ flex: 1, fontFamily: F.serif, fontSize: 19, lineHeight: 26 }}>{a.text}</Txt>
            <IconButton name="share-outline" size={20} color={C.faint} label="Share" onPress={() => Share.share({ message: a.text })} />
            <IconButton testID={`unsave-${a.id}`} name="heart" size={20} color={C.rose} label="Remove from saved" onPress={() => useApp.getState().removeAffirmation(a.id)} />
          </View>
        )) : <Txt style={{ color: C.muted, marginTop: 12 }}>The ones you love will live here.</Txt>}
      </ScrollView>
    );
  }

  return (
    <View style={{ flex: 1, paddingHorizontal: 22, paddingBottom: 18 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44, marginTop: 6 }}>
        <Txt v="small" testID="deck-count">{card ? `${index + 1} of ${deck.length}` : ''}</Txt>
        <Pressable testID="saved-open" accessibilityRole="button" accessibilityLabel={`Saved affirmations, ${saved.length}`} hitSlop={8} onPress={() => setShowSaved(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}>
          <Ionicons name="heart" size={15} color={C.rose} /><Txt style={{ fontFamily: F.medium, fontSize: 15 }} testID="saved-count">{saved.length}</Txt>
        </Pressable>
      </View>
      {card ? (
        <>
          <View style={{ flex: 1, maxHeight: tall, marginVertical: 8 }}>
            {deck[index + 1] ? <Painted category={mood(deck[index + 1].tag)} seed={deck[index + 1].id} radius={26} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, transform: [{ scale: 0.95 }, { translateY: 14 }], opacity: 0.55 }} /> : null}
            <Animated.View {...responder.panHandlers} testID="affirmation-card" style={{ flex: 1, transform: [{ translateX: pan.x }, { rotate: pan.x.interpolate({ inputRange: [-300, 300], outputRange: ['-8deg', '8deg'] }) }] }}>
              <Painted category={mood(card.tag)} seed={card.id} radius={26} style={{ flex: 1, padding: 24, justifyContent: 'flex-end' }}>
                <Txt testID="affirmation-text" style={{ fontFamily: F.serif, fontSize: 30, lineHeight: 38, letterSpacing: -0.4, color: C.onArt }}>{card.text}</Txt>
              </Painted>
              <View style={{ position: 'absolute', top: 6, right: 6 }}>
                <IconButton testID="affirmation-share" name="share-outline" color={C.onArt} label="Share" onPress={() => Share.share({ message: card.text })} />
              </View>
            </Animated.View>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 28, marginTop: 16 }}>
            <Round testID="affirmation-pass" icon="close" label="Not today" onPress={() => decide(false)} />
            <Round testID="affirmation-save" icon="heart" label="Keep this affirmation" color={C.rose} onPress={() => decide(true)} />
          </View>
        </>
      ) : (
        <View testID="deck-done" style={{ flex: 1 }}>
          <Painted photo="peace-2" radius={26} style={{ flex: 1, maxHeight: tall, marginVertical: 8, padding: 24, justifyContent: 'flex-end' }}>
            <Txt style={{ fontFamily: F.serif, fontSize: 30, lineHeight: 38, letterSpacing: -0.4, color: C.onArt }}>Carry one with you today.</Txt>
          </Painted>
          <View style={{ height: 60, marginTop: 16, justifyContent: 'center' }}>
            <Button testID="deck-again" kind="ghost" label="See them again" onPress={() => useApp.getState().setDeckIndex(today, 0)} />
          </View>
        </View>
      )}
    </View>
  );
}

function Round({ icon, label, color = C.muted, onPress, testID }: { icon: keyof typeof Ionicons.glyphMap; label: string; color?: string; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={() => { touch(); onPress(); }}
      style={({ pressed }) => ({ width: 60, height: 60, borderRadius: 30, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      <Ionicons name={icon} size={25} color={color} />
    </Pressable>
  );
}

function GratitudeTab() {
  const { today } = useClock();
  const entries = useApp((s) => s.gratitude);
  const streak = useApp((s) => currentStreak(s.gratitudeStreak, today));
  const [text, setText] = useState('');
  const [removing, setRemoving] = useState<string | null>(null);
  const add = (raw: string) => {
    if (needsCare(raw)) return;
    if (useApp.getState().addGratitude(raw, today)) setText('');
  };
  return (
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 22, paddingBottom: 32 }}>
      <Txt v="title" style={{ marginTop: 8 }}>{promptFor(today)}</Txt>
      <Field testID="gratitude-input" voice value={text} onChangeText={setText} placeholder="Today, I’m grateful for" multiline maxLength={300} canSubmit={!!text.trim()} onSubmit={add} style={{ marginTop: 16 }} />
      {streak > 0 ? <Txt v="small" testID="gratitude-streak" style={{ marginTop: 14 }}>{streak === 1 ? 'A beautiful start.' : `${streak} days of noticing the good.`}</Txt> : null}
      <View style={{ marginTop: 12 }}>
        {entries.map((e, i) => (
          <View key={e.id} testID={`gratitude-${e.id}`} style={{ paddingVertical: 18, borderBottomWidth: i === entries.length - 1 ? 0 : 1, borderBottomColor: C.line }}>
            {e.day !== entries[i - 1]?.day ? <Txt v="small" style={{ marginBottom: 6 }}>{friendlyDay(e.day, today)}</Txt> : null}
            <View style={{ flexDirection: 'row', gap: 14 }}>
              <Txt style={{ flex: 1, fontFamily: F.serif, fontSize: 20, lineHeight: 27 }}>{e.text}</Txt>
              <Pressable testID={`gratitude-delete-${e.id}`} accessibilityRole="button" accessibilityLabel="Delete entry" hitSlop={14} onPress={() => setRemoving(e.id)} style={{ height: 27, justifyContent: 'center' }}>
                <Ionicons name="ellipsis-horizontal" size={18} color={C.faint} />
              </Pressable>
            </View>
            <Txt style={{ marginTop: 6, color: C.accent, fontSize: 15, lineHeight: 21 }}>{e.reply}</Txt>
          </View>
        ))}
      </View>
      <Sheet visible={!!removing} onClose={() => setRemoving(null)} title="Delete this entry?" testID="gratitude-sheet">
        <Button testID="gratitude-delete-yes" kind="dark" label="Delete" onPress={() => { if (removing) useApp.getState().deleteGratitude(removing); setRemoving(null); }} style={{ backgroundColor: C.rose }} />
        <Button testID="gratitude-delete-no" kind="ghost" label="Keep it" onPress={() => setRemoving(null)} style={{ marginTop: 6 }} />
      </Sheet>
    </ScrollView>
  );
}

function Wall() {
  const wall = useApp((s) => s.wall);
  const [filter, setFilter] = useState<'all' | 'coming' | 'true'>('all');
  const [title, setTitle] = useState('');
  const [photo, setPhoto] = useState<string | undefined>();
  const [editing, setEditing] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [editTitle, setEditTitle] = useState('');

  const pick = async (apply: (uri: string) => void) => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      if (!res.canceled && res.assets[0]) apply(await keepPhoto(res.assets[0].uri));
    } catch { /* they closed the picker or said no; nothing changes */ }
  };
  const add = (raw: string) => {
    if (needsCare(raw)) return;
    if (useApp.getState().addWall({ title: raw, photoUri: photo })) { setTitle(''); setPhoto(undefined); }
  };
  const shown = wall.filter((w) => (filter === 'all' ? true : filter === 'true' ? w.cameTrue : !w.cameTrue));
  const current = editing ? wall.find((w) => w.id === editing) ?? null : null;
  const close = () => { setEditing(null); setAsking(false); };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 22, paddingBottom: 32 }}>
      <Txt v="title" style={{ marginTop: 8 }}>What are you looking forward to?</Txt>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 16, alignItems: 'center' }}>
        <Pressable testID="wall-photo" accessibilityRole="button" accessibilityLabel={photo ? 'Change the photo' : 'Add a photo'} onPress={() => pick(setPhoto)}
          style={{ width: 56, height: 56, borderRadius: 20, backgroundColor: C.tint, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {photo ? <Image source={{ uri: photoUri(photo) }} style={{ width: 56, height: 56 }} /> : <Ionicons name="image-outline" size={22} color={C.fill} />}
        </Pressable>
        <Field testID="wall-input" voice value={title} onChangeText={setTitle} placeholder="The keys to my own place" maxLength={80} canSubmit={!!title.trim()} onSubmit={add} style={{ flex: 1 }} />
      </View>
      {wall.length ? (
        <View style={{ marginTop: 20 }}>
          <Segmented value={filter} onChange={setFilter} options={[{ id: 'all', label: 'All' }, { id: 'coming', label: 'On its way' }, { id: 'true', label: 'Came true' }]} />
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 18, marginTop: 18 }}>
        {shown.map((w) => (
          <Pressable key={w.id} testID={`wall-${w.id}`} accessibilityRole="button" accessibilityLabel={`${w.title}, ${w.cameTrue ? 'came true' : 'on its way'}`} onPress={() => { setEditing(w.id); setEditTitle(w.title); }}
            style={({ pressed }) => ({ width: '48.2%', opacity: pressed ? 0.8 : 1 })}>
            {w.photoUri ? <Image source={{ uri: photoUri(w.photoUri) }} style={{ width: '100%', aspectRatio: 0.86, borderRadius: 18, backgroundColor: C.tint }} />
              : <Painted category={categorize(w.title)} seed={w.id} shade={false} radius={18} style={{ width: '100%', aspectRatio: 0.86 }} />}
            <Txt style={{ fontFamily: F.serif, fontSize: 17, lineHeight: 22, marginTop: 8 }} numberOfLines={2}>{w.title}</Txt>
            <Txt v="small" style={{ color: w.cameTrue ? C.accent : C.muted, fontFamily: w.cameTrue ? F.bold : F.sans }}>{w.cameTrue ? 'Came true' : 'On its way'}</Txt>
          </Pressable>
        ))}
      </View>
      {!shown.length ? <Txt testID="wall-empty" style={{ color: C.muted, marginTop: 4 }}>{wall.length ? 'Nothing here just yet.' : 'Picture it. Then watch it arrive.'}</Txt> : null}

      <Sheet visible={!!current} onClose={close} title={asking ? 'Delete this one?' : 'Your vision'} testID="wall-sheet">
        {current && asking ? (
          <View>
            <Button testID="wall-delete-yes" kind="dark" label="Delete" onPress={() => { useApp.getState().deleteWall(current.id); close(); }} style={{ backgroundColor: C.rose }} />
            <Button testID="wall-delete-no" kind="ghost" label="Keep it" onPress={() => setAsking(false)} style={{ marginTop: 6 }} />
          </View>
        ) : current ? (
          <View>
            <Pressable testID="wall-edit-photo" accessibilityRole="button" accessibilityLabel={current.photoUri ? 'Change the photo' : 'Add a photo'} onPress={() => pick((uri) => useApp.getState().updateWall(current.id, { photoUri: uri }))}>
              {current.photoUri ? <Image source={{ uri: photoUri(current.photoUri) }} style={{ width: '100%', height: 180, borderRadius: 18 }} /> : (
                <View style={{ height: 96, borderRadius: 18, backgroundColor: C.tint, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 }}>
                  <Ionicons name="image-outline" size={20} color={C.fill} /><Txt style={{ color: C.fill, fontFamily: F.medium }}>Add a photo</Txt>
                </View>
              )}
            </Pressable>
            <Field light testID="wall-edit-title" value={editTitle} onChangeText={setEditTitle} placeholder="Name it" maxLength={80} style={{ marginTop: 12 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 }}>
              <Txt style={{ color: C.ink, fontFamily: F.medium }}>It came true</Txt>
              <Switch testID="wall-came-true" accessibilityLabel="It came true" value={current.cameTrue} onValueChange={(v) => { touch(); useApp.getState().updateWall(current.id, { cameTrue: v }); }} trackColor={{ true: C.plum, false: C.paperDeep }} thumbColor="#FFFFFF" />
            </View>
            <Button testID="wall-save" kind="dark" label="Save" disabled={!editTitle.trim()} onPress={() => { if (needsCareIn(close, editTitle)) return; useApp.getState().updateWall(current.id, { title: editTitle }); close(); }} style={{ marginTop: 18 }} />
            <Button testID="wall-delete" kind="ghost" label="Delete" onPress={() => setAsking(true)} style={{ marginTop: 6 }} />
          </View>
        ) : null}
      </Sheet>
    </ScrollView>
  );
}
