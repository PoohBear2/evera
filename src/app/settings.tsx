import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, ScrollView, View } from 'react-native';

import legal from '@/content/legal.json';
import { planName, subscriptionLine } from '@/logic/offer';
import { formatTime, REMINDER_TIMES } from '@/logic/time';
import { signOut } from '@/services/auth';
import { askForNotifications, scheduleReminders } from '@/services/notifications';
import { cancelSubscription, manageSubscription, restorePurchases, useOffer } from '@/services/purchases';
import { activeNarrator } from '@/services/voices';
import { useApp } from '@/store/app';
import { DeleteAccount } from '@/ui/account';
import { goHome } from '@/ui/hooks';
import { Button, Card, Chip, Header, Screen, Sheet, Txt } from '@/ui/kit';
import { Nav } from '@/ui/nav';
import { C } from '@/ui/theme';

export { subscriptionLine };

type Open = null | 'reminder' | 'blocked' | 'plan' | 'restored' | 'missing' | 'offline' | 'signout' | 'delete' | 'help';
const TITLE: Record<Exclude<Open, null>, string> = {
  reminder: 'Daily reminder', blocked: 'Notifications are off', plan: 'Your plan', restored: 'Welcome back', missing: 'No purchase found', offline: 'The App Store isn’t answering',
  signout: 'Sign out?', delete: 'Delete your account?', help: 'I’m here to help',
};

export default function Settings() {
  const voice = useApp((s) => activeNarrator(s).name);
  const signedIn = useApp((s) => s.signedIn);
  const startedAt = useApp((s) => s.subscribedAt);
  const reminder = useApp((s) => s.reminder);
  const [open, setOpen] = useState<Open>(null);
  const [restoring, setRestoring] = useState(false);
  const offer = useOffer();
  const close = () => setOpen(null);

  const restore = async () => {
    setRestoring(true);
    const res = await restorePurchases();
    setRestoring(false);
    setOpen(res.ok ? 'restored' : res.reason === 'unavailable' ? 'offline' : 'missing');
  };
  const remind = async (at: typeof reminder) => {
    useApp.getState().setReminder(at);
    if (!at) return;
    if (await askForNotifications()) scheduleReminders(useApp.getState().answers.name, at);
    else setOpen('blocked');
  };

  return (
    <Screen>
      <Header onBack={() => router.back()} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
        <Txt v="title" style={{ marginBottom: 18 }}>Settings</Txt>
        <Card style={{ padding: 0 }}>
          <Nav testID="settings-voice" label="Voice" value={voice} onPress={() => router.push('/voices')} />
          <Nav testID="settings-reminder" label="Reminder" value={reminder ? formatTime(reminder) : 'Off'} onPress={() => setOpen('reminder')} last />
        </Card>
        <Card style={{ padding: 0, marginTop: 16 }}>
          <Nav testID="settings-subscription" label="Your plan" value={planName(offer)} onPress={() => setOpen('plan')} />
          <Nav testID="settings-restore" label={restoring ? 'Restoring' : 'Restore purchases'} onPress={restore} last />
        </Card>
        <Card style={{ padding: 0, marginTop: 16 }}>
          <Nav testID="settings-help" label="Help" onPress={() => setOpen('help')} />
          <Nav testID="settings-privacy" label="Privacy Policy" onPress={() => router.push('/legal/privacy')} />
          <Nav testID="settings-terms" label="Terms of Use" onPress={() => router.push('/legal/terms')} last />
        </Card>
        <Card style={{ padding: 0, marginTop: 16 }}>
          <Nav testID="settings-account" label={signedIn ? 'Sign out' : 'Sign in'} onPress={() => (signedIn ? setOpen('signout') : router.push('/signin'))} />
          <Nav testID="settings-delete" label="Delete account" danger onPress={() => setOpen('delete')} last />
        </Card>
        <Txt v="small" style={{ textAlign: 'center', marginTop: 22, color: C.faint }}>Evera {Constants.expoConfig?.version ?? '1.0.0'}</Txt>
      </ScrollView>

      <Sheet visible={!!open} onClose={close} title={open ? TITLE[open] : ''} testID="settings-sheet">
        {open === 'reminder' ? (
          <View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>
              {REMINDER_TIMES.map((t) => <Chip key={formatTime(t)} testID={`reminder-${t.hour}-${t.minute}`} label={formatTime(t)} selected={reminder?.hour === t.hour && reminder.minute === t.minute} onPress={() => remind(t)} />)}
              <Chip testID="reminder-off" label="Off" selected={!reminder} onPress={() => remind(null)} />
            </View>
            <Button testID="reminder-done" kind="dark" label="Done" onPress={close} style={{ marginTop: 22 }} />
          </View>
        ) : null}
        {open === 'blocked' ? <Note text="Turn them on in your phone’s Settings and I’ll be there every day." action="Open Settings" testID="blocked-open" onPress={() => { close(); Linking.openSettings().catch(() => {}); }} /> : null}
        {open === 'plan' ? (
          <View>
            <Txt testID="plan-line" style={{ color: C.inkMuted }}>{`${subscriptionLine(startedAt, offer)}\nChange or cancel anytime.`}</Txt>
            <Button testID="plan-manage" kind="dark" label="Manage in the App Store" onPress={() => { close(); manageSubscription(); }} style={{ marginTop: 20 }} />
            {__DEV__ ? <Button testID="plan-end-test" kind="ghost" label="End subscription (test)" onPress={() => { close(); cancelSubscription(); goHome(); }} style={{ marginTop: 6 }} /> : null}
          </View>
        ) : null}
        {open === 'restored' ? <Note text="Everything is unlocked." action="Lovely" testID="note-ok" onPress={close} /> : null}
        {open === 'missing' ? <Note text="We couldn’t find a subscription for this Apple Account." action="Okay" testID="note-ok" onPress={close} /> : null}
        {open === 'offline' ? <Note text="Check your connection and try once more." action="Okay" testID="note-ok" onPress={close} /> : null}
        {open === 'help' ? (
          <View>
            <Txt style={{ color: C.inkMuted }}>Can’t hear me? Turn up the volume while a memory is playing.</Txt>
            <Txt style={{ color: C.inkMuted, marginTop: 8 }}>For anything else, write to {legal.contact}.</Txt>
            <Button testID="help-write" kind="dark" label="Write to us" onPress={() => { close(); Linking.openURL(`mailto:${legal.contact}?subject=Evera`).catch(() => {}); }} style={{ marginTop: 20 }} />
            <Button testID="note-ok" kind="ghost" label="Got it" onPress={close} style={{ marginTop: 6 }} />
          </View>
        ) : null}
        {open === 'signout' ? (
          <View>
            <Txt style={{ color: C.inkMuted }}>Your memories stay on this phone.</Txt>
            <Button testID="signout-yes" kind="dark" label="Sign out" onPress={() => { signOut(); close(); }} style={{ marginTop: 20 }} />
            <Button testID="signout-no" kind="ghost" label="Stay" onPress={close} style={{ marginTop: 6 }} />
          </View>
        ) : null}
        {open === 'delete' ? <DeleteAccount onClose={close} /> : null}
      </Sheet>
    </Screen>
  );
}

function Note({ text, action, onPress, testID }: { text: string; action: string; onPress: () => void; testID: string }) {
  return (
    <View>
      <Txt style={{ color: C.inkMuted }}>{text}</Txt>
      <Button testID={testID} kind="dark" label={action} onPress={onPress} style={{ marginTop: 20 }} />
    </View>
  );
}
