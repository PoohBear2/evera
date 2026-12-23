import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView } from 'react-native';

import legal from '@/content/legal.json';
import { Header, Screen, Txt } from '@/ui/kit';

const DOCS: Record<string, { title: string; body: string[] }> = { privacy: legal.privacy, terms: legal.terms };

export default function Legal() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const d = DOCS[doc ?? ''] ?? DOCS.terms;
  return (
    <Screen>
      <Header title={d.title} onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ paddingVertical: 20, gap: 16 }}>
        {d.body.map((p) => <Txt key={p} style={{ lineHeight: 25 }}>{p}</Txt>)}
      </ScrollView>
    </Screen>
  );
}
