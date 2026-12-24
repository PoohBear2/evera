import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { View } from 'react-native';

import { Button, Txt } from './kit';
import { C } from './theme';

/** If a screen ever fails to draw, people see this instead of the app closing on them. */
export function Oops({ retry }: ErrorBoundaryProps) {
  useEffect(() => { SplashScreen.hideAsync().catch(() => {}); }, []);
  return (
    <View testID="oops" style={{ flex: 1, justifyContent: 'center', padding: 28, backgroundColor: C.paper }}>
      <Txt v="title" style={{ textAlign: 'center' }}>Let’s take a breath.</Txt>
      <Txt style={{ textAlign: 'center', color: C.muted, marginTop: 8 }}>Something slipped. Your memories are safe.</Txt>
      <Button testID="oops-retry" label="Try again" onPress={() => { retry(); }} style={{ marginTop: 24 }} />
    </View>
  );
}
