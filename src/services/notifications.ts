import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { DayTime } from '@/logic/time';

// A reminder that lands while Evera is open still shows, quietly.
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

export async function askForNotifications(): Promise<boolean> {
  try {
    const res = await Notifications.requestPermissionsAsync();
    return !!res.granted;
  } catch {
    return false;
  }
}

/** The daily nudge goes out at the time they picked; `at` is null for someone who asked for none. */
export async function scheduleReminders(name?: string, at: DayTime | null = { hour: 8, minute: 30 }) {
  try {
    if (!at) return await cancelReminders();
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    await Notifications.scheduleNotificationAsync({
      content: { title: name ? `Good to see you, ${name}` : 'A moment for you', body: 'Today’s memory is ready when you are.' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: at.hour, minute: at.minute },
    });
  } catch {}
}

export async function cancelReminders() {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {}
}
