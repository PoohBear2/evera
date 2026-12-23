import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useMemo, useRef, useState } from 'react';
import { Alert, Animated, Image, PanResponder, Pressable, ScrollView, Share, Switch, View } from 'react-native';

import { dailyDeck } from '@/logic/affirmations';
import { promptFor } from '@/logic/gratitude';
import { currentStreak } from '@/logic/streak';
import { formatCountdown } from '@/logic/time';
import { useApp, WallItem } from '@/store/app';
import { useClock } from '@/ui/hooks';
import { Button, Card, Field, IconButton, Screen, Segmented, Sheet, Txt } from '@/ui/kit';
import { C, F } from '@/ui/theme';

type Tab = 'affirmations' | 'gratitude' | 'wall';

export default function Daily() {
  const [tab, setTab] = useState<Tab>('affirmations');
  return (
    <Screen pad={false}>
      <View style={{ paddingHorizontal: 22 }}>
        <Txt v="title" style={{ fontSize: 30, marginBottom: 12 }}>Daily</Txt>
        <Segmented value={tab} onChange={setTab} options={[{ id: 'affirmations', label: 'Affirmations' }, { id: 'gratitude', label: 'Gratitude' }, { id: 'wall', label: 'Came true' }]} />
      </View>
      {tab === 'affirmations' ? <Affirmations /> : tab === 'gratitude' ? <GratitudeTab /> : <Wall />}
    </Screen>
  );
}

