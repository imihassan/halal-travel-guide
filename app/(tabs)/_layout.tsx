import { Tabs } from 'expo-router';
import { Icon, useTheme } from '@/components/ui';
import { useClientOnlyValue } from '@/components/useClientOnlyValue';

export default function TabLayout() {
  const t = useTheme();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: t.tint,
        tabBarInactiveTintColor: t.tabIconDefault,
        tabBarStyle: { backgroundColor: t.card, borderTopColor: t.border },
        headerStyle: { backgroundColor: t.background },
        headerTitleStyle: { color: t.text, fontWeight: '700' },
        headerShadowVisible: false,
        // Disable the static render of the header on web to prevent a hydration error.
        headerShown: useClientOnlyValue(false, true),
      }}>
      <Tabs.Screen name="index" options={{ title: 'Halal food', tabBarLabel: 'Food', tabBarIcon: ({ color }) => <Icon name="food" color={color as string} /> }} />
      <Tabs.Screen name="prayer" options={{ title: 'Prayer times', tabBarLabel: 'Prayer', tabBarIcon: ({ color }) => <Icon name="prayer" color={color as string} /> }} />
      <Tabs.Screen name="mosques" options={{ title: 'Mosques & prayer rooms', tabBarLabel: 'Mosques', tabBarIcon: ({ color }) => <Icon name="mosque" color={color as string} /> }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarLabel: 'Account', tabBarIcon: ({ color }) => <Icon name="person" color={color as string} /> }} />
    </Tabs>
  );
}
