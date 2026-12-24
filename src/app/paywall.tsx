import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { perWeek, planName, priceLine, saving, termsLine } from '@/logic/offer';
import { paywallHeadline, paywallWish } from '@/logic/summary';
import { signInWithApple } from '@/services/auth';
import { scheduleReminders } from '@/services/notifications';
import { otpMode } from '@/services/otp';
import { explainPurchase, loadOffers, restorePurchases, subscribe, usePlans } from '@/services/purchases';
import { useApp } from '@/store/app';
import { DeleteAccount } from '@/ui/account';
import { goHome } from '@/ui/hooks';
import { Button, Sheet, touch, Txt } from '@/ui/kit';
import { deepTone, Scene } from '@/ui/scene';
import { C, F } from '@/ui/theme';

/**
 * The only way into the app. There is deliberately no close button, no "later" and no free tier:
 * this screen leaves only through a purchase or a restore, and the root layout keeps every app
 * route shut until the App Store confirms one.
 */
export default function Paywall() {
  const insets = useSafeAreaInsets();
  const answers = useApp((s) => s.answers);
  const daily = useApp((s) => (s.daily ? s.stories[s.daily.storyId] : null));
  const signInSeen = useApp((s) => s.signInPromptSeen);
  const signedIn = useApp((s) => s.signedIn);
  const [busy, setBusy] = useState<null | 'buy' | 'restore' | 'apple'>(null);
  const [note, setNote] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [appleNote, setAppleNote] = useState<string | null>(null);

  // Every plan, price and saving below comes from the App Store. The longest plan is preselected.
  const { plans, known } = usePlans();
  const [picked, setPicked] = useState<string | null>(null);
  const plan = plans.find((p) => p.id === picked) ?? plans[0];
  const all = plans.map((p) => p.offer);

  const enter = () => {
    const s = useApp.getState();
    scheduleReminders(s.answers.name, s.reminder);
    goHome();
  };
  const begin = async () => {
    setBusy('buy');
    setNote(null);
    const res = await subscribe(plan.id);
    setBusy(null);
    if (res.ok) return enter();
    const why = explainPurchase(res.reason);
    if (why) setNote(`${why.title}. ${why.body}`);
  };
  const restore = async () => {
    setBusy('restore');
    setNote(null);
    const res = await restorePurchases();
    setBusy(null);
    if (res.ok) return enter();
    setNote(res.reason === 'unavailable' ? 'The App Store isn’t answering. Check your connection and try once more.' : 'We couldn’t find a subscription for this Apple Account.');
  };
  const later = () => useApp.getState().markSignInPromptSeen();
  const apple = async () => {
    setBusy('apple');
    setAppleNote(null);
    const res = await signInWithApple();
    setBusy(null);
    if (res.ok || res.reason === 'canceled') later();
    else setAppleNote('I can’t reach Apple right now. You can always sign in later.');
  };
  const category = daily?.category ?? 'peace';
  const seed = daily?.id ?? 'paywall';
  const deep = deepTone(category, seed);
  const short = useWindowDimensions().height < 740;
  const foot = { paddingVertical: 12, paddingHorizontal: 10 };

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <StatusBar style="light" />
      <ScrollView testID="paywall-card" bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ flexGrow: 1, minHeight: 210 + insets.top, backgroundColor: deep, justifyContent: 'flex-end', paddingBottom: 44, paddingTop: insets.top + 20 }}>
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { bottom: 96, opacity: short ? 0.5 : 1 }]}>
            <Scene category={category} seed={seed} />
            <LinearGradient colors={[`${deep}80`, `${deep}00`, `${deep}00`, `${deep}99`, deep]} locations={[0, 0.26, 0.35, 0.74, 1]} style={StyleSheet.absoluteFill} />
          </View>
          <View style={{ width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 24 }}>
            {paywallWish(answers) ? <Txt testID="paywall-wish" style={{ fontFamily: F.serifItalic, fontSize: 19, lineHeight: 26, color: C.onArtMuted, marginBottom: 4 }}>{paywallWish(answers)}</Txt> : null}
            <Txt testID="paywall-headline" style={{ fontFamily: F.serif, fontSize: 31, lineHeight: 38, letterSpacing: -0.5, color: C.onArt }}>{paywallHeadline(answers)}</Txt>
            <Txt testID="paywall-line" style={{ color: C.onArtMuted, marginTop: 6 }}>Every memory, every voice, a new one each morning.</Txt>
          </View>
        </View>

        <View style={{ backgroundColor: C.paper, borderTopLeftRadius: 26, borderTopRightRadius: 26, marginTop: -26 }}>
          <View style={{ width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 22, paddingTop: 22, paddingBottom: insets.bottom + 6 }}>
            {known ? (
              <>
                <View accessibilityRole="radiogroup" style={{ gap: 9 }}>
                  {plans.map((p) => {
                    const on = p.id === plan.id;
                    const pct = saving(p.offer, all);
                    const each = pct > 0 ? perWeek(p.offer) : null;
                    return (
                      <Pressable key={p.id} testID={`plan-${p.id}`} accessibilityRole="radio" accessibilityState={{ selected: on, checked: on }} onPress={() => { touch(); setPicked(p.id); }}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, minHeight: 62, paddingVertical: 10, paddingHorizontal: 16, borderWidth: 1.5, borderColor: on ? C.fill : C.line, backgroundColor: C.card }}>
                        <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: on ? 7 : 1.5, borderColor: on ? C.fill : C.faint }} />
                        <View style={{ flex: 1 }}>
                          <Txt style={{ fontFamily: F.bold }}>{planName(p.offer)}</Txt>
                          {pct > 0 ? <Txt v="small" testID={`saving-${p.id}`} style={{ color: C.accent, fontFamily: F.medium }}>{`Save ${pct}%`}</Txt> : null}
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Txt style={{ fontFamily: F.bold }}>{priceLine(p.offer)}</Txt>
                          {each ? <Txt v="small">{`${each} a week`}</Txt> : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
                <Button testID="paywall-start" label="Continue" busy={busy === 'buy'} disabled={busy !== null} onPress={begin} style={{ marginTop: 16 }} />
                <Txt v="small" testID="paywall-terms" style={{ textAlign: 'center', marginTop: 12 }}>{termsLine(plan.offer)}</Txt>
              </>
            ) : (
              <View testID="paywall-loading" style={{ alignItems: 'center', paddingVertical: 28 }}>
                <Txt style={{ color: C.muted }}>Waiting for the App Store</Txt>
                <Button testID="paywall-retry" kind="ghost" label="Try again" onPress={() => { loadOffers(); }} style={{ alignSelf: 'stretch', marginTop: 6 }} />
              </View>
            )}
            {note ? <Txt testID="paywall-note" accessibilityLiveRegion="polite" style={{ textAlign: 'center', color: C.rose, marginTop: 12 }}>{note}</Txt> : null}
            <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', marginTop: 4 }}>
              <Pressable accessibilityRole="button" testID="paywall-restore" disabled={busy !== null} onPress={restore} style={foot}><Txt v="small" style={{ color: C.text, fontFamily: F.medium }}>{busy === 'restore' ? 'Restoring' : 'Restore'}</Txt></Pressable>
              <Pressable accessibilityRole="link" testID="paywall-terms-link" onPress={() => router.push('/legal/terms')} style={foot}><Txt v="small">Terms of Use</Txt></Pressable>
              <Pressable accessibilityRole="link" testID="paywall-privacy" onPress={() => router.push('/legal/privacy')} style={foot}><Txt v="small">Privacy Policy</Txt></Pressable>
              {signedIn ? <Pressable accessibilityRole="button" testID="paywall-delete" onPress={() => setDeleting(true)} style={foot}><Txt v="small">Delete account</Txt></Pressable> : null}
            </View>
          </View>
        </View>
      </ScrollView>

      <Sheet visible={!signInSeen && !signedIn} onClose={later} title="Make yourself at home" testID="signin-sheet">
        <Txt style={{ color: C.inkMuted }}>Your story lives on this phone, not on our servers.</Txt>
        {appleNote ? <Txt testID="signin-note" style={{ color: C.rose, marginTop: 10 }}>{appleNote}</Txt> : null}
        <Button testID="signin-apple" kind="dark" icon="logo-apple" label="Sign in with Apple" busy={busy === 'apple'} onPress={apple} style={{ marginTop: 20, backgroundColor: '#000' }} />
        {otpMode() !== 'off' ? <Button testID="signin-more" kind="glass" label="Use phone or email" onPress={() => { later(); router.push('/signin'); }} style={{ marginTop: 10 }} /> : null}
        <Button testID="signin-later" kind="ghost" label="Not now" onPress={later} style={{ marginTop: 6 }} />
      </Sheet>
      <Sheet visible={deleting} onClose={() => setDeleting(false)} title="Delete your account?" testID="delete-sheet"><DeleteAccount onClose={() => setDeleting(false)} /></Sheet>
    </View>
  );
}
