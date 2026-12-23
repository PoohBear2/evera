import * as Apple from 'expo-apple-authentication';

import { useApp } from '@/store/app';

export async function signInWithApple(): Promise<{ ok: boolean; reason?: string }> {
  try {
    if (await Apple.isAvailableAsync()) {
      const cred = await Apple.signInAsync({ requestedScopes: [Apple.AppleAuthenticationScope.FULL_NAME, Apple.AppleAuthenticationScope.EMAIL] });
      useApp.getState().setSignedIn(cred.user);
      return { ok: true };
    }
  } catch (e: any) {
    if (e?.code === 'ERR_REQUEST_CANCELED') return { ok: false, reason: 'canceled' };
    if (!__DEV__) return { ok: false, reason: 'failed' };
  }
  if (__DEV__) {
    // Simulators and Expo Go often cannot complete Apple sign-in, so development builds use a local account.
    useApp.getState().setSignedIn('dev-local-account');
    return { ok: true };
  }
  return { ok: false, reason: 'unavailable' };
}

export const signOut = () => useApp.getState().setSignedIn(null);
