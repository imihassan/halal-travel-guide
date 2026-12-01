import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useLocation } from '@/lib/location';
import { searchCity, type GeoResult } from '@/lib/osm';
import { Icon, Muted, Row, T, useTheme } from './ui';

/** Shows where we are searching and lets travellers pick another city. */
export default function LocationBar() {
  const t = useTheme();
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<GeoResult[]>([]);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!q.trim()) return;
    setBusy(true);
    try {
      setResults(await searchCity(q.trim()));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 8 }}>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <Pressable onPress={() => setOpen((o) => !o)} style={{ flexShrink: 1 }} accessibilityRole="button" accessibilityLabel="Change city">
          <Muted size={13}>{loc.status === 'manual' ? 'Showing' : loc.status === 'locating' ? 'Locating…' : 'Near'}</Muted>
          <Row gap={6} style={{ flexWrap: 'nowrap' }}>
            <T size={18} weight="700" numberOfLines={1}>{loc.label}</T>
            <T size={14} color={t.tint} weight="600">Change</T>
          </Row>
        </Pressable>
        <Pressable
          onPress={loc.useMyLocation}
          accessibilityRole="button"
          accessibilityLabel="Use my location"
          style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: t.tintSoft }}>
          <Icon name="locate" size={20} color={t.tint} />
        </Pressable>
      </Row>
      {loc.status === 'denied' ? <Muted size={13}>Location is off, so we are showing London. Pick a city or allow location.</Muted> : null}
      {open ? (
        <View style={{ gap: 6 }}>
          <Row style={{ flexWrap: 'nowrap' }}>
            <TextInput
              autoFocus
              value={q}
              onChangeText={setQ}
              onSubmitEditing={run}
              returnKeyType="search"
              placeholder="Search a city, e.g. Istanbul"
              placeholderTextColor={t.muted}
              style={{
                flex: 1,
                height: 44,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: t.border,
                backgroundColor: t.card,
                color: t.text,
                paddingHorizontal: 12,
                fontSize: 16,
              }}
            />
            <Pressable onPress={run} style={{ height: 44, paddingHorizontal: 14, borderRadius: 10, backgroundColor: t.tint, justifyContent: 'center' }}>
              <T color={t.onTint} weight="600">{busy ? '…' : 'Search'}</T>
            </Pressable>
          </Row>
          {results.map((r) => (
            <Pressable
              key={`${r.lat},${r.lon}`}
              onPress={() => {
                loc.pickCity(r);
                setOpen(false);
                setResults([]);
                setQ('');
              }}
              style={{ paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: t.card, borderWidth: 1, borderColor: t.border }}>
              <T size={15} numberOfLines={2}>{r.label}</T>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}
