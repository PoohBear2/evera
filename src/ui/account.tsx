import { View } from 'react-native';

import { manageSubscription } from '@/services/purchases';
import { useApp } from '@/store/app';

import { goHome } from './hooks';
import { Button, Txt } from './kit';
import { C } from './theme';

/** Asks once, then erases everything. Reached from Settings, and from the plan screen by anyone who signed in there. */
export function DeleteAccount({ onClose }: { onClose: () => void }) {
  return (
    <View>
      <Txt style={{ color: C.inkMuted }}>This erases your account, answers, memories, journal and photos for good. Your subscription is separate: cancel it in the App Store.</Txt>
      <Button testID="delete-yes" kind="dark" label="Delete everything" onPress={() => { onClose(); useApp.getState().reset(); goHome(); }} style={{ marginTop: 20, backgroundColor: C.rose }} />
      <Button testID="delete-manage" kind="ghost" label="Manage subscription" onPress={() => { onClose(); manageSubscription(); }} style={{ marginTop: 6 }} />
      <Button testID="delete-no" kind="ghost" label="Keep my account" onPress={onClose} />
    </View>
  );
}
