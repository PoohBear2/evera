import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import { HOME_TYPES, PRIORITIES } from '@/logic/quiz';
import { useApp } from '@/store/app';
import { needsCare } from '@/ui/care';
import { Button, Chip, Field, Header, Screen, Txt } from '@/ui/kit';

export default function Desires() {
  const a = useApp((s) => s.answers);
  const [desire, setDesire] = useState(a.desire ?? '');
  const [place, setPlace] = useState(a.dreamPlace ?? '');
  const [home, setHome] = useState(a.home);
  const [priorities, setPriorities] = useState<string[]>(a.priorities);
  const toggle = (p: string) => setPriorities((list) => (list.includes(p) ? list.filter((x) => x !== p) : [...list, p]));
  const save = () => {
    if (needsCare(desire)) return;
    useApp.getState().updateProfile({ desire: desire.trim() || a.desire, dreamPlace: place.trim() || a.dreamPlace, home, priorities });
    router.back();
  };
  return (
    <Screen>
      <Header onBack={() => router.back()} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 28 }}>
          <Txt v="title">What you want</Txt>
          <Field testID="desire-input" voice value={desire} onChangeText={setDesire} placeholder="A love that stays" multiline maxLength={200} style={{ marginTop: 16 }} />
          <Txt v="heading" style={{ marginTop: 30 }}>What matters most</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 14 }}>
            {PRIORITIES.map((p) => <Chip key={p} testID={`priority-${p}`} label={p} selected={priorities.includes(p)} onPress={() => toggle(p)} />)}
          </View>
          <Txt v="heading" style={{ marginTop: 30 }}>Where you’ll be</Txt>
          <Field testID="place-input" value={place} onChangeText={setPlace} placeholder="Lisbon, or by the sea" maxLength={60} autoCapitalize="words" style={{ marginTop: 14 }} />
          <Txt v="heading" style={{ marginTop: 30 }}>Your home</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 14 }}>
            {HOME_TYPES.map((h) => <Chip key={h} testID={`home-${h}`} label={h} selected={home === h} onPress={() => setHome(h)} />)}
          </View>
        </ScrollView>
        <Button testID="desires-save" label="Save" disabled={!priorities.length} onPress={save} style={{ marginTop: 10 }} />
      </KeyboardAvoidingView>
    </Screen>
  );
}