function Affirmations() {
  const { today, untilMidnight } = useClock();
  const answers = useApp((s) => s.answers);
  const saved = useApp((s) => s.savedAffirmations);
  const index = useApp((s) => (s.deck?.day === today ? s.deck.index : 0));
  const deck = useMemo(() => dailyDeck(answers, today), [answers, today]);
  const [showSaved, setShowSaved] = useState(false);
  const pan = useRef(new Animated.ValueXY()).current;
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
      <ScrollView contentContainerStyle={{ padding: 22, paddingBottom: 120 }}>
        <Pressable testID="saved-back" accessibilityRole="button" onPress={() => setShowSaved(false)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 14 }}>
          <Ionicons name="arrow-back" size={18} color={C.text} /><Txt style={{ fontFamily: F.medium }}>Today&apos;s deck</Txt>
        </Pressable>
        {saved.length ? saved.map((a) => (
          <Card key={a.id} style={{ marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Txt style={{ flex: 1, fontFamily: F.serifItalic, fontSize: 17, lineHeight: 24 }}>{a.text}</Txt>
            <IconButton name="share-outline" size={18} label="Share" onPress={() => Share.share({ message: a.text })} />
            <IconButton testID={`unsave-${a.id}`} name="heart" size={18} color={C.rose} label="Remove from saved" onPress={() => useApp.getState().removeAffirmation(a.id)} />
          </Card>
        )) : <Txt style={{ color: C.muted }}>Swipe right on an affirmation to keep it here.</Txt>}
      </ScrollView>
    );
  }

  return (
    <View style={{ flex: 1, paddingHorizontal: 22, paddingBottom: 110 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
        <Txt v="label">Come back once daily</Txt>
        <Pressable testID="saved-open" accessibilityRole="button" onPress={() => setShowSaved(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="heart" size={16} color={C.rose} /><Txt style={{ fontFamily: F.medium }} testID="saved-count">Saved {saved.length}</Txt>
        </Pressable>
      </View>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        {card ? (
          <View>
            {deck[index + 1] ? <View style={{ position: 'absolute', left: 12, right: 12, top: 10, bottom: -10, backgroundColor: 'rgba(255,255,255,0.5)', borderRadius: 28 }} /> : null}
            <Animated.View {...responder.panHandlers} testID="affirmation-card"
              style={{ backgroundColor: C.sheet, borderRadius: 28, padding: 26, minHeight: 330, justifyContent: 'space-between', transform: [{ translateX: pan.x }, { rotate: pan.x.interpolate({ inputRange: [-300, 300], outputRange: ['-10deg', '10deg'] }) }] }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Txt v="label" style={{ color: C.inkMuted }}>{index + 1} of {deck.length}</Txt>
                <Pressable testID="affirmation-share" accessibilityRole="button" accessibilityLabel="Share" hitSlop={10} onPress={() => Share.share({ message: card.text })}>
                  <Ionicons name="share-outline" size={20} color={C.inkMuted} />
                </Pressable>
              </View>
              <Txt testID="affirmation-text" style={{ fontFamily: F.serifItalic, fontSize: 27, lineHeight: 36, color: C.ink, textAlign: 'center' }}>{card.text}</Txt>
              <Txt v="label" style={{ color: C.inkMuted, textAlign: 'center' }}>{card.tag}</Txt>
            </Animated.View>
          </View>
        ) : (
          <View testID="deck-done" style={{ alignItems: 'center' }}>
            <Ionicons name="moon-outline" size={34} color={C.accent} />
            <Txt v="title" style={{ textAlign: 'center', marginTop: 12 }}>That is today&apos;s deck.</Txt>
            <Txt style={{ color: C.muted, textAlign: 'center', marginTop: 8 }}>A new one arrives in {formatCountdown(untilMidnight)}</Txt>
          </View>
        )}
      </View>
      {card ? (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 22, alignItems: 'center' }}>
          <IconButton testID="affirmation-pass" name="close" label="Pass" bg={C.card} onPress={() => decide(false)} />
          <Txt v="small">Swipe right to keep</Txt>
          <IconButton testID="affirmation-save" name="heart" color={C.rose} label="Keep this affirmation" bg={C.card} onPress={() => decide(true)} />
        </View>
      ) : null}
    </View>
  );
}

function GratitudeTab() {
  const { today } = useClock();
  const entries = useApp((s) => s.gratitude);
  const streak = useApp((s) => currentStreak(s.gratitudeStreak, today));
  const best = useApp((s) => s.gratitudeStreak.best);
  const [text, setText] = useState('');
  const doneToday = entries.some((e) => e.day === today);
  const add = (raw: string) => {
    if (useApp.getState().addGratitude(raw, today)) setText('');
  };
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 22, paddingBottom: 120 }}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Txt testID="gratitude-streak" style={{ fontFamily: F.bold, fontSize: 22, color: C.onFill }}>{streak}</Txt>
        </View>
        <View style={{ flex: 1 }}>
          <Txt style={{ fontFamily: F.bold }}>{streak}-day gratitude streak</Txt>
          <Txt v="small">{doneToday ? 'Done for today. Beautiful.' : 'Write one thing to keep it going'}{best > 1 ? ` · best ${best}` : ''}</Txt>
        </View>
      </Card>
      <Txt v="title" style={{ marginTop: 22 }}>{promptFor(today)}</Txt>
      <Field testID="gratitude-input" value={text} onChangeText={setText} placeholder="Today I am grateful for…" multiline maxLength={300} canSubmit={!!text.trim()} onSubmit={add} style={{ marginTop: 14 }} />
      {entries.map((e) => (
        <Card key={e.id} testID={`gratitude-${e.id}`} style={{ marginTop: 14 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Txt v="label">{e.day}</Txt>
            <Pressable testID={`gratitude-delete-${e.id}`} accessibilityRole="button" accessibilityLabel="Delete entry" hitSlop={10}
              onPress={() => Alert.alert('Delete this entry?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => useApp.getState().deleteGratitude(e.id) }])}>
              <Ionicons name="trash-outline" size={16} color={C.muted} />
            </Pressable>
          </View>
          <Txt style={{ marginTop: 6, fontSize: 17 }}>{e.text}</Txt>
          <Txt style={{ marginTop: 10, fontFamily: F.serifItalic, color: C.accent, lineHeight: 22 }}>{e.reply}</Txt>
        </Card>
      ))}
    </ScrollView>
  );
}

function Wall() {
  const wall = useApp((s) => s.wall);
  const [filter, setFilter] = useState<'all' | 'coming' | 'true'>('all');
  const [title, setTitle] = useState('');
  const [photo, setPhoto] = useState<string | undefined>();
  const [editing, setEditing] = useState<WallItem | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const pick = async (apply: (uri: string) => void) => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!res.canceled && res.assets[0]) apply(res.assets[0].uri);
  };
  const add = (raw: string) => {
    if (useApp.getState().addWall({ title: raw, photoUri: photo })) { setTitle(''); setPhoto(undefined); }
  };
  const shown = wall.filter((w) => (filter === 'all' ? true : filter === 'true' ? w.cameTrue : !w.cameTrue));
  const current = editing ? wall.find((w) => w.id === editing.id) ?? null : null;

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 22, paddingBottom: 120 }}>
      <Card>
        <Txt style={{ fontFamily: F.serif, fontSize: 20 }}>What are you calling in, or what just arrived?</Txt>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12, alignItems: 'center' }}>
          <Field testID="wall-input" value={title} onChangeText={setTitle} placeholder="The keys to my own place" maxLength={80} canSubmit={!!title.trim()} onSubmit={add} style={{ flex: 1 }} />
          <Pressable testID="wall-photo" accessibilityRole="button" accessibilityLabel="Add a photo" onPress={() => pick(setPhoto)}
            style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: C.cardStrong, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            {photo ? <Image source={{ uri: photo }} style={{ width: 54, height: 54 }} /> : <Ionicons name="camera-outline" size={22} color={C.text} />}
          </Pressable>
        </View>
      </Card>
      <View style={{ marginTop: 16 }}>
        <Segmented value={filter} onChange={setFilter} options={[{ id: 'all', label: 'All' }, { id: 'coming', label: 'On its way' }, { id: 'true', label: 'Came true' }]} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 16 }}>
        {shown.map((w) => (
          <Pressable key={w.id} testID={`wall-${w.id}`} accessibilityRole="button" accessibilityLabel={`${w.title}${w.cameTrue ? ', came true' : ''}`} onPress={() => { setEditing(w); setEditTitle(w.title); }}
            style={{ width: '47.8%', backgroundColor: C.sheet, borderRadius: 10, padding: 8, paddingBottom: 12 }}>
            {w.photoUri ? <Image source={{ uri: w.photoUri }} style={{ width: '100%', height: 120, borderRadius: 6 }} /> : (
              <View style={{ height: 120, borderRadius: 6, backgroundColor: w.cameTrue ? C.accent : 'rgba(78,42,87,0.14)', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={w.cameTrue ? 'checkmark-circle' : 'sparkles-outline'} size={30} color={C.plum} />
              </View>
            )}
            <Txt style={{ color: C.ink, fontFamily: F.serifItalic, fontSize: 16, marginTop: 8 }} numberOfLines={2}>{w.title}</Txt>
            <Txt v="label" style={{ color: C.inkMuted, marginTop: 4, fontSize: 9 }}>{w.cameTrue ? 'Came true' : 'On its way'}</Txt>
          </Pressable>
        ))}
      </View>
      {!shown.length ? <Txt testID="wall-empty" style={{ color: C.muted, textAlign: 'center', marginTop: 20 }}>{wall.length ? 'Nothing here yet.' : 'Your wall is waiting for its first moment.'}</Txt> : null}

      <Sheet visible={!!current} onClose={() => setEditing(null)} title="Edit moment" testID="wall-sheet">
        {current ? (
          <View>
            <Pressable testID="wall-edit-photo" accessibilityRole="button" accessibilityLabel="Change photo" onPress={() => pick((uri) => useApp.getState().updateWall(current.id, { photoUri: uri }))}>
              {current.photoUri ? <Image source={{ uri: current.photoUri }} style={{ width: '100%', height: 170, borderRadius: 14 }} /> : (
                <View style={{ height: 90, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: C.inkMuted, alignItems: 'center', justifyContent: 'center' }}>
                  <Txt style={{ color: C.inkMuted }}>Add a photo</Txt>
                </View>
              )}
            </Pressable>
            <Field light testID="wall-edit-title" value={editTitle} onChangeText={setEditTitle} maxLength={80} style={{ marginTop: 12 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 }}>
              <Txt style={{ color: C.ink, fontFamily: F.medium }}>It came true</Txt>
              <Switch testID="wall-came-true" value={current.cameTrue} onValueChange={(v) => useApp.getState().updateWall(current.id, { cameTrue: v })} trackColor={{ true: C.plum }} />
            </View>
            <Button testID="wall-save" kind="dark" label="Save" disabled={!editTitle.trim()} onPress={() => { useApp.getState().updateWall(current.id, { title: editTitle }); setEditing(null); }} style={{ marginTop: 16 }} />
            <Pressable testID="wall-delete" accessibilityRole="button" style={{ alignItems: 'center', padding: 14 }}
              onPress={() => Alert.alert('Delete this moment?', 'This cannot be undone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { useApp.getState().deleteWall(current.id); setEditing(null); } }])}>
              <Txt style={{ color: '#B3261E', fontFamily: F.medium }}>Delete</Txt>
            </Pressable>
          </View>
        ) : null}
      </Sheet>
    </ScrollView>
  );
}
