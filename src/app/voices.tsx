import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { narratorReason } from '@/logic/narrator';
import { ownVoiceAvailable } from '@/services/ownVoice';
import { NARRATORS, ownNarrator, OWN_VOICE_ID, preview } from '@/services/voices';
import { useApp } from '@/store/app';
import { Button, Header, IconButton, Screen, Txt } from '@/ui/kit';
import { C, F } from '@/ui/theme';

export default function Voices() {
  const voiceId = useApp((s) => s.voiceId);
  const auto = useApp((s) => s.voiceAuto);
  const reason = useApp((s) => narratorReason(s.answers));
  const own = useApp((s) => s.ownVoice);
  const mine = voiceId === OWN_VOICE_ID && !!own;
  const record = () => router.push({ pathname: '/ownvoice', params: { from: 'voices' } } as any);
  const forget = () => Alert.alert('Delete your voice?', 'Your recording and everything read in your voice will be removed. A voice will be chosen for you instead.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => useApp.getState().clearOwnVoice() },
  ]);
  const choose = (id: string, name: string) => {
    if (id === voiceId) return;
    useApp.getState().setVoice(id);
    Alert.alert('Voice Changed', `${name} will read your memories from now on.`, [{ text: 'OK' }]);
  };
  return (
    <Screen>
      <Header title="Voice" onBack={() => router.back()} />
      <Txt v="title">Who reads your future to you?</Txt>
      <Txt style={{ color: C.muted, marginTop: 6 }}>{mine ? 'Your memories are read in your own voice. Change it any time.' : 'We chose a voice from your answers. Change it any time.'}</Txt>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 18 }}>
        {own ? (
          <View testID="voice-me-card" style={{ backgroundColor: mine ? C.cardStrong : C.card, borderRadius: 20, borderWidth: 1, borderColor: mine ? C.accent : C.line, padding: 14, marginBottom: 10 }}>
            <Pressable testID="voice-me" accessibilityRole="button" accessibilityLabel="Your voice" accessibilityState={{ selected: mine }} onPress={() => choose(OWN_VOICE_ID, 'Your own voice')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <IconButton testID="preview-me" name="play" size={16} label="Preview your voice" bg={C.fill} color={C.onFill} onPress={() => preview(ownNarrator(own.id))} />
              <View style={{ flex: 1 }}>
                <Txt style={{ fontFamily: F.bold }}>Your voice</Txt>
                <Txt v="small">Your future, in the voice you trust most</Txt>
              </View>
              {mine ? <Ionicons name="checkmark-circle" size={22} color={C.accent} /> : null}
            </Pressable>
            <View style={{ flexDirection: 'row', gap: 18, marginTop: 10, marginLeft: 54 }}>
              <Txt testID="voice-me-again" accessibilityRole="button" v="small" style={{ color: C.accent, fontFamily: F.bold }} onPress={record}>Record again</Txt>
              <Txt testID="voice-me-delete" accessibilityRole="button" v="small" style={{ color: C.rose, fontFamily: F.bold }} onPress={forget}>Delete my voice</Txt>
            </View>
          </View>
        ) : ownVoiceAvailable() ? (
          <Button testID="voice-record" kind="glass" icon="mic" label="Record your own voice" onPress={record} style={{ marginBottom: 12 }} />
        ) : null}
        {NARRATORS.map((n) => {
          const on = n.id === voiceId || (voiceId === OWN_VOICE_ID && !own && n.id === NARRATORS[0].id);
          return (
            <Pressable key={n.id} testID={`voice-${n.id}`} accessibilityRole="button" accessibilityLabel={`${n.name}. ${n.blurb}`} accessibilityState={{ selected: on }} onPress={() => choose(n.id, n.name)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: on ? C.cardStrong : C.card, borderRadius: 20, borderWidth: 1, borderColor: on ? C.accent : C.line, padding: 14, marginBottom: 10 }}>
              <IconButton testID={`preview-${n.id}`} name="play" size={16} label={`Preview ${n.name}`} bg={C.fill} color={C.onFill} onPress={() => preview(n)} />
              <View style={{ flex: 1 }}>
                <Txt style={{ fontFamily: F.bold }}>{n.name}</Txt>
                <Txt v="small">{n.blurb}</Txt>
                {on && auto ? <Txt testID="voice-reason" v="small" style={{ color: C.accent, marginTop: 4 }}>{reason}</Txt> : null}
              </View>
              {on ? <Ionicons name="checkmark-circle" size={22} color={C.accent} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </Screen>
  );
}
