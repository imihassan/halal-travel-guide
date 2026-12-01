import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import 'react-native-reanimated';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { AuthProvider } from '@/lib/auth';
import { LocationProvider } from '@/lib/location';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = { anchor: '(tabs)' };

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);
  const scheme = useColorScheme();
  const c = Colors[scheme];
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, primary: c.tint, background: c.background, card: c.card, text: c.text, border: c.border } }}>
      <AuthProvider>
        <LocationProvider>
          <Stack screenOptions={{ headerBackTitle: 'Back', headerShadowVisible: false }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="place/[id]" options={{ title: '' }} />
            <Stack.Screen name="contribute" options={{ presentation: 'modal', title: 'Contribute' }} />
            <Stack.Screen name="add-place" options={{ presentation: 'modal', title: 'Add a place' }} />
            <Stack.Screen name="sign-in" options={{ presentation: 'modal', title: 'Sign in' }} />
          </Stack>
        </LocationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
