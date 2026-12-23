import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import { HOME_TYPES, PRIORITIES } from '@/logic/quiz';
import { useApp } from '@/store/app';
import { Button, Chip, Field, Header, Screen, Txt } from '@/ui/kit';

export default function Desires() {
  const a = useApp((s) => s.answers);
  const [desire, setDesire] = useState(a.desire ?? '');
  const [place, setPlace] = useState(a.dreamPlace ?? '');
  const [home, setHome] = useState(a.home);
  const [priorities, setPriorities] = useState<string[]>(a.priorities);
  const toggle = (p: string) => setPriorities((list) => (list.includes(p) ? list.filter((x) => x !== p) : [...list, p]));
  const save = () => {
    useApp.getState().updateProfile({ desire: desire.trim() || a.desire, dreamPlace: place.trim() || a.dreamPlace, home, priorities });
    useApp.getState().refreshFeed();
    router.back();
  };
  return (
    <Screen>
      <Header title="Your desires" onBack={() => router.back()} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 20 }}>
          <Txt v="heading">The one thing you most want</Txt>
          <Field testID="desire-input" value={desire} onChangeText={setDesire} placeholder="Love, confidence, peace…" multiline maxLength={200} style={{ marginTop: 10 }} />
          <Txt v="heading" style={{ marginTop: 24 }}>What matters most</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
            {PRIORITIES.map((p) => <Chip key={p} testID={`priority-${p}`} label={p} selected={priorities.includes(p)} onPress={() => toggle(p)} />)}
          </View>
          <Txt v="heading" style={{ marginTop: 24 }}>Where you are living</Txt>
          <Field testID="place-input" value={place} onChangeText={setPlace} placeholder="New York, London, by the beach…" maxLength={60} style={{ marginTop: 10 }} />
          <Txt v="heading" style={{ marginTop: 24 }}>The home you wake up in</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
            {HOME_TYPES.map((h) => <Chip key={h} testID={`home-${h}`} label={h} selected={home === h} onPress={() => setHome(h)} />)}
          </View>
        </ScrollView>
        <Button testID="desires-save" label="Save and refresh my memories" disabled={!priorities.length} onPress={save} />
      </KeyboardAvoidingView>
    </Screen>
  );
}
