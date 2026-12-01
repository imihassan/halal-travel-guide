import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, View } from 'react-native';
import { Button, Card, Divider, H, Icon, Loading, Muted, Notice, Row, Screen, Stars, T, TrustBadge, useTheme } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { backend } from '@/lib/backend';
import { directionsUrl, distanceM, formatDistance } from '@/lib/geo';
import { certifierSite, isExpired, PROVIDERS, trustLabel, trustOf, trustSummary, whatIsHalal } from '@/lib/halal';
import { useLocation } from '@/lib/location';
import { fetchOsmPlace } from '@/lib/osm';
import { decodeKey, recall, updatePlace } from '@/lib/store';
import type { HalalSource, Place, PlaceExtras } from '@/lib/types';

const SOURCE_TITLE: Record<HalalSource['type'], string> = {
  certifier: 'Halal certificate',
  owner: 'Owner declaration',
  community: 'Community',
  import: 'Listing',
};

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });

export default function PlaceScreen() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const key = decodeKey(id);
  const loc = useLocation();
  const { user } = useAuth();
  const [place, setPlace] = useState<Place | null>(recall(key) ?? null);
  const [extras, setExtras] = useState<PlaceExtras | null>(null);
  const [saved, setSaved] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const refresh = useCallback(async () => {
    let base = recall(key) ?? (key.startsWith('osm/') ? await fetchOsmPlace(key).catch(() => null) : await backend.getPlace(key));
    if (!base) {
      setNotFound(true);
      return;
    }
    if (key.startsWith('osm/')) {
      const c = (await backend.getCommunity([key]).catch(() => ({})))[key as never] as any;
      if (c) {
        const imports = base.sources.filter((s) => s.type === 'import');
        base = { ...base, muslimOwned: c.muslimOwned ?? base.muslimOwned, details: c.details ?? base.details, sources: [...c.sources, ...imports], stats: c.stats };
      }
    } else {
      base = (await backend.getPlace(key)) ?? base;
    }
    updatePlace(base);
    setPlace(base);
    setExtras(await backend.getExtras(key).catch(() => ({ confirmations: [], reviews: [], photos: [], jummah: [] })));
    setSaved(await backend.isSaved(key).catch(() => false));
  }, [key]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  if (notFound) return <Screen><Notice>We couldn't find this place.</Notice></Screen>;
  if (!place) return <Screen><Loading /></Screen>;

  const isFood = place.kind !== 'mosque' && place.kind !== 'prayer_room';
  const go = (mode: string) => router.push({ pathname: '/contribute', params: { key: place.key, mode } });
  const needLogin = (fn: () => void) => () => (user ? fn() : router.push('/sign-in'));
  const trust = trustOf(place);
  const facts = whatIsHalal(place);

  return (
    <Screen>
      <Stack.Screen options={{ title: place.name }} />
      <View style={{ gap: 6 }}>
        <T size={26} weight="800">{place.name}</T>
        <Muted>
          {[place.cuisine, place.address, formatDistance(distanceM(loc.device ?? loc.center, place))].filter(Boolean).join(' · ')}
        </Muted>
        {place.stats?.reviewCount ? (
          <Row gap={6}>
            <Stars value={place.stats.rating ?? 0} size={16} />
            <Muted size={13}>{place.stats.rating?.toFixed(1)} from {place.stats.reviewCount} reviews</Muted>
          </Row>
        ) : null}
        <Row style={{ marginTop: 6 }}>
          <Button title="Directions" icon="place" onPress={() => Linking.openURL(directionsUrl(place))} />
          <Button
            title={saved ? 'Saved' : 'Save'}
            kind="secondary"
            icon={saved ? 'bookmark' : 'bookmarkOff'}
            onPress={needLogin(async () => {
              await backend.setSaved(place, !saved);
              setSaved(!saved);
            })}
          />
          {place.website ? <Button title="Website" kind="ghost" onPress={() => Linking.openURL(place.website!)} /> : null}
          {place.phone ? <Button title="Call" kind="ghost" onPress={() => Linking.openURL(`tel:${place.phone}`)} /> : null}
        </Row>
        {place.openingHours ? <Muted size={13}>Hours: {place.openingHours}</Muted> : null}
      </View>

      {isFood ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <H size={18}>Is it halal?</H>
            <TrustBadge trust={trust} label={trustLabel(place)} />
          </Row>
          <T>{trustSummary(place)}</T>
          {place.muslimOwned ? <T size={14}>Muslim-owned</T> : null}
          <Row>
            {facts.length ? facts.map((f) => (
              <View key={f} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: /Alcohol served|Pork/.test(f) ? t.accent + '26' : t.tintSoft }}>
                <T size={13} weight="600">{f}</T>
              </View>
            )) : <Muted size={13}>Nobody has said yet what exactly is halal here (all meat, chicken only, alcohol…).</Muted>}
          </Row>
          {place.details.note ? <Muted size={13}>{place.details.note}</Muted> : null}
          <Button title="Update what's halal" kind="ghost" onPress={needLogin(() => go('details'))} />
        </Card>
      ) : null}

      {isFood ? (
        <Card>
          <H size={18}>Who says it's halal</H>
          <Muted size={13}>Every claim is shown with where it came from, so you can decide for yourself.</Muted>
          {place.sources.length === 0 ? <Muted>No sources yet.</Muted> : null}
          {place.sources.map((s) => (
            <SourceItem key={s.id} s={s} />
          ))}
          {extras?.confirmations.slice(0, 5).map((c) => (
            <View key={c.id} style={{ gap: 2, paddingVertical: 6 }}>
              <Row gap={6}>
                <T size={15} weight="700" color={c.verdict === 'halal' ? '#3858c4' : t.danger}>
                  {c.verdict === 'halal' ? 'Confirmed halal' : c.verdict === 'changed' ? 'Says it is no longer halal' : 'Says it is not halal'}
                </T>
              </Row>
              <Muted size={13}>{c.userName} · {fmtDate(c.createdAt)}</Muted>
              {c.note ? <T size={14}>“{c.note}”</T> : null}
            </View>
          ))}
          <Divider />
          <Row>
            <Button title="I confirm it's halal" icon="verified" onPress={needLogin(() => go('confirm'))} />
            <Button title="Add certificate" kind="secondary" onPress={needLogin(() => go('source'))} />
          </Row>
        </Card>
      ) : (
        <Card>
          <H size={18}>Jummah</H>
          {place.serviceTimes ? <T size={14}>From OpenStreetMap: {place.serviceTimes}</T> : null}
          {extras?.jummah.length ? (
            extras.jummah.map((j) => (
              <View key={j.id} style={{ gap: 2 }}>
                <T weight="600">Khutbah {j.khutbah}{j.iqamah ? ` · Salah ${j.iqamah}` : ''}{j.language ? ` · ${j.language}` : ''}</T>
                <Muted size={13}>{j.note ? `${j.note} · ` : ''}updated {fmtDate(j.updatedAt)}</Muted>
              </View>
            ))
          ) : !place.serviceTimes ? (
            <Muted>No Jummah times yet. If you know them, please add them.</Muted>
          ) : null}
          <Button title="Add Jummah time" kind="secondary" onPress={needLogin(() => go('jummah'))} />
        </Card>
      )}

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <H size={18}>Photos</H>
          <Pressable onPress={needLogin(() => go('photo'))} hitSlop={8}>
            <Row gap={4}><Icon name="camera" size={16} color={t.tint} /><T color={t.tint} weight="600">Add</T></Row>
          </Pressable>
        </Row>
        {extras?.photos.length ? (
          <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
            {extras.photos.map((p) => (
              <Image key={p.id} source={{ uri: p.url }} style={{ width: 140, height: 140, borderRadius: 10, backgroundColor: t.border }} accessibilityLabel={p.caption ?? 'Photo'} />
            ))}
          </ScrollView>
        ) : (
          <Muted>No photos yet.</Muted>
        )}
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <H size={18}>Reviews</H>
          <Pressable onPress={needLogin(() => go('review'))} hitSlop={8}>
            <T color={t.tint} weight="600">Write a review</T>
          </Pressable>
        </Row>
        {extras === null ? <Loading /> : extras.reviews.length === 0 ? <Muted>No reviews yet. Be the first.</Muted> : null}
        {extras?.reviews.map((r) => (
          <View key={r.id} style={{ gap: 4, paddingVertical: 6 }}>
            <Row gap={8}>
              <Stars value={r.rating} />
              <Muted size={13}>{r.userName} · {fmtDate(r.createdAt)}</Muted>
            </Row>
            {r.body ? <T size={15}>{r.body}</T> : null}
          </View>
        ))}
      </Card>

      {place.sources.some((s) => PROVIDERS.includes(s.certifier ?? '')) ? (
        <Muted size={12}>
          Some details come from {[...new Set(place.sources.filter((s) => PROVIDERS.includes(s.certifier ?? '')).map((s) => s.certifier))].join(', ')}.
        </Muted>
      ) : null}
      {place.key.startsWith('osm/') ? (
        <Muted size={12}>
          Listing from OpenStreetMap. Wrong details? You can fix them for everyone at openstreetmap.org.
        </Muted>
      ) : null}
    </Screen>
  );
}

