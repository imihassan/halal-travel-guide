import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button, Card, H, Icon, Muted, Notice, Row, Screen, T, TrustBadge, useTheme } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { backend } from '@/lib/backend';
import { trustOf, type Trust } from '@/lib/halal';
import { encodeKey, remember } from '@/lib/store';
import type { Place } from '@/lib/types';

const PREMIUM = ['Offline city guides for when you have no signal', 'Trip planner with halal food and prayer stops', 'No ads'];

export default function Account() {
  const t = useTheme();
  const { user, isPremium } = useAuth();
  const [saved, setSaved] = useState<Place[]>([]);

  useFocusEffect(
    useCallback(() => {
      if (user) backend.listSaved().then((s) => {
        remember(s);
        setSaved(s);
      }).catch(() => setSaved([]));
      else setSaved([]);
    }, [user]),
  );

  return (
    <Screen>
      {user ? (
        <Card>
          <Row style={{ flexWrap: 'nowrap' }}>
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: t.tintSoft, alignItems: 'center', justifyContent: 'center' }}>
              <T size={22} weight="800" color={t.tint}>{user.name.slice(0, 1).toUpperCase()}</T>
            </View>
            <View style={{ flex: 1 }}>
              <T size={18} weight="700">{user.name}</T>
              {user.email ? <Muted size={13}>{user.email}</Muted> : null}
              <Muted size={13}>{isPremium ? 'Premium member' : 'Free plan'}</Muted>
            </View>
          </Row>
          <Button title="Sign out" kind="ghost" onPress={() => backend.signOut()} />
        </Card>
      ) : (
        <Card>
          <H size={18}>Join the community</H>
          <Muted>Sign in with Apple, Google or email to review places, confirm halal status, add places and save favourites.</Muted>
          <Button title="Sign in or create account" onPress={() => router.push('/sign-in')} />
        </Card>
      )}

      <Card>
        <H size={18}>Saved places</H>
        {!user ? <Muted>Sign in to save places.</Muted> : saved.length === 0 ? <Muted>Tap Save on any place to keep it here.</Muted> : null}
        {saved.map((p) => (
          <Pressable key={p.key} onPress={() => router.push(`/place/${encodeKey(p.key)}`)} style={{ paddingVertical: 8, gap: 4 }}>
            <T weight="600">{p.name}</T>
            {p.kind !== 'mosque' && p.kind !== 'prayer_room' ? <TrustBadge trust={trustOf(p)} small /> : <Muted size={13}>Mosque / prayer room</Muted>}
          </Pressable>
        ))}
      </Card>

      <Card style={{ borderColor: t.accent }}>
        <Row gap={8}>
          <Icon name="premium" color={t.accent} />
          <H size={18}>Premium, coming soon</H>
        </Row>
        {PREMIUM.map((f) => (
          <T key={f} size={15}>• {f}</T>
        ))}
        <Muted size={13}>Everything you use today stays free.</Muted>
      </Card>

      <Card>
        <H size={18}>Where the information comes from</H>
        <T size={14}>Places come from OpenStreetMap (a map made by volunteers), plus searches on Google, Foursquare and Yelp, plus places added by owners and travellers. Each place shows who says it is halal:</T>
        {[
          ['certified', 'A halal certifier, with certificate number and expiry'],
          ['owner', 'The owner, with their certificate'],
          ['community', 'Travellers who visited and confirmed it'],
          ['listed', 'Found by searching "halal" on Google, Foursquare or Yelp (shown as "From Google" etc.)'],
          ['unverified', 'Tagged halal on OpenStreetMap by a volunteer'],
          ['possible', 'Name or cuisine suggests halal: ask before ordering'],
        ].map(([k, d]) => (
          <Row key={k} style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
            <View style={{ width: 150 }}><TrustBadge trust={k as Trust} small /></View>
            <T size={13} style={{ flex: 1 }}>{d}</T>
          </Row>
        ))}
        <Muted size={12}>Always check for yourself when in doubt.</Muted>
        <Muted size={12}>Map data © OpenStreetMap contributors.</Muted>
      </Card>
      {backend.mode === 'local' ? <Notice>Demo mode: accounts and contributions are kept on this device only.</Notice> : null}
    </Screen>
  );
}
