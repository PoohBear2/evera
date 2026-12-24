import { Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold } from '@expo-google-fonts/figtree';
import { Newsreader_400Regular, Newsreader_400Regular_Italic, Newsreader_500Medium } from '@expo-google-fonts/newsreader';
import { useFonts } from 'expo-font';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { syncEntitlement } from '@/services/purchases';
import { gate, useApp, zone } from '@/store/app';
import { CareSheet } from '@/ui/care';
import { C } from '@/ui/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** The longest the splash waits for the App Store before trusting the entitlement saved on the device. */
export const ENTITLEMENT_WAIT_MS = 4000;

/** The splash never outstays this, even if the first screen somehow does not appear. */
const FIRST_SCREEN_WAIT_MS = 1500;

export { Oops as ErrorBoundary } from '@/ui/oops';

export default function RootLayout() {
  const [fonts] = useFonts({ Newsreader_400Regular, Newsreader_400Regular_Italic, Newsreader_500Medium, Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold });
  const [hydrated, setHydrated] = useState(useApp.persist.hasHydrated());
  const [checked, setChecked] = useState(false);
  const where = useApp((s) => zone(s));
  // Where anyone who asks for a screen outside their zone is sent instead: the one screen that is theirs,
  // by its route name so it replaces the closed screen in the same render.
  const home = useApp((s) => gate(s)).slice(1);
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
  // It also waits for the first real screen: "/" only forwards to it, and would show as an empty page.
  const landed = usePathname() !== '/';
  useEffect(() => {
    if (!ready) return;
    const lift = setTimeout(() => { SplashScreen.hideAsync().catch(() => {}); }, landed ? 80 : FIRST_SCREEN_WAIT_MS);
    return () => clearTimeout(lift);
  }, [ready, landed]);
  if (!ready) return <View style={{ flex: 1, backgroundColor: C.night }} />;

  // Every route belongs to exactly one zone. A route outside the current zone does not exist for the
  // navigator, so deep links, notifications and the back stack all land on the screen that belongs to the person's zone.
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.night }}>
      <SafeAreaProvider>
        {/* iPhone takes the clock's colour from each screen's options below; Android takes it from here. */}
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, animation: 'fade', statusBarStyle: 'dark', contentStyle: { backgroundColor: C.night } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="+not-found" />
          <Stack.Protected guard={where === 'onboarding'} redirectTo={home}>
            <Stack.Screen name="welcome" options={{ statusBarStyle: 'light' }} />
            <Stack.Screen name="referral" />
            <Stack.Screen name="quiz" />
            <Stack.Screen name="building" options={{ gestureEnabled: false }} />
          </Stack.Protected>
          <Stack.Protected guard={where === 'paywall'} redirectTo={home}>
            <Stack.Screen name="paywall" options={{ gestureEnabled: false, statusBarStyle: 'light' }} />
          </Stack.Protected>
          <Stack.Protected guard={where === 'app'} redirectTo={home}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="story/[id]" options={{ animation: 'slide_from_bottom', statusBarStyle: 'light' }} />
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
        <CareSheet />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
