import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Easing, Pressable, View } from 'react-native';

import { restorePurchases } from '@/services/purchases';
import { useApp } from '@/store/app';
import { goHome } from '@/ui/hooks';
import { Button, Orb, Screen, Txt } from '@/ui/kit';
import { C, F } from '@/ui/theme';

const MEMORIES = [
  { date: 'June 2028', text: 'The keys are in my hand.', top: '4%', left: '4%', r: '-6deg' },
  { date: 'March 2027', text: 'He reached for me first.', top: '9%', left: '52%', r: '5deg' },
  { date: 'October 2027', text: 'Paid in full.', top: '25%', left: '60%', r: '-3deg' },
  { date: 'May 2029', text: 'I slept the whole night.', top: '27%', left: '-2%', r: '4deg' },
  { date: 'January 2028', text: 'They said yes.', top: '74%', left: '54%', r: '6deg' },
  { date: 'August 2027', text: 'I wore the dress.', top: '77%', left: '3%', r: '-5deg' },
];

function Drift({ children, delay, style }: { children: React.ReactNode; delay: number; style: any }) {
  const y = useRef(new Animated.Value(0)).current;
  const o = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(o, { toValue: 1, duration: 900, delay, useNativeDriver: true }).start();
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(y, { toValue: -8, duration: 3200 + delay, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(y, { toValue: 0, duration: 3200 + delay, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [delay, o, y]);
  return <Animated.View style={[style, { opacity: o, transform: [...(style.transform ?? []), { translateY: y }] }]}>{children}</Animated.View>;
}

export default function Welcome() {
  const setStage = useApp((s) => s.setStage);
  const [restoring, setRestoring] = useState(false);
  const restore = async () => {
    setRestoring(true);
    const res = await restorePurchases();
    setRestoring(false);
    if (res.ok) goHome();
    else Alert.alert('No purchase found', 'We could not find a subscription for this Apple ID. Tap Continue to get started.');
  };
  return (
    <Screen rose>
      <View style={{ flex: 1 }}>
        {MEMORIES.map((m, i) => (
          <Drift key={m.text} delay={i * 180} style={{ position: 'absolute', top: m.top, left: m.left, width: 168, transform: [{ rotate: m.r }] }}>
            <View style={{ backgroundColor: 'rgba(255,255,255,0.72)', borderRadius: 18, borderWidth: 1, borderColor: '#FFFFFF', padding: 14, paddingBottom: 16, shadowColor: '#B58AA6', shadowOpacity: 0.2, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } }}>
              <Txt v="label" style={{ color: C.inkMuted, fontSize: 9 }}>{m.date}</Txt>
              <Txt style={{ fontFamily: F.serifItalic, color: C.ink, fontSize: 16, lineHeight: 21, marginTop: 4 }}>{m.text}</Txt>
            </View>
          </Drift>
        ))}
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} pointerEvents="none">
          <Orb size={56} />
          <Txt v="display" testID="wordmark" style={{ marginTop: -6 }}>Evera</Txt>
          <Txt style={{ color: C.muted, marginTop: 6, fontSize: 17 }}>Remember your future</Txt>
        </View>
      </View>
      <Button testID="welcome-continue" label="Continue" onPress={() => { setStage('referral'); router.replace('/referral'); }} />
      <Pressable accessibilityRole="button" testID="welcome-restore" onPress={restore} style={{ paddingVertical: 14, alignItems: 'center' }}>
        <Txt style={{ fontFamily: F.medium, fontSize: 14 }}>{restoring ? 'Looking for your purchase…' : 'Already subscribed? Restore your purchase'}</Txt>
      </Pressable>
      <Txt v="small" style={{ textAlign: 'center', marginBottom: 4 }}>
        By tapping Continue you agree to our{' '}
        <Txt v="small" style={{ color: C.text, textDecorationLine: 'underline' }} onPress={() => router.push('/legal/terms')}>Terms</Txt> and{' '}
        <Txt v="small" style={{ color: C.text, textDecorationLine: 'underline' }} onPress={() => router.push('/legal/privacy')}>Privacy Policy</Txt>
      </Txt>
    </Screen>
  );
}
