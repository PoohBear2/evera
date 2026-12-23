import { Redirect } from 'expo-router';

import { gate, useApp } from '@/store/app';

export default function Index() {
  const stage = useApp((s) => s.stage);
  const entitled = useApp((s) => s.entitled);
  return <Redirect href={gate({ stage, entitled }) as any} />;
}
