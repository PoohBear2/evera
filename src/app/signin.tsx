import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { cleanCode, codeComplete, Contact, mask, resendIn, toContact } from '@/logic/contact';
import { signInWithApple } from '@/services/auth';
import { DEV_CODE, explainOtp, otpMode, sendCode, verifyCode } from '@/services/otp';
import { useApp } from '@/store/app';
import { Button, Field, Header, Screen, Txt } from '@/ui/kit';
import { C, F } from '@/ui/theme';

type Step = 'choose' | 'phone' | 'email' | 'code';

/** Every way to sign in: Apple, a code by text, or a code by email. */
export default function SignIn() {
  const [step, setStep] = useState<Step>('choose');
  const [kind, setKind] = useState<Contact['kind']>('phone');
  const [input, setInput] = useState('');
  const [contact, setContact] = useState<Contact | null>(null);
  const [code, setCode] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentAt, setSentAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const mode = otpMode();

  useEffect(() => {
    if (step !== 'code') return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [step]);

  const done = () => {
    useApp.getState().markSignInPromptSeen();
    // Signing in never unlocks anything: access comes only from the App Store (purchase, restore or the launch check).
    router.back();
  };

  const apple = async () => {
    setBusy(true);
    const res = await signInWithApple();
    setBusy(false);
    if (res.ok) return done();
    if (res.reason !== 'canceled') setNote('I can’t reach Apple right now. Try again in a moment.');
  };

  const pick = (k: Contact['kind']) => { setKind(k); setInput(''); setNote(null); setStep(k); };

  const send = async (to: Contact | null = toContact(kind, input)) => {
    if (!to) return setNote(kind === 'phone' ? 'Something’s missing. Add your country code if you’re outside the US.' : 'That email doesn’t look quite right.');
    setBusy(true);
    setNote(null);
    const res = await sendCode(to);
    setBusy(false);
    if (!res.ok) return setNote(explainOtp(res.reason));
    setContact(to);
    setCode('');
    setSentAt(Date.now());
    setNow(Date.now());
    setStep('code');
  };

  const verify = async (value = code) => {
    if (!contact || !codeComplete(value) || busy) return;
    setBusy(true);
    setNote(null);
    const res = await verifyCode(contact, cleanCode(value));
    setBusy(false);
    if (res.ok) return done();
    setCode('');
    setNote(explainOtp(res.reason));
  };

  const back = () => {
    setNote(null);
    if (step === 'code') return setStep(kind);
    if (step === 'choose') return router.back();
    setStep('choose');
  };

  const wait = resendIn(sentAt, now);
  return (
    <Screen>
      <Header onBack={back} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        {step === 'choose' ? (
          <View style={{ flex: 1, paddingTop: 12 }}>
            <Txt v="title">Make yourself at home</Txt>
            <Txt style={{ color: C.muted, marginTop: 8, marginBottom: 26 }}>Your story lives on this phone, not on our servers.</Txt>
            <Button testID="signin-apple" kind="dark" icon="logo-apple" label="Continue with Apple" busy={busy} onPress={apple} style={{ backgroundColor: '#000' }} />
            {mode !== 'off' ? (
              <>
                <Button testID="signin-phone" kind="glass" icon="call-outline" label="Continue with phone number" onPress={() => pick('phone')} style={{ marginTop: 12 }} />
                <Button testID="signin-email" kind="glass" icon="mail-outline" label="Continue with email" onPress={() => pick('email')} style={{ marginTop: 12 }} />
              </>
            ) : null}
            {note ? <Txt testID="signin-note" style={{ color: C.rose, marginTop: 16 }}>{note}</Txt> : null}
          </View>
        ) : step === 'code' && contact ? (
          <View style={{ flex: 1, paddingTop: 12 }}>
            <Txt v="title">Enter your code</Txt>
            <Txt testID="signin-sent-to" style={{ color: C.muted, marginTop: 8, marginBottom: 22 }}>
              {mode === 'dev' ? `Test build: use ${DEV_CODE}.` : `Sent to ${mask(contact)}`}
            </Txt>
            <Field testID="signin-code" autoFocus keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" placeholder="000000" maxLength={6} value={code}
              onChangeText={(t) => { const c = cleanCode(t); setCode(c); if (codeComplete(c)) verify(c); }} onSubmit={() => verify()} canSubmit={codeComplete(code) && !busy} />
            {note ? <Txt testID="signin-note" style={{ color: C.rose, marginTop: 14 }}>{note}</Txt> : null}
            <Txt testID="signin-resend" accessibilityRole="button" style={{ marginTop: 20, textAlign: 'center', color: wait ? C.faint : C.fill, fontFamily: F.bold }} onPress={wait || busy ? undefined : () => send(contact)}>
              {wait ? `Send a new code in ${wait}s` : 'Send a new code'}
            </Txt>
          </View>
        ) : (
          <View style={{ flex: 1, paddingTop: 12 }}>
            <Txt v="title">{step === 'phone' ? 'What’s your number?' : 'What’s your email?'}</Txt>
            <Txt style={{ color: C.muted, marginTop: 8, marginBottom: 22 }}>
              {step === 'phone' ? 'I’ll text you a code.' : 'I’ll email you a code.'}
            </Txt>
            <Field testID="signin-contact" autoFocus value={input} onChangeText={setInput} onSubmit={() => send()} canSubmit={!!input.trim() && !busy}
              placeholder={step === 'phone' ? '(415) 555-0123' : 'you@example.com'} keyboardType={step === 'phone' ? 'phone-pad' : 'email-address'}
              textContentType={step === 'phone' ? 'telephoneNumber' : 'emailAddress'} autoComplete={step === 'phone' ? 'tel' : 'email'} autoCapitalize="none" autoCorrect={false} />
            {note ? <Txt testID="signin-note" style={{ color: C.rose, marginTop: 14 }}>{note}</Txt> : null}
            <Button testID="signin-send" label={busy ? 'Sending' : 'Send code'} disabled={busy || !input.trim()} onPress={() => send()} style={{ marginTop: 18 }} />
          </View>
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}
