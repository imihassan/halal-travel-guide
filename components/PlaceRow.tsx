import { Pressable, View } from 'react-native';
import { formatDistance } from '@/lib/geo';
import { trustLabel, trustOf, trustSummary } from '@/lib/halal';
import type { PlaceWithDistance } from '@/lib/usePlaces';
import { Muted, Row, Stars, T, TrustBadge, useTheme } from './ui';

const KIND: Record<string, string> = {
  restaurant: 'Restaurant',
  fast_food: 'Takeaway',
  cafe: 'Café',
  shop: 'Shop',
  butcher: 'Butcher',
  mosque: 'Mosque',
  prayer_room: 'Prayer room',
};

export default function PlaceRow({ place, onPress, selected }: { place: PlaceWithDistance; onPress: () => void; selected?: boolean }) {
  const t = useTheme();
  const isFood = place.kind !== 'mosque' && place.kind !== 'prayer_room';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: t.card,
        borderRadius: 14,
        borderWidth: selected ? 2 : 1,
        borderColor: selected ? t.tint : t.border,
        padding: 14,
        gap: 6,
        opacity: pressed ? 0.85 : 1,
      })}>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <T size={17} weight="700" numberOfLines={1} style={{ flex: 1 }}>{place.name}</T>
        <Muted size={13}>{formatDistance(place.distance)}</Muted>
      </Row>
      <Muted size={13} numberOfLines={1}>
        {[KIND[place.kind], place.cuisine, place.muslimOwned ? 'Muslim-owned' : null].filter(Boolean).join(' · ')}
      </Muted>
      {isFood ? (
        <View style={{ gap: 4 }}>
          <Row>
            <TrustBadge trust={trustOf(place)} label={trustLabel(place)} small />
            {place.details.level === 'fully_halal' ? <Muted size={12}>Fully halal</Muted> : null}
            {place.details.level === 'halal_options' ? <Muted size={12}>Halal options</Muted> : null}
          </Row>
          <Muted size={13}>{trustSummary(place)}</Muted>
        </View>
      ) : place.serviceTimes ? (
        <Muted size={13} numberOfLines={1}>Services: {place.serviceTimes}</Muted>
      ) : null}
      {place.stats?.reviewCount ? (
        <Row gap={6}>
          <Stars value={place.stats.rating ?? 0} />
          <Muted size={12}>{place.stats.reviewCount} reviews</Muted>
        </Row>
      ) : null}
    </Pressable>
  );
}
