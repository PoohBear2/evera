import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';

import legal from '@/content/legal.json';
import { Header, Screen, Txt } from '@/ui/kit';
import { C, F } from '@/ui/theme';

type Doc = { title: string; body: { h: string; t: string }[] };
const DOCS: Record<string, Doc> = { privacy: legal.privacy, terms: legal.terms };

export default function Legal() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const d = DOCS[doc ?? ''] ?? DOCS.terms;
  return (
    <Screen>
      <Header title={d.title} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 14, paddingBottom: 40, gap: 22 }}>
        {d.body.map((p) => (
          <View key={p.h}>
            <Txt accessibilityRole="header" style={{ fontFamily: F.serif, fontSize: 20, lineHeight: 27 }}>{p.h}</Txt>
            <Txt style={{ marginTop: 5, color: C.inkMuted, lineHeight: 25 }}>{p.t}</Txt>
          </View>
        ))}
        <Txt v="small">Updated {legal.updated}</Txt>
      </ScrollView>
    </Screen>
  );
}
