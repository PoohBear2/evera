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
    if (res.reason !== 'canceled') setNote('I could not reach Apple just now. Try another way, or try again in a moment.');
  };

  const pick = (k: Contact['kind']) => { setKind(k); setInput(''); setNote(null); setStep(k); };

  const send = async (to: Contact | null = toContact(kind, input)) => {
    if (!to) return setNote(kind === 'phone' ? 'That does not look like a full phone number. Include the country code if you are outside the US.' : 'That does not look like an email address.');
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
      <Header title="Sign in" onBack={back} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        {step === 'choose' ? (
          <View style={{ flex: 1, paddingTop: 30 }}>
            <Txt v="title">Keep your memories safe.</Txt>
            <Txt style={{ color: C.muted, marginTop: 8, marginBottom: 26 }}>Sign in the way that is easiest for you. You can use the same one on a new phone to pick up where you left off.</Txt>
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
          <View style={{ flex: 1, paddingTop: 30 }}>
            <Txt v="title">Enter the 6-digit code.</Txt>
            <Txt testID="signin-sent-to" style={{ color: C.muted, marginTop: 8, marginBottom: 22 }}>
              {mode === 'dev' ? `Development mode: nothing is sent. Use ${DEV_CODE}.` : `I sent it to ${mask(contact)}. It can take a few seconds to arrive.`}
            </Txt>
            <Field testID="signin-code" autoFocus keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" placeholder="000000" maxLength={6} value={code}
              onChangeText={(t) => { const c = cleanCode(t); setCode(c); if (codeComplete(c)) verify(c); }} onSubmit={() => verify()} canSubmit={codeComplete(code) && !busy} />
            {note ? <Txt testID="signin-note" style={{ color: C.rose, marginTop: 14 }}>{note}</Txt> : null}
            <Txt testID="signin-resend" accessibilityRole="button" style={{ marginTop: 20, textAlign: 'center', color: wait ? C.faint : C.fill, fontFamily: F.bold }} onPress={wait || busy ? undefined : () => send(contact)}>
              {wait ? `Send a new code in ${wait}s` : 'Send a new code'}
            </Txt>
          </View>
        ) : (
          <View style={{ flex: 1, paddingTop: 30 }}>
            <Txt v="title">{step === 'phone' ? 'What is your phone number?' : 'What is your email?'}</Txt>
            <Txt style={{ color: C.muted, marginTop: 8, marginBottom: 22 }}>
              {step === 'phone' ? 'I will text you a code. Your number is only used to sign you in.' : 'I will email you a code. Your address is only used to sign you in.'}
            </Txt>
            <Field testID="signin-contact" autoFocus value={input} onChangeText={setInput} onSubmit={() => send()} canSubmit={!!input.trim() && !busy}
              placeholder={step === 'phone' ? '(415) 555-0123' : 'you@example.com'} keyboardType={step === 'phone' ? 'phone-pad' : 'email-address'}
              textContentType={step === 'phone' ? 'telephoneNumber' : 'emailAddress'} autoComplete={step === 'phone' ? 'tel' : 'email'} autoCapitalize="none" autoCorrect={false} />
            {note ? <Txt testID="signin-note" style={{ color: C.rose, marginTop: 14 }}>{note}</Txt> : null}
            <Button testID="signin-send" label={busy ? 'Sending…' : 'Send my code'} disabled={busy || !input.trim()} onPress={() => send()} style={{ marginTop: 18 }} />
          </View>
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}
