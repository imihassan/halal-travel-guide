import { useEffect, useMemo, useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import QiblaCompass from '@/components/QiblaCompass';
import { Button, Card, Chip, H, Icon, Muted, Notice, Row, Screen, T, useTheme } from '@/components/ui';
import { useLocation } from '@/lib/location';
import {
  formatCountdown,
  formatTime,
  hijriDate,
  METHODS,
  nextPrayer,
  PRAYER_LABEL,
  PRAYERS,
  prayerTimes,
  qiblaBearing,
  type MethodKey,
  type PrayerName,
  type PrayerSettings,
} from '@/lib/prayer';
import { cancelAdhanReminders, REMINDERS_SUPPORTED, scheduleAdhanReminders } from '@/lib/reminders';
import { useSetting } from '@/lib/settings';

const DEFAULT_REMINDERS: Record<PrayerName, boolean> = {
  fajr: true,
  sunrise: false,
  dhuhr: true,
  asr: true,
  maghrib: true,
  isha: true,
};

export default function PrayerScreen() {
  const t = useTheme();
  const loc = useLocation();
  // Prayer times use where you are; if you picked another city, use that city.
  const here = loc.status === 'manual' || !loc.device ? loc.center : loc.device;
  const [settings, setSettings] = useSetting<PrayerSettings>('prayer', { method: 'auto', madhab: 'auto' });
  const [remindersOn, setRemindersOn] = useSetting('remindersOn', false);
  const [which, setWhich] = useSetting('reminders', DEFAULT_REMINDERS);
  const [dayOffset, setDayOffset] = useState(0);
  const [now, setNow] = useState(new Date());
  const [showSettings, setShowSettings] = useState(false);
  const [reminderMsg, setReminderMsg] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const date = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + dayOffset);
    return d;
  }, [dayOffset]);
  const today = prayerTimes(here, date, settings, loc.countryCode);
  const next = nextPrayer(here, settings, loc.countryCode, now);
  const bearing = qiblaBearing(here);

  // Keep reminders in sync with location and settings.
  useEffect(() => {
    if (!REMINDERS_SUPPORTED) return;
    if (remindersOn) scheduleAdhanReminders(here, settings, which, loc.countryCode).then((ok) => !ok && setReminderMsg('Notifications are blocked. Allow them in your phone settings.'));
    else cancelAdhanReminders();
  }, [remindersOn, here.lat, here.lon, settings.method, settings.madhab, JSON.stringify(which), loc.countryCode]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Screen>
      <View style={{ backgroundColor: t.tint, borderRadius: 18, padding: 20, gap: 4 }}>
        <T color={t.onTint} size={14}>{loc.label} · {hijriDate()}</T>
        <T color={t.onTint} size={34} weight="800">{PRAYER_LABEL[next.name]} {formatTime(next.at)}</T>
        <T color={t.onTint} size={16}>in {formatCountdown(next.at.getTime() - now.getTime())}</T>
      </View>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <H size={18}>{dayOffset === 0 ? 'Today' : dayOffset === 1 ? 'Tomorrow' : date.toLocaleDateString()}</H>
          <Row>
            <Chip label="Today" active={dayOffset === 0} onPress={() => setDayOffset(0)} />
            <Chip label="Tomorrow" active={dayOffset === 1} onPress={() => setDayOffset(1)} />
          </Row>
        </Row>
        {PRAYERS.map((p) => {
          const isNext = dayOffset === 0 && p === next.name && next.at.toDateString() === date.toDateString();
          return (
            <Row key={p} style={{ justifyContent: 'space-between', paddingVertical: 8, paddingHorizontal: 8, borderRadius: 10, backgroundColor: isNext ? t.tintSoft : 'transparent', flexWrap: 'nowrap' }}>
              <T size={17} weight={isNext ? '700' : '500'} color={p === 'sunrise' ? t.muted : t.text}>{PRAYER_LABEL[p]}</T>
              <Row gap={14} style={{ flexWrap: 'nowrap' }}>
                <T size={17} weight={isNext ? '700' : '500'} style={{ fontVariant: ['tabular-nums'] }}>{formatTime(today.times[p])}</T>
                {REMINDERS_SUPPORTED && remindersOn ? (
                  <Pressable onPress={() => setWhich({ ...which, [p]: !which[p] })} accessibilityLabel={`Reminder for ${PRAYER_LABEL[p]}`} hitSlop={8}>
                    <Icon name="bell" size={18} color={which[p] ? t.tint : t.border} />
                  </Pressable>
                ) : null}
              </Row>
            </Row>
          );
        })}
        <Muted size={13}>
          {METHODS[today.method as MethodKey]} · Asr {today.madhab === 'hanafi' ? 'Hanafi' : 'Standard (Shafi, Maliki, Hanbali)'}. Times are worked out on your device and shown in your phone's time zone.
        </Muted>
        <Button title={showSettings ? 'Hide calculation settings' : 'Calculation settings'} kind="ghost" onPress={() => setShowSettings((s) => !s)} />
        {showSettings ? (
          <View style={{ gap: 10 }}>
            <T weight="600">Method</T>
            <Row>
              {(Object.keys(METHODS) as MethodKey[]).map((m) => (
                <Chip key={m} label={METHODS[m]} active={settings.method === m} onPress={() => setSettings({ ...settings, method: m })} />
              ))}
            </Row>
            <T weight="600">Asr time</T>
            <Row>
              <Chip label="Automatic" active={settings.madhab === 'auto'} onPress={() => setSettings({ ...settings, madhab: 'auto' })} />
              <Chip label="Standard" active={settings.madhab === 'shafi'} onPress={() => setSettings({ ...settings, madhab: 'shafi' })} />
              <Chip label="Hanafi" active={settings.madhab === 'hanafi'} onPress={() => setSettings({ ...settings, madhab: 'hanafi' })} />
            </Row>
            <Muted size={13}>Check with your local mosque: some use their own timetable.</Muted>
          </View>
        ) : null}
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
          <View style={{ flex: 1 }}>
            <H size={18}>Adhan reminders</H>
            <Muted size={13}>{REMINDERS_SUPPORTED ? 'A notification at each prayer time, even when the app is closed.' : 'Reminders work in the Android and iPhone apps.'}</Muted>
          </View>
          <Switch value={REMINDERS_SUPPORTED && remindersOn} disabled={!REMINDERS_SUPPORTED} onValueChange={setRemindersOn} trackColor={{ true: t.tint }} />
        </Row>
        {reminderMsg ? <Notice tone="warn">{reminderMsg}</Notice> : null}
      </Card>

      <Card style={{ alignItems: 'stretch' }}>
        <H size={18}>Qibla</H>
        <QiblaCompass bearing={bearing} />
      </Card>
    </Screen>
  );
}