function SourceItem({ s }: { s: HalalSource }) {
  const t = useTheme();
  const expired = isExpired(s);
  return (
    <View style={{ gap: 3, paddingVertical: 6 }}>
      <Row gap={6}>
        {s.type === 'certifier' && !expired ? <Icon name="verified" size={16} color="#0f7b4a" /> : null}
        <T size={15} weight="700">
          {SOURCE_TITLE[s.type]}
          {s.certifier && s.type !== 'import' ? ` · ${s.certifier}` : ''}
          {s.type === 'import' ? ` · ${s.certifier}` : ''}
        </T>
      </Row>
      {s.certificateNumber ? <T size={14}>Certificate no. {s.certificateNumber}</T> : null}
      {s.validUntil ? (
        <T size={14} color={expired ? t.danger : t.text}>
          {expired ? 'Expired' : 'Valid until'} {fmtDate(s.validUntil)}
        </T>
      ) : null}
      {s.note ? <Muted size={13}>{s.note}</Muted> : null}
      {s.url ? (
        <Pressable onPress={() => Linking.openURL(s.url!)}>
          <T size={14} color={t.tint} weight="600">View on {s.certifier}</T>
        </Pressable>
      ) : null}
      {s.type === 'certifier' && certifierSite(s.certifier) ? (
        <Pressable onPress={() => Linking.openURL(certifierSite(s.certifier)!.url)}>
          <T size={14} color={t.tint} weight="600">Check with {certifierSite(s.certifier)!.name} directly</T>
        </Pressable>
      ) : null}
      {s.documentUrl ? (
        <Pressable onPress={() => Linking.openURL(s.documentUrl!)}>
          <T size={14} color={t.tint} weight="600">View certificate</T>
        </Pressable>
      ) : null}
      {s.type !== 'import' ? (
        <Muted size={12}>Added by {s.submittedBy ?? 'a user'} · {fmtDate(s.createdAt)} · not yet checked by a moderator</Muted>
      ) : null}
    </View>
  );
}
