import { Linking, View } from 'react-native';
import { create } from 'zustand';

import { Care, careFor } from '@/logic/care';

import { Button, Sheet, Txt } from './kit';
import { C } from './theme';

const useCare = create<{ care: Care | null }>(() => ({ care: null }));

/**
 * Checks what someone wrote before anything is made from it. True means Evera has stepped in with
 * something more important than a story, and whatever was about to happen should not.
 */
export function needsCare(...texts: (string | undefined)[]): boolean {
  const care = texts.map(careFor).find(Boolean) ?? null;
  if (care) useCare.setState({ care });
  return !!care;
}

/** The same check from inside a sheet: that sheet closes first, because a phone shows only one at a time. */
export function needsCareIn(close: () => void, ...texts: (string | undefined)[]): boolean {
  const care = texts.map(careFor).find(Boolean) ?? null;
  if (!care) return false;
  close();
  setTimeout(() => useCare.setState({ care }), 450);
  return true;
}

export function CareSheet() {
  const care = useCare((s) => s.care);
  const close = () => useCare.setState({ care: null });
  const go = (url: string) => { Linking.openURL(url).catch(() => {}); };
  return (
    <Sheet visible={!!care} onClose={close} title={care === 'gentle' ? 'Let’s try another wish' : 'I’m so glad you told me'} testID="care-sheet">
      {care === 'gentle' ? (
        <View>
          <Txt style={{ color: C.inkMuted }}>What would bring you some peace today?</Txt>
          <Button testID="care-close" kind="dark" label="Okay" onPress={close} style={{ marginTop: 20 }} />
        </View>
      ) : (
        <View>
          <Txt style={{ color: C.inkMuted }}>You matter, and you don’t have to hold this alone. Someone is there to talk, right now, any time of day.</Txt>
          <Button testID="care-call" kind="dark" icon="call" label="Call 988 (US and Canada)" onPress={() => go('tel:988')} style={{ marginTop: 20 }} />
          <Button testID="care-find" kind="glass" label="Find a helpline near me" onPress={() => go('https://findahelpline.com')} style={{ marginTop: 10 }} />
          <Txt v="small" style={{ textAlign: 'center', marginTop: 14 }}>In immediate danger? Please call your local emergency number.</Txt>
        </View>
      )}
    </Sheet>
  );
}
