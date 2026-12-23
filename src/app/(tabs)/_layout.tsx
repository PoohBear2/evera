import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { gate, useApp } from '@/store/app';
import { C } from '@/ui/theme';

const ICONS: Record<string, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap, string]> = {
  index: ['home-outline', 'home', 'Home'],
  library: ['heart-outline', 'heart', 'Library'],
  daily: ['happy-outline', 'happy', 'Daily'],
  profile: ['person-outline', 'person', 'Profile'],
};

function Bar({ state, navigateToTab }: { state: { index: number; routes: { key: string; name: string }[] }; navigateToTab: (routeKey: string) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom, 12) }}>
      <View style={{ marginHorizontal: 26, height: 64, borderRadius: 32, backgroundColor: 'rgba(255,255,255,0.86)', borderWidth: 1, borderColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', shadowColor: '#B58AA6', shadowOpacity: 0.22, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } }}>
        {state.routes.map((r, i) => {
          const focused = state.index === i;
          const icon = ICONS[r.name];
          if (!icon) return null;
          return (
            <Pressable key={r.key} testID={`tab-${r.name}`} accessibilityRole="tab" accessibilityLabel={icon[2]} accessibilityState={{ selected: focused }} hitSlop={8}
              onPress={() => navigateToTab(r.key)} style={{ width: 56, height: 48, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={focused ? icon[1] : icon[0]} size={24} color={focused ? C.fill : C.faint} />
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
