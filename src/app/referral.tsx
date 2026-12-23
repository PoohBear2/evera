import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';

import { useApp } from '@/store/app';
import { Button, Field, Screen, Txt } from '@/ui/kit';
import { C, F } from '@/ui/theme';

export const cleanCode = (raw: string) => raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 16);

export default function Referral() {
  const setStage = useApp((s) => s.setStage);
  const setReferral = useApp((s) => s.setReferral);
  const [code, setCode] = useState('');
  const [manual, setManual] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const next = (value: string | null) => {
    setReferral(value);
    setStage('quiz');
    router.replace('/quiz');
  };
  const paste = async () => {
    const text = cleanCode(await Clipboard.getStringAsync().catch(() => ''));
    if (text.length >= 4) {
      setCode(text);
      setManual(true);
      setNote(null);
    } else {
      setManual(true);
      setNote('Nothing to paste yet. You can type your code instead.');
    }
  };
  const valid = cleanCode(code).length >= 4;

  return (
    <Screen rose>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable testID="referral-skip" accessibilityRole="button" onPress={() => next(null)} style={{ alignSelf: 'flex-end', padding: 8 }}>
          <Txt style={{ fontFamily: F.medium, color: C.muted }}>Skip</Txt>
        </Pressable>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Txt v="title">Have an invite code?</Txt>
          <Txt style={{ marginTop: 8, color: C.muted }}>Paste it to get started</Txt>
          <Button testID="referral-paste" kind="glass" icon="clipboard-outline" label="Paste" onPress={paste} style={{ marginTop: 26 }} />
          {manual ? (
            <Field testID="referral-input" autoFocus autoCapitalize="characters" autoCorrect={false} placeholder="Your code" value={code}
              onChangeText={setCode} maxLength={16} canSubmit={valid} onSubmit={(text) => { if (cleanCode(text).length >= 4) next(cleanCode(text)); }} style={{ marginTop: 14 }} />
          ) : (
            <Pressable testID="referral-manual" accessibilityRole="button" onPress={() => setManual(true)} style={{ alignSelf: 'center', padding: 14 }}>
              <Txt style={{ color: C.muted, textDecorationLine: 'underline' }}>or, enter manually</Txt>
            </Pressable>
          )}
          {note ? <Txt v="small" style={{ marginTop: 10, textAlign: 'center' }}>{note}</Txt> : null}
        </View>
        {valid ? (
          <Button testID="referral-apply" label={`Use code ${cleanCode(code)}`} onPress={() => next(cleanCode(code))} />
        ) : (
          <Button testID="referral-none" label="I don't have a code" onPress={() => next(null)} />
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}
