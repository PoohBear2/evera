import * as Notifications from 'expo-notifications';

import { DayTime } from '@/logic/time';

export async function askForNotifications(): Promise<boolean> {
  try {
    const res = await Notifications.requestPermissionsAsync();
    return !!res.granted;
  } catch {
    return false;
  }
}

/** The daily nudge goes out at the time picked in onboarding; `at` is null for someone who asked for none. */
export async function scheduleReminders(name?: string, at: DayTime | null = { hour: 8, minute: 30 }) {
  try {
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (at) {
      await Notifications.scheduleNotificationAsync({
        content: { title: 'Evera', body: `${name ? `${name}, t` : 'T'}oday's memory from your future is ready.` },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: at.hour, minute: at.minute },
      });
    }
  } catch {}
}
