import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView } from 'react-native';

import { signOut } from '@/services/auth';
import { subscriptionLine } from '@/logic/offer';
import { cancelSubscription, manageSubscription, restorePurchases, useOffer } from '@/services/purchases';
import { activeNarrator } from '@/services/voices';
import { useApp } from '@/store/app';
import { goHome } from '@/ui/hooks';
import { Card, Header, Screen, Txt } from '@/ui/kit';
import { C } from '@/ui/theme';

import { Nav } from './(tabs)/profile';

export { subscriptionLine };

export default function Settings() {
  const voice = useApp((s) => activeNarrator(s).name);
  const signedIn = useApp((s) => s.signedIn);
  const startedAt = useApp((s) => s.subscribedAt);
  const [restoring, setRestoring] = useState(false);
  const offer = useOffer();

  const restore = async () => {
    setRestoring(true);
    const res = await restorePurchases();
    setRestoring(false);
    Alert.alert(res.ok ? 'Purchase restored' : 'No purchase found', res.ok ? 'You are all set.' : 'We could not find a subscription for this Apple ID.');
  };
  const manage = () =>
    Alert.alert('Manage subscription', 'Subscriptions are managed in your App Store account.', [
      { text: 'Close', style: 'cancel' },
      { text: 'Open App Store', onPress: () => { manageSubscription(); } },
      ...(__DEV__ ? [{ text: 'End subscription (test)', style: 'destructive' as const, onPress: () => { cancelSubscription(); goHome(); } }] : []),
    ]);
  const remove = () =>
    Alert.alert('Delete account?', 'Every memory, playlist, journal entry and answer will be erased from this device. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete everything', style: 'destructive', onPress: () => { useApp.getState().reset(); goHome(); } },
    ]);
  const account = () => {
    if (signedIn) return Alert.alert('Sign out?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', onPress: signOut }]);
    router.push('/signin');
  };

  return (
    <Screen>
      <Header title="Settings" onBack={() => router.back()} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
        <Txt v="label" style={{ marginBottom: 8 }}>Listening</Txt>
        <Card style={{ padding: 0 }}>
          <Nav testID="settings-voice" icon="mic-outline" label="Voice" value={voice} onPress={() => router.push('/voices')} last />
        </Card>

        <Txt v="label" style={{ marginTop: 22, marginBottom: 8 }}>Subscription</Txt>
        <Card style={{ padding: 0 }}>
          <Nav testID="settings-subscription" icon="star-outline" label={subscriptionLine(startedAt, offer)} onPress={manage} />
          <Nav testID="settings-restore" icon="refresh-outline" label={restoring ? 'Restoring…' : 'Restore purchases'} onPress={restore} last />
        </Card>

        <Txt v="label" style={{ marginTop: 22, marginBottom: 8 }}>Account</Txt>
        <Card style={{ padding: 0 }}>
          <Nav testID="settings-account" icon="person-circle-outline" label={signedIn ? 'Sign out' : 'Sign in'} onPress={account} />
          <Nav testID="settings-delete" icon="trash-outline" label="Delete account" danger onPress={remove} last />
        </Card>

        <Txt v="label" style={{ marginTop: 22, marginBottom: 8 }}>About</Txt>
        <Card style={{ padding: 0 }}>
          <Nav testID="settings-privacy" icon="lock-closed-outline" label="Privacy" onPress={() => router.push('/legal/privacy')} />
          <Nav testID="settings-terms" icon="document-text-outline" label="Terms" onPress={() => router.push('/legal/terms')} />
          <Nav testID="settings-help" icon="help-buoy-outline" label="Troubleshooting" last onPress={() => Alert.alert('Troubleshooting', 'No sound? Check that your phone is not on silent and the volume is up. If a memory will not play, close it and open it again.')} />
        </Card>
        <Txt v="small" style={{ textAlign: 'center', marginTop: 18, color: C.faint }}>Evera {Constants.expoConfig?.version ?? '1.0.0'}</Txt>
      </ScrollView>
    </Screen>
  );
}
