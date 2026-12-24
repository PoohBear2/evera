import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { restorePurchases } from '@/services/purchases';
import { scheduleReminders } from '@/services/notifications';
import { useApp } from '@/store/app';
import { goHome } from '@/ui/hooks';
import { Button, Txt } from '@/ui/kit';
import { Scene } from '@/ui/scene';
import { C } from '@/ui/theme';

const DEEP = '#381A33';

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const [restoring, setRestoring] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const rise = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(rise, { toValue: 1, duration: 2200, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [rise]);

  const restore = async () => {
    setRestoring(true);
    setNote(null);
    const res = await restorePurchases();
    setRestoring(false);
    if (res.ok) {
      scheduleReminders(useApp.getState().answers.name, useApp.getState().reminder);
      return goHome();
    }
    setNote(res.reason === 'unavailable' ? 'The App Store isn’t answering. Try once more.' : 'No purchase found. Start fresh, I’m right here.');
  };
  const link = { color: C.onArt, textDecorationLine: 'underline' } as const;
  return (
    <View style={{ flex: 1, backgroundColor: DEEP }}>
      <StatusBar style="light" />
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: rise.interpolate({ inputRange: [0, 1], outputRange: [1.09, 1] }) }] }]}>
        <Scene photo="peace-1" />
      </Animated.View>
      <LinearGradient pointerEvents="none" colors={[`${DEEP}59`, `${DEEP}00`, `${DEEP}00`, `${DEEP}F2`]} locations={[0, 0.3, 0.56, 0.9]} style={StyleSheet.absoluteFill} />
      <View style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', paddingTop: insets.top + 34, paddingBottom: insets.bottom + 14, paddingHorizontal: 24 }}>
        <Animated.View style={{ flex: 1, alignItems: 'center', opacity: rise }}>
          <Txt v="display" testID="wordmark" style={{ color: C.onArt }}>Evera</Txt>
          <Txt style={{ color: C.onArt, fontSize: 18, lineHeight: 25 }}>Remember your future</Txt>
        </Animated.View>
        {note ? <Txt testID="welcome-note" style={{ textAlign: 'center', color: C.onArt, marginBottom: 14 }}>{note}</Txt> : null}
        <Button testID="welcome-continue" label="Begin" onPress={() => { useApp.getState().setStage('referral'); router.replace('/referral'); }} style={{ backgroundColor: C.onArt }} textColor={C.fill} />
        <Button testID="welcome-restore" kind="ghost" label={restoring ? 'Restoring' : 'Restore purchase'} onPress={restore} textColor={C.onArt} style={{ marginTop: 6 }} />
        <Txt v="small" style={{ textAlign: 'center', marginTop: 8, color: C.onArtMuted }}>
          By continuing you agree to our{' '}
          <Txt v="small" testID="welcome-terms" accessibilityRole="link" style={link} onPress={() => router.push('/legal/terms')}>Terms</Txt> and{' '}
          <Txt v="small" testID="welcome-privacy" accessibilityRole="link" style={link} onPress={() => router.push('/legal/privacy')}>Privacy Policy</Txt>
        </Txt>
      </View>
    </View>
  );
}
