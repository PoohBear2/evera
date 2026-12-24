import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { ownVoiceAvailable } from '@/services/ownVoice';
import { NARRATORS, Narrator, ownNarrator, OWN_VOICE_ID, preview, stopSample } from '@/services/voices';
import { useApp } from '@/store/app';
import { Button, Header, Screen, Sheet, Txt } from '@/ui/kit';
import { VoiceRow } from '@/ui/nav';
import { C, F } from '@/ui/theme';

export default function Voices() {
  const voiceId = useApp((s) => s.voiceId);
  const own = useApp((s) => s.ownVoice);
  const [forgetting, setForgetting] = useState(false);
  const mine = voiceId === OWN_VOICE_ID && !!own;
  useEffect(() => () => { stopSample(); }, []);
  const record = () => router.push({ pathname: '/ownvoice', params: { from: 'voices' } } as any);
  const choose = (n: Narrator, id: string) => {
    if (id !== voiceId) useApp.getState().setVoice(id);
    preview(n);
  };
  return (
    <Screen>
      <Header onBack={() => router.back()} />
      <Txt v="title">Who should read to you?</Txt>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 10, paddingBottom: 24 }}>
        {own ? (
          <View testID="voice-me-card">
            <VoiceRow testID="voice-me" n={ownNarrator(own.id)} on={mine} onPress={() => choose(ownNarrator(own.id), OWN_VOICE_ID)} last />
            <View style={{ flexDirection: 'row', gap: 22, marginLeft: 62, marginBottom: 14 }}>
              <Txt testID="voice-me-again" accessibilityRole="button" v="small" style={{ color: C.accent, fontFamily: F.bold }} onPress={record}>Record again</Txt>
              <Txt testID="voice-me-delete" accessibilityRole="button" v="small" style={{ color: C.rose, fontFamily: F.bold }} onPress={() => setForgetting(true)}>Delete</Txt>
            </View>
          </View>
        ) : ownVoiceAvailable() ? (
          <Button testID="voice-record" kind="glass" icon="mic" label="Use my own voice" onPress={record} style={{ marginVertical: 10 }} />
        ) : null}
        {NARRATORS.map((n, i) => (
          <VoiceRow key={n.id} testID={`voice-${n.id}`} n={n} last={i === NARRATORS.length - 1} on={n.id === voiceId || (voiceId === OWN_VOICE_ID && !own && i === 0)} onPress={() => choose(n, n.id)} />
        ))}
      </ScrollView>
      <Sheet visible={forgetting} onClose={() => setForgetting(false)} title="Delete your voice?" testID="voice-sheet">
        <Txt style={{ color: C.inkMuted }}>Your recording will be removed, and another voice will read to you.</Txt>
        <Button testID="voice-me-delete-yes" kind="dark" label="Delete" onPress={() => { useApp.getState().clearOwnVoice(); setForgetting(false); }} style={{ marginTop: 20, backgroundColor: C.rose }} />
        <Button testID="voice-me-delete-no" kind="ghost" label="Keep it" onPress={() => setForgetting(false)} style={{ marginTop: 6 }} />
      </Sheet>
    </Screen>
  );
}
