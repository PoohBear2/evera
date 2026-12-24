import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';
import { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { gate, useApp } from '@/store/app';
import { Txt } from '@/ui/kit';
import { C, F } from '@/ui/theme';

const ICONS: Record<string, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap, string]> = {
  index: ['home-outline', 'home', 'Home'],
  library: ['bookmark-outline', 'bookmark', 'Library'],
  daily: ['sunny-outline', 'sunny', 'Daily'],
  profile: ['person-outline', 'person', 'You'],
};

/** Sits under the content rather than floating over it, so nothing on a screen is ever hidden behind it. */
function Bar({ state, navigateToTab }: { state: { index: number; routes: { key: string; name: string }[] }; navigateToTab: (routeKey: string) => void }) {
  const insets = useSafeAreaInsets();
  // Android lifts the whole screen above the keyboard; the tabs step aside so there is room for the words.
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subs = [Keyboard.addListener('keyboardDidShow', () => setTyping(true)), Keyboard.addListener('keyboardDidHide', () => setTyping(false))];
    return () => subs.forEach((x) => x.remove());
  }, []);
  if (typing) return null;
  return (
    <View style={{ backgroundColor: C.paper, borderTopWidth: 1, borderTopColor: C.line, paddingBottom: Math.max(insets.bottom - 6, 6) }}>
      <View style={{ flexDirection: 'row', width: '100%', maxWidth: 560, alignSelf: 'center', paddingTop: 6 }}>
        {state.routes.map((r, i) => {
          const focused = state.index === i;
          const icon = ICONS[r.name];
          if (!icon) return null;
          return (
            <Pressable key={r.key} testID={`tab-${r.name}`} accessibilityRole="tab" accessibilityLabel={icon[2]} accessibilityState={{ selected: focused }}
              onPress={() => navigateToTab(r.key)} style={{ flex: 1, height: 50, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
              <Ionicons name={focused ? icon[1] : icon[0]} size={22} color={focused ? C.fill : C.faint} />
              <Txt style={{ fontFamily: focused ? F.bold : F.medium, fontSize: 11, lineHeight: 14, color: focused ? C.fill : C.muted }}>{icon[2]}</Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const stage = useApp((s) => s.stage);
  const entitled = useApp((s) => s.entitled);
  const where = gate({ stage, entitled });
  if (where !== '/(tabs)') return <Redirect href={where as any} />;
  return (
    <Tabs tabBar={(p) => <Bar {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.night } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="library" />
      <Tabs.Screen name="daily" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
