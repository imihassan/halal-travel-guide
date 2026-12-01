import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, View } from 'react-native';
import { HalalDetailsForm } from '@/components/HalalDetailsForm';
import { emptySource, SourceForm, validateSource } from '@/components/SourceForm';
import { Button, Field, Muted, Notice, Screen, Segmented, Stars, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { backend } from '@/lib/backend';
import { recall } from '@/lib/store';
import type { Confirmation, HalalDetails } from '@/lib/types';

type Mode = 'confirm' | 'review' | 'source' | 'details' | 'jummah' | 'photo';
const TITLES: Record<Mode, string> = {
  confirm: 'Confirm halal status',
  review: 'Write a review',
  source: 'Add halal certificate',
  details: "What's halal here",
  jummah: 'Add Jummah time',
  photo: 'Add a photo',
};

export default function Contribute() {
  const { key, mode } = useLocalSearchParams<{ key: string; mode: Mode }>();
  const { user } = useAuth();
  const place = recall(key);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [verdict, setVerdict] = useState<Confirmation['verdict']>('halal');
  const [note, setNote] = useState('');
  const [rating, setRating] = useState(0);
  const [source, setSource] = useState(emptySource());
  const [details, setDetails] = useState<HalalDetails>(place?.details ?? { level: 'unknown', halalMeats: [], alcoholServed: null, porkServed: null });
  const [muslimOwned, setMuslimOwned] = useState<boolean | null>(place?.muslimOwned ?? null);
  const [khutbah, setKhutbah] = useState('');
  const [iqamah, setIqamah] = useState('');
  const [language, setLanguage] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);

  if (!place) return <Screen><Notice>Open this from a place page.</Notice></Screen>;
  if (!user)
    return (
      <Screen>
        <Notice>Please sign in to contribute. Browsing stays free without an account.</Notice>
        <Button title="Sign in" onPress={() => router.replace('/sign-in')} />
      </Screen>
    );

  const submit = async () => {
    setError(null);
    try {
      if (mode === 'review' && !rating) throw new Error('Please tap a star rating.');
      if (mode === 'source') {
        const v = validateSource(source);
        if (v) throw new Error(v);
      }
      if (mode === 'jummah' && !/^\d{1,2}:\d{2}$/.test(khutbah)) throw new Error('Please write the khutbah time like 13:15.');
      if (mode === 'photo' && !photo) throw new Error('Please choose a photo.');
      setBusy(true);
      if (mode === 'confirm') await backend.confirm(place, verdict, note);
      if (mode === 'review') await backend.addReview(place, rating, note);
      if (mode === 'source') await backend.addSource(place, source);
      if (mode === 'details') await backend.setDetails(place, details, muslimOwned);
      if (mode === 'jummah') await backend.addJummah(place, { khutbah, iqamah: iqamah || null, language: language || null, note: note || null });
      if (mode === 'photo') await backend.addPhoto(place, photo!, note);
      router.back();
    } catch (e: any) {
      setError(e?.message ?? 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: TITLES[mode] }} />
      <T size={22} weight="800">{place.name}</T>

      {mode === 'confirm' ? (
        <View style={{ gap: 14 }}>
          <Muted>Only confirm what you saw yourself, for example a certificate on the wall or staff telling you the meat is halal.</Muted>
          <Segmented
            value={verdict}
            onChange={setVerdict}
            options={[
              { value: 'halal', label: 'It is halal' },
              { value: 'not_halal', label: 'It is not halal' },
              { value: 'changed', label: 'No longer halal' },
            ]}
          />
          <Field label="How do you know? (optional)" value={note} onChangeText={setNote} placeholder="e.g. Saw HMC certificate at the counter, Nov 2026" multiline />
          <Muted size={13}>Your name and today's date will be shown with your confirmation.</Muted>
        </View>
      ) : null}

      {mode === 'review' ? (
        <View style={{ gap: 14 }}>
          <Stars value={rating} size={34} onChange={setRating} />
          <Field label="Your review" value={note} onChangeText={setNote} placeholder="Food, service, prayer space nearby…" multiline />
        </View>
      ) : null}

      {mode === 'source' ? <SourceForm value={source} onChange={setSource} /> : null}
      {mode === 'details' ? <HalalDetailsForm value={details} onChange={setDetails} muslimOwned={muslimOwned} onMuslimOwned={setMuslimOwned} /> : null}

      {mode === 'jummah' ? (
        <View style={{ gap: 14 }}>
          <Field label="Khutbah starts" value={khutbah} onChangeText={setKhutbah} placeholder="13:15" />
          <Field label="Salah / iqamah (optional)" value={iqamah} onChangeText={setIqamah} placeholder="13:45" />
          <Field label="Language (optional)" value={language} onChangeText={setLanguage} placeholder="English, Arabic" />
          <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="e.g. Second Jummah at 14:30 in winter" />
        </View>
      ) : null}

      {mode === 'photo' ? (
        <View style={{ gap: 14 }}>
          {photo ? <Image source={{ uri: photo }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 12 }} /> : null}
          <Button
            title={photo ? 'Choose another' : 'Choose photo'}
            kind="secondary"
            icon="camera"
            onPress={async () => {
              const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
              if (!r.canceled) setPhoto(r.assets[0].uri);
            }}
          />
          <Field label="Caption (optional)" value={note} onChangeText={setNote} />
        </View>
      ) : null}

      {error ? <Notice tone="warn">{error}</Notice> : null}
      <Button title="Submit" onPress={submit} busy={busy} />
      {backend.mode === 'local' ? <Muted size={12}>Demo mode: this is saved on this device only.</Muted> : null}
    </Screen>
  );
}
