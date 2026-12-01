import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { Button, Divider, Field, Muted, Notice, Screen, Segmented, T } from '@/components/ui';
import { backend } from '@/lib/backend';

export default function SignIn() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: 'info' | 'warn'; text: string } | null>(null);

  const done = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const run = async (id: string, fn: () => Promise<unknown>) => {
    setMsg(null);
    setBusy(id);
    try {
      await fn();
    } catch (e: any) {
      setMsg({ tone: 'warn', text: e?.message ?? 'Sign-in failed. Please try again.' });
    } finally {
      setBusy(null);
    }
  };

  const emailSubmit = () =>
    run('email', async () => {
      if (!email.includes('@')) throw new Error('Please enter your email address.');
      if (password.length < 8) throw new Error('Password needs at least 8 characters.');
      if (mode === 'in') {
        await backend.signInWithEmail(email.trim(), password);
        done();
      } else {
        const r = await backend.signUpWithEmail(email.trim(), password, name.trim());
        if (r.needsConfirmation) setMsg({ tone: 'info', text: 'Check your email and tap the link to finish creating your account.' });
        else done();
      }
    });

  const provider = (p: 'google' | 'apple') =>
    run(p, async () => {
      await backend.signInWithProvider(p);
      if (Platform.OS !== 'web' || backend.mode === 'local') done();
    });

  return (
    <Screen>
      <T size={24} weight="800">Sign in</T>
      <Muted>Browsing is free without an account. Sign in to review, confirm halal status, add places and save favourites.</Muted>
      {backend.mode === 'local' ? (
        <Notice>Demo mode: no real account is created and everything stays on this device.</Notice>
      ) : null}
      <View style={{ gap: 10 }}>
        <Button title="Continue with Apple" kind="ghost" onPress={() => provider('apple')} busy={busy === 'apple'} />
        <Button title="Continue with Google" kind="ghost" onPress={() => provider('google')} busy={busy === 'google'} />
      </View>
      <Divider />
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { value: 'in', label: 'I have an account' },
          { value: 'up', label: 'Create account' },
        ]}
      />
      {mode === 'up' ? <Field label="Your name" value={name} onChangeText={setName} placeholder="Shown with your reviews" /> : null}
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'in' ? 'password' : 'new-password'} />
      {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
      <Button title={mode === 'in' ? 'Sign in' : 'Create account'} onPress={emailSubmit} busy={busy === 'email'} />
    </Screen>
  );
}
