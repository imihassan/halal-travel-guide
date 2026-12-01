import type { PrayerName, PrayerSettings } from './prayer';
import type { LatLon } from './types';

/** Browsers cannot schedule notifications while closed; reminders are a phone-app feature. */
export const REMINDERS_SUPPORTED = false;

export async function scheduleAdhanReminders(
  _p: LatLon,
  _s: PrayerSettings,
  _e: Record<PrayerName, boolean>,
  _c?: string,
): Promise<boolean> {
  return false;
}
export async function cancelAdhanReminders() {}
