import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { useApp } from '@/store/app';
import { Button, Field, Screen, Txt } from '@/ui/kit';

export const cleanCode = (raw: string) => raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 16);

export default function Referral() {
  const [code, setCode] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const next = (value: string | null) => {
    useApp.getState().setReferral(value);
    useApp.getState().setStage('quiz');
    router.replace('/quiz');
  };
  const paste = async () => {
    const text = cleanCode(await Clipboard.getStringAsync().catch(() => ''));
    setNote(text.length >= 4 ? null : 'Nothing to paste yet.');
    if (text.length >= 4) setCode(text);
  };
  const valid = cleanCode(code).length >= 4;
  return (
    <Screen rose>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Txt v="title">Did a friend invite you?</Txt>
          <Field testID="referral-input" autoCapitalize="characters" autoCorrect={false} placeholder="Invite code" value={code} onChangeText={(t) => { setCode(t); setNote(null); }} maxLength={16}
            onSubmitEditing={(e) => { if (cleanCode(e.nativeEvent.text).length >= 4) next(cleanCode(e.nativeEvent.text)); }} style={{ marginTop: 22 }} />
          <Button testID="referral-paste" kind="ghost" icon="clipboard-outline" label="Paste" onPress={paste} style={{ marginTop: 8 }} />
          {note ? <Txt v="small" testID="referral-note" style={{ textAlign: 'center' }}>{note}</Txt> : null}
        </View>
        {valid ? <Button testID="referral-apply" label="Continue" onPress={() => next(cleanCode(code))} /> : <Button testID="referral-none" label="I found it myself" onPress={() => next(null)} />}
      </KeyboardAvoidingView>
    </Screen>
  );
}
