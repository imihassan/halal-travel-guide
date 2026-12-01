import { router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { DEFAULT_RADIUS_M } from '@/lib/config';
import { TRUST_COLOR, trustOf } from '@/lib/halal';
import { useLocation } from '@/lib/location';
import { encodeKey } from '@/lib/store';
import type { ProviderType } from '@/lib/providers';
import { usePlaces, type PlaceWithDistance } from '@/lib/usePlaces';
import LocationBar from './LocationBar';
import PlaceRow from './PlaceRow';
import PlacesMap from './PlacesMap';
import { Chip, Icon, Loading, Muted, Notice, Row, T, useTheme } from './ui';

export type Filter = { id: string; label: string; test: (p: PlaceWithDistance) => boolean };
export type Category = Filter & { providerType?: ProviderType; empty?: string };

const RADII = [2000, 5000, 10000, 25000];

export default function PlacesExplorer({
  kind,
  filters,
  categories,
  empty,
  filterHint,
  header,
  markerColor,
}: {
  kind: 'food' | 'mosques';
  filters: Filter[];
  /** Top-level choice, e.g. Restaurants or Meat shops. */
  categories?: Category[];
  empty: string;
  /** Shown when filters hide every place, to explain where that information comes from. */
  filterHint?: string;
  header?: ReactNode;
  markerColor?: (p: PlaceWithDistance) => string;
}) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const loc = useLocation();
  const [radius, setRadius] = useState(DEFAULT_RADIUS_M);
  const [categoryId, setCategoryId] = useState(categories?.[0]?.id);
  const category = categories?.find((c) => c.id === categoryId);
  const { places: all, loading, error, reload } = usePlaces(kind, loc.center, radius, category?.providerType);
  const places = useMemo(() => (category ? all.filter(category.test) : all), [all, category]);
  const [active, setActive] = useState<string[]>([]);
  const [view, setView] = useState<'map' | 'list'>('list');
  const [selected, setSelected] = useState<string | null>(null);

  const shown = useMemo(
    () => places.filter((p) => active.every((id) => filters.find((f) => f.id === id)?.test(p) ?? true)),
    [places, active, filters],
  );
  const counts = useMemo(
    () => Object.fromEntries(filters.map((f) => [f.id, places.filter(f.test).length])),
    [places, filters],
  );
  const markers = useMemo(
    () =>
      shown.filter((p) => !p.listOnly).map((p) => ({
        key: p.key,
        lat: p.lat,
        lon: p.lon,
        title: p.name,
        color: markerColor ? markerColor(p) : TRUST_COLOR[trustOf(p)],
      })),
    [shown, markerColor],
  );

  const open = (p: PlaceWithDistance) => router.push(`/place/${encodeKey(p.key)}`);
  const toggle = (id: string) => setActive((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));
  const selectedPlace = shown.find((p) => p.key === selected);

  const controls = (
    <View style={{ gap: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, backgroundColor: t.background }}>
      <LocationBar />
      {header}
      {categories ? (
        <View style={{ flexDirection: 'row', backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 3 }}>
          {categories.map((c) => (
            <Pressable
              key={c.id}
              onPress={() => setCategoryId(c.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: c.id === categoryId }}
              style={{ flex: 1, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: c.id === categoryId ? t.tint : 'transparent' }}>
              <T size={15} weight="600" color={c.id === categoryId ? t.onTint : t.text}>{c.label}</T>
            </Pressable>
          ))}
        </View>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {filters.map((f) => (
          <Chip
            key={f.id}
            label={loading ? f.label : `${f.label} (${counts[f.id] ?? 0})`}
            active={active.includes(f.id)}
            onPress={() => toggle(f.id)}
          />
        ))}
      </ScrollView>
      <Row style={{ justifyContent: 'space-between' }}>
        <Muted size={13}>
          {loading ? 'Loading…' : `${shown.length} ${shown.length === 1 ? 'place' : 'places'} within ${radius / 1000} km`}
        </Muted>
        <Row gap={6}>
          {RADII.map((r) => (
            <Pressable key={r} onPress={() => setRadius(r)} hitSlop={4}>
              <T size={13} weight={r === radius ? '700' : '400'} color={r === radius ? t.tint : t.muted}>{r / 1000} km</T>
            </Pressable>
          ))}
        </Row>
      </Row>
      {!wide ? (
        <Row>
          <Chip label="List" active={view === 'list'} onPress={() => setView('list')} />
          <Chip label="Map" active={view === 'map'} onPress={() => setView('map')} />
        </Row>
      ) : null}
      {error ? <Notice tone="warn">{error}</Notice> : null}
    </View>
  );

  const list = (
    <FlatList
      data={shown}
      keyExtractor={(p) => p.key}
      contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 10, paddingBottom: 96 }}
      refreshControl={<RefreshControl refreshing={loading && places.length > 0} onRefresh={reload} />}
      ListEmptyComponent={
        loading ? (
          <Loading label="Finding places nearby…" />
        ) : active.length && places.length ? (
          <View style={{ gap: 10 }}>
            <Notice>
              None of the {places.length} places here match {active.map((id) => filters.find((f) => f.id === id)?.label).join(' + ')} yet.
              {filterHint ? ` ${filterHint}` : ''}
            </Notice>
            <Pressable onPress={() => setActive([])} hitSlop={8}>
              <T color={t.tint} weight="600">Clear filters</T>
            </Pressable>
          </View>
        ) : (
          <Notice>{category?.empty ?? empty}</Notice>
        )
      }
      renderItem={({ item }) => (
        <PlaceRow place={item} selected={wide && item.key === selected} onPress={() => (wide ? setSelected(item.key) : open(item))} />
      )}
    />
  );

  const map = (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      <PlacesMap center={loc.center} markers={markers} selectedKey={selected} onSelect={setSelected} you={loc.device} zoom={radius > 10000 ? 11 : radius > 5000 ? 12 : 13} />
      {selectedPlace ? (
        <View style={{ position: 'absolute', left: 12, right: 12, bottom: 12, zIndex: 1000 }}>
          <PlaceRow place={selectedPlace} onPress={() => open(selectedPlace)} />
        </View>
      ) : null}
    </View>
  );

  const addButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add a place"
      onPress={() => router.push({ pathname: '/add-place', params: { kind } })}
      style={{
        position: 'absolute',
        right: 16,
        bottom: 16,
        zIndex: 1001,
        flexDirection: 'row',
        gap: 6,
        alignItems: 'center',
        backgroundColor: t.tint,
        paddingHorizontal: 16,
        height: 48,
        borderRadius: 24,
        shadowColor: '#000',
        shadowOpacity: 0.2,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
        elevation: 4,
      }}>
      <Icon name="add" size={20} color={t.onTint} />
      <T color={t.onTint} weight="700">Add place</T>
    </Pressable>
  );

  if (wide) {
    return (
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: t.background }}>
        <View style={{ width: 420, borderRightWidth: 1, borderColor: t.border }}>
          {controls}
          {list}
          {addButton}
        </View>
        <View style={{ flex: 1 }}>{map}</View>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      {controls}
      {view === 'list' ? list : map}
      {view === 'list' || !selectedPlace ? addButton : null}
    </View>
  );
}
