import { Link, Stack } from 'expo-router';
import { Muted, Screen, T, useTheme } from '@/components/ui';

export default function NotFoundScreen() {
  const t = useTheme();
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Not found' }} />
      <T size={20} weight="700">This page doesn't exist.</T>
      <Link href="/">
        <T color={t.tint} weight="600">Go to halal food near you</T>
      </Link>
      <Muted>If you followed a link, the place may have been removed.</Muted>
    </Screen>
  );
}
