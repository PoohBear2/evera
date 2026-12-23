import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { signInWithApple } from '@/services/auth';
import { contrastLine, paywallHeadline, paywallLine, setupLine } from '@/logic/summary';
import { scheduleReminders } from '@/services/notifications';
import { discount, Offer, perWeek, planName, priceLine, saving, termsLine } from '@/logic/offer';
import { explainPurchase, loadOffers, restorePurchases, subscribe, usePlans } from '@/services/purchases';
import { useApp } from '@/store/app';
import { goHome, setupOf } from '@/ui/hooks';
import { Art, Button, Screen, Sheet, Txt } from '@/ui/kit';
import { C, F } from '@/ui/theme';

const timeline = (o: Offer) =>
  [
    { icon: 'lock-open-outline', when: 'Today', what: 'Every memory unlocks' },
    { icon: 'star-outline', when: 'Billing', what: `${priceLine(o)}, cancel anytime` },
  ] as const;

/**
 * The only way into the app. There is deliberately no close button, no "later" and no free tier:
 * this screen leaves only through a purchase or a restore, and the root layout keeps every app
 * route shut until the App Store confirms one.
 */
export default function Paywall() {
  const answers = useApp((s) => s.answers);
  const name = answers.name;
  const daily = useApp((s) => (s.daily ? s.stories[s.daily.storyId] : null));
  const count = useApp((s) => s.feed.length + (s.daily ? 1 : 0));
  const voiceId = useApp((s) => s.voiceId);
  const ownVoice = useApp((s) => s.ownVoice);
  const soundscape = useApp((s) => s.soundscape);
  const reminder = useApp((s) => s.reminder);
  const setup = setupOf({ voiceId, ownVoice, soundscape, reminder });
  const signInSeen = useApp((s) => s.signInPromptSeen);
  const signedIn = useApp((s) => s.signedIn);
  const [busy, setBusy] = useState<null | 'buy' | 'restore' | 'apple'>(null);

  // Every plan, price and saving below comes from the App Store. The longest plan is preselected.
  const { plans, known } = usePlans();
  const [picked, setPicked] = useState<string | null>(null);
  const plan = plans.find((p) => p.id === picked) ?? plans[0];
  const offer = plan.offer;
  const all = plans.map((p) => p.offer);
  const deal = discount(offer, all);

  const begin = async () => {
    setBusy('buy');
    const res = await subscribe(plan.id);
    setBusy(null);
    if (res.ok) {
      scheduleReminders(name, useApp.getState().reminder);
      goHome();
      return;
    }
    const why = explainPurchase(res.reason);
    if (why) Alert.alert(why.title, why.body);
  };
  const restore = async () => {
    setBusy('restore');
    const res = await restorePurchases();
    setBusy(null);
    if (res.ok) goHome();
    else if (res.reason === 'unavailable') Alert.alert('App Store unavailable', 'We could not reach the App Store. Check your connection and try again.');
    else Alert.alert('No purchase found', 'We could not find a subscription for this Apple ID.');
  };
  const apple = async () => {
    setBusy('apple');
    const res = await signInWithApple();
    setBusy(null);
    if (res.ok || res.reason === 'canceled') useApp.getState().markSignInPromptSeen();
    else Alert.alert('Sign in unavailable', 'You can sign in later from your profile.', [{ text: 'OK', onPress: () => useApp.getState().markSignInPromptSeen() }]);
  };

  // Plans, prices and billing periods: all of it as the App Store reports it.
  const offerBlock = (
    <>
      <View style={{ marginTop: 18, gap: 12 }}>
        {timeline(offer).map((t) => (
          <View key={t.when} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(122,92,118,0.12)', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={t.icon} size={17} color={C.plum} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt style={{ fontFamily: F.bold, color: C.ink, fontSize: 14 }}>{t.when}</Txt>
              <Txt v="small" style={{ color: C.inkMuted }}>{t.what}</Txt>
            </View>
          </View>
        ))}
      </View>
      {plans.length > 1 ? (
        <View accessibilityRole="radiogroup" style={{ marginTop: 20, gap: 8 }}>
          {plans.map((p) => {
            const on = p.id === plan.id;
            const pct = saving(p.offer, all);
            const each = pct > 0 ? perWeek(p.offer) : null;
            return (
              <Pressable
                key={p.id}
                testID={`plan-${p.id}`}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => setPicked(p.id)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14, borderWidth: on ? 2 : 1, borderColor: on ? C.plum : 'rgba(34,21,47,0.14)', backgroundColor: on ? 'rgba(122,92,118,0.08)' : 'transparent' }}>
                <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={20} color={on ? C.plum : C.inkMuted} />
                <View style={{ flex: 1 }}>
                  <Txt style={{ fontFamily: F.bold, color: C.ink, fontSize: 15 }}>{planName(p.offer)}</Txt>
                  <Txt v="small" style={{ color: C.inkMuted }}>{each ? `${priceLine(p.offer)} · ${each} a week` : priceLine(p.offer)}</Txt>
                </View>
                {pct > 0 ? (
                  <View style={{ borderRadius: 10, paddingVertical: 4, paddingHorizontal: 8, backgroundColor: C.rose }}>
                    <Txt style={{ fontFamily: F.bold, color: '#fff', fontSize: 12 }}>Save {pct}%</Txt>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {deal ? (
        <View testID="paywall-discount" style={{ marginTop: plans.length > 1 ? 12 : 20, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: 'rgba(214,74,122,0.10)', borderWidth: 1, borderColor: 'rgba(214,74,122,0.28)' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="pricetag" size={15} color={C.rose} />
            <Txt style={{ fontFamily: F.bold, color: C.rose, fontSize: 13, letterSpacing: 0.4, textTransform: 'uppercase', flex: 1 }}>{deal.badge}</Txt>
          </View>
          <Txt v="small" style={{ color: C.ink, marginTop: 4 }}>{deal.line}</Txt>
        </View>
      ) : null}
      <Button testID="paywall-start" kind="dark" label="Continue" icon="arrow-forward" busy={busy === 'buy'} onPress={begin} style={{ marginTop: deal ? 14 : 22, backgroundColor: C.fillSoft }} />
      <Txt testID="paywall-terms" style={{ textAlign: 'center', color: C.ink, fontFamily: F.medium, fontSize: 13, marginTop: 12 }}>
        {termsLine(offer)}
      </Txt>
    </>
  );

  return (
    <Screen rose>
      <View pointerEvents="none" style={{ position: 'absolute', top: 70, left: 22, right: 22, opacity: 0.35 }}>
        <Txt v="heading">Evera</Txt>
        <Art category={daily?.category ?? 'open'} style={{ height: 220, marginTop: 14 }} />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 10 }}>
        <View testID="paywall-card" style={{ backgroundColor: C.sheet, borderRadius: 28, padding: 24 }}>
          <Txt testID="paywall-headline" style={{ fontFamily: F.serifItalic, fontSize: 28, lineHeight: 34, color: C.ink }}>{paywallHeadline(answers)}</Txt>
          <Txt testID="paywall-contrast" style={{ color: C.ink, marginTop: 12, fontSize: 16, lineHeight: 24 }}>{contrastLine(answers)}</Txt>
          <Txt testID="paywall-line" style={{ color: C.inkMuted, marginTop: 8, fontSize: 14, lineHeight: 20 }}>{paywallLine(answers, count, daily?.title)}</Txt>
          <Txt testID="paywall-setup" style={{ color: C.plum, fontFamily: F.bold, marginTop: 8, fontSize: 14, lineHeight: 20 }}>{setupLine(setup)}</Txt>
          {known ? offerBlock : (
            <View testID="paywall-loading" style={{ marginTop: 20 }}>
              <Txt style={{ color: C.inkMuted }}>Loading prices from the App Store…</Txt>
              <Pressable accessibilityRole="button" testID="paywall-retry" onPress={() => { loadOffers(); }} style={{ paddingVertical: 12 }}>
                <Txt style={{ color: C.plum, fontFamily: F.bold }}>Try again</Txt>
              </Pressable>
            </View>
          )}
          <Pressable accessibilityRole="button" testID="paywall-restore" onPress={restore} style={{ alignItems: 'center', paddingTop: 16 }}>
            <Txt v="small" style={{ color: C.ink, fontFamily: F.medium }}>{busy === 'restore' ? 'Restoring…' : 'Restore Purchases'}</Txt>
          </Pressable>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 28, marginTop: 12 }}>
            <Pressable accessibilityRole="link" testID="paywall-terms-link" onPress={() => router.push('/legal/terms')}><Txt v="small" style={{ color: C.inkMuted }}>Terms of Use</Txt></Pressable>
            <Pressable accessibilityRole="link" testID="paywall-privacy" onPress={() => router.push('/legal/privacy')}><Txt v="small" style={{ color: C.inkMuted }}>Privacy Policy</Txt></Pressable>
          </View>
        </View>
      </ScrollView>

      <Sheet visible={!signInSeen && !signedIn} onClose={() => useApp.getState().markSignInPromptSeen()} testID="signin-sheet">
        <View style={{ alignItems: 'center' }}>
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(34,21,47,0.06)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="logo-apple" size={30} color={C.ink} />
          </View>
          <Txt v="title" style={{ color: C.ink, marginTop: 14 }}>Keep Your Memories</Txt>
          <Txt style={{ color: C.inkMuted, textAlign: 'center', marginTop: 8 }}>
            Sign in so your memories are never lost and you can pick up right where you left off on any device.
          </Txt>
        </View>
        <Button testID="signin-apple" kind="dark" icon="logo-apple" label="Sign in with Apple" busy={busy === 'apple'} onPress={apple} style={{ marginTop: 20, backgroundColor: '#000' }} />
        <Button testID="signin-more" kind="ghost" label="Use phone number or email" onPress={() => router.push('/signin')} />
        <Pressable testID="signin-later" accessibilityRole="button" onPress={() => useApp.getState().markSignInPromptSeen()} style={{ alignItems: 'center', padding: 16 }}>
          <Txt style={{ color: C.inkMuted }}>Not now</Txt>
        </Pressable>
      </Sheet>
    </Screen>
  );
}
