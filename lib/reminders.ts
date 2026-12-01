import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { PRAYER_LABEL, prayerTimes, type PrayerName, type PrayerSettings } from './prayer';
import type { LatLon } from './types';

export const REMINDERS_SUPPORTED = true;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Schedules adhan reminders for the next few days. Phones limit how many
 * notifications can be queued (iOS: 64), so we schedule 7 days and refresh
 * every time the app is opened.
 */
export async function scheduleAdhanReminders(
  p: LatLon,
  settings: PrayerSettings,
  enabled: Record<PrayerName, boolean>,
  countryCode?: string,
): Promise<boolean> {
  const perm = await Notifications.requestPermissionsAsync();
  if (!perm.granted) return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('adhan', {
      name: 'Adhan reminders',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    });
  }
  await Notifications.cancelAllScheduledNotificationsAsync();
  const now = new Date();
  for (let day = 0; day < 7; day++) {
    const date = new Date(now);
    date.setDate(now.getDate() + day);
    const { times } = prayerTimes(p, date, settings, countryCode);
    for (const name of Object.keys(times) as PrayerName[]) {
      if (!enabled[name] || times[name] <= now) continue;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `${PRAYER_LABEL[name]} ${name === 'sunrise' ? '' : 'prayer '}time`,
          body: name === 'sunrise' ? 'The sun is rising. Fajr time has ended.' : `It is time for ${PRAYER_LABEL[name]}.`,
          sound: 'default',
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: times[name], channelId: 'adhan' },
      });
    }
  }
  return true;
}

export async function cancelAdhanReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
