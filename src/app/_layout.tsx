import { Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold } from '@expo-google-fonts/figtree';
import { InstrumentSerif_400Regular, InstrumentSerif_400Regular_Italic } from '@expo-google-fonts/instrument-serif';
import { useFonts } from 'expo-font';
import { Href, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { syncEntitlement } from '@/services/purchases';
import { gate, useApp, zone } from '@/store/app';
import { C } from '@/ui/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** The longest the splash waits for the App Store before trusting the entitlement saved on the device. */
export const ENTITLEMENT_WAIT_MS = 4000;

export default function RootLayout() {
  const [fonts] = useFonts({ InstrumentSerif_400Regular, InstrumentSerif_400Regular_Italic, Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold });
  const [hydrated, setHydrated] = useState(useApp.persist.hasHydrated());
  const [checked, setChecked] = useState(false);
  const where = useApp((s) => zone(s));
  // Where anyone who asks for a screen outside their zone is sent instead: the one screen that is theirs.
  const home = useApp((s) => gate(s)) as Href;
  useEffect(() => useApp.persist.onFinishHydration(() => setHydrated(true)), []);

  useEffect(() => {
    if (!hydrated) return;
    let live = true;
    const done = () => { if (live) setChecked(true); };
    // Someone still in onboarding sees the same screen whatever the store says, so only people past it wait.
    if (zone(useApp.getState()) === 'onboarding') done();
    // The App Store is the source of truth. It updates the saved entitlement when it answers; when it
    // cannot be reached (offline, or slower than the wait) the saved one stands, so a subscriber is never locked out.
    const giveUp = setTimeout(done, ENTITLEMENT_WAIT_MS);
    syncEntitlement().then(done);
    // A subscription can lapse, or be bought on another device, while the app sits in the background.
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') syncEntitlement(); });
    return () => {
      live = false;
      clearTimeout(giveUp);
      sub.remove();
    };
  }, [hydrated]);

  // The splash stays up until the entitlement is known, so a subscriber never sees the paywall flash by.
  const ready = fonts && hydrated && checked;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  if (!ready) return <View style={{ flex: 1, backgroundColor: C.night }} />;

  // Every route belongs to exactly one zone. A route outside the current zone does not exist for the
  // navigator, so deep links, notifications and the back stack all land on the screen that belongs to the person's zone.
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.night }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: C.night } }}>
          <Stack.Screen name="index" />
          <Stack.Protected guard={where === 'onboarding'} redirectTo={home}>
            <Stack.Screen name="welcome" />
            <Stack.Screen name="referral" />
            <Stack.Screen name="quiz" />
            <Stack.Screen name="building" options={{ gestureEnabled: false }} />
          </Stack.Protected>
          <Stack.Protected guard={where === 'paywall'} redirectTo={home}>
            <Stack.Screen name="paywall" options={{ gestureEnabled: false }} />
          </Stack.Protected>
          <Stack.Protected guard={where === 'app'} redirectTo={home}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="story/[id]" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="set/[id]" />
            <Stack.Screen name="playlist/[id]" />
            <Stack.Screen name="challenge" />
            <Stack.Screen name="desires" />
            <Stack.Screen name="voices" />
            <Stack.Screen name="settings" />
          </Stack.Protected>
          {/* Recording a voice is an onboarding step and a setting; it is never open from the paywall. */}
          <Stack.Protected guard={where !== 'paywall'} redirectTo={home}>
            <Stack.Screen name="ownvoice" />
          </Stack.Protected>
          {/* Sign-in and the legal pages are linked from every zone, the paywall included. */}
          <Stack.Screen name="signin" />
          <Stack.Screen name="legal/[doc]" />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
