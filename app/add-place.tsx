import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { HalalDetailsForm } from '@/components/HalalDetailsForm';
import PlacesMap from '@/components/PlacesMap';
import { emptySource, SourceForm, validateSource } from '@/components/SourceForm';
import { Button, Card, Field, H, Muted, Notice, Screen, Segmented, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { backend } from '@/lib/backend';
import { useLocation } from '@/lib/location';
import { encodeKey, remember } from '@/lib/store';
import type { HalalDetails, LatLon, PlaceKind } from '@/lib/types';

export default function AddPlace() {
  const params = useLocalSearchParams<{ kind?: string }>();
  const { user } = useAuth();
  const loc = useLocation();
  const [kind, setKind] = useState<PlaceKind>(params.kind === 'mosques' ? 'mosque' : 'restaurant');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [cuisine, setCuisine] = useState('');
  const [point, setPoint] = useState<LatLon>(loc.device ?? loc.center);
  const [details, setDetails] = useState<HalalDetails>({ level: 'fully_halal', halalMeats: [], alcoholServed: null, porkServed: null });
  const [muslimOwned, setMuslimOwned] = useState<boolean | null>(null);
  const [withSource, setWithSource] = useState<'none' | 'yes'>('none');
  const [source, setSource] = useState(emptySource());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isFood = kind !== 'mosque' && kind !== 'prayer_room';

  if (!user)
    return (
      <Screen>
        <Notice>Please sign in to add a place. It only takes a moment.</Notice>
        <Button title="Sign in" onPress={() => router.replace('/sign-in')} />
      </Screen>
    );

  const submit = async () => {
    setError(null);
    if (!name.trim()) return setError('Please enter the name.');
    if (isFood && withSource === 'yes') {
      const v = validateSource(source);
      if (v) return setError(v);
    }
    setBusy(true);
    try {
      const place = await backend.addPlace({
        kind,
        name: name.trim(),
        lat: point.lat,
        lon: point.lon,
        address: address || undefined,
        cuisine: cuisine || undefined,
        muslimOwned: isFood ? muslimOwned : null,
        details: isFood ? details : { level: 'unknown', halalMeats: [], alcoholServed: null, porkServed: null },
        source: isFood && withSource === 'yes' ? source : null,
      });
      remember([place]);
      router.replace(`/place/${encodeKey(place.key)}`);
    } catch (e: any) {
      setError(e?.message ?? 'Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <T size={22} weight="800">Add a place</T>
      <Muted>Know a halal spot or prayer room that is missing? Add it for other travellers.</Muted>
      <Card>
        <H size={17}>What is it?</H>
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { value: 'restaurant', label: 'Restaurant' },
            { value: 'fast_food', label: 'Takeaway' },
            { value: 'cafe', label: 'Café' },
            { value: 'butcher', label: 'Butcher' },
            { value: 'shop', label: 'Shop' },
            { value: 'mosque', label: 'Mosque' },
            { value: 'prayer_room', label: 'Prayer room' },
          ]}
        />
        <Field label="Name" value={name} onChangeText={setName} placeholder={isFood ? 'e.g. Bismillah Grill' : 'e.g. East London Mosque'} />
        <Field label="Address (optional)" value={address} onChangeText={setAddress} />
        {isFood ? <Field label="Cuisine (optional)" value={cuisine} onChangeText={setCuisine} placeholder="Turkish, Pakistani, burgers…" /> : null}
      </Card>
      <Card>
        <H size={17}>Where is it?</H>
        <Muted size={13}>Tap the map on the exact spot.</Muted>
        <View style={{ height: 260, borderRadius: 12, overflow: 'hidden' }}>
          <PlacesMap center={point} markers={[{ key: 'new', lat: point.lat, lon: point.lon, title: name || 'New place', color: '#c0392b' }]} onPick={setPoint} zoom={16} />
        </View>
      </Card>
      {isFood ? (
        <>
          <Card>
            <H size={17}>What's halal here</H>
            <HalalDetailsForm value={details} onChange={setDetails} muslimOwned={muslimOwned} onMuslimOwned={setMuslimOwned} />
          </Card>
          <Card>
            <H size={17}>Halal certificate</H>
            <Segmented
              value={withSource}
              onChange={setWithSource}
              options={[
                { value: 'none', label: "I don't have details" },
                { value: 'yes', label: 'Add certificate' },
              ]}
            />
            {withSource === 'yes' ? <SourceForm value={source} onChange={setSource} /> : null}
          </Card>
        </>
      ) : null}
      {error ? <Notice tone="warn">{error}</Notice> : null}
      <Button title="Add place" onPress={submit} busy={busy} />
    </Screen>
  );
}
