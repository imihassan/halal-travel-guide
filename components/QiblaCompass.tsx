import { View } from 'react-native';
import { useHeading } from '@/lib/heading';
import { Button, Muted, T, useTheme } from './ui';

/** Dial rotates with the phone; the Kaaba marker shows which way to face. */
export default function QiblaCompass({ bearing }: { bearing: number }) {
  const t = useTheme();
  const { heading, request } = useHeading();
  const live = heading != null;
  const dialRotation = live ? -heading! : 0;
  const diff = live ? ((bearing - heading! + 540) % 360) - 180 : null;
  const aligned = diff != null && Math.abs(diff) < 5;
  const size = 240;

  return (
    <View style={{ alignItems: 'center', gap: 12 }}>
      <View style={{ width: size, height: size }}>
        {/* fixed pointer: the top of the phone */}
        <View style={{ position: 'absolute', top: -6, left: size / 2 - 8, width: 0, height: 0, borderLeftWidth: 8, borderRightWidth: 8, borderTopWidth: 14, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: aligned ? t.tint : t.text, zIndex: 2 }} />
        <View
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 2,
            borderColor: aligned ? t.tint : t.border,
            backgroundColor: t.card,
            transform: [{ rotate: `${dialRotation}deg` }],
          }}>
          {['N', 'E', 'S', 'W'].map((d, i) => (
            <View key={d} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', transform: [{ rotate: `${i * 90}deg` }] }}>
              <T size={15} weight="700" color={d === 'N' ? t.danger : t.muted} style={{ marginTop: 10 }}>{d}</T>
            </View>
          ))}
          {Array.from({ length: 36 }, (_, i) => (
            <View key={i} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', transform: [{ rotate: `${i * 10}deg` }] }}>
              {i % 9 ? <View style={{ width: 1, height: 6, backgroundColor: t.border, marginTop: 2 }} /> : null}
            </View>
          ))}
          {/* qibla needle */}
          <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', transform: [{ rotate: `${bearing}deg` }] }}>
            <View style={{ marginTop: 36, alignItems: 'center' }}>
              <View style={{ width: 26, height: 26, borderRadius: 4, backgroundColor: '#1c1c1c', borderTopWidth: 5, borderTopColor: '#c9a227' }} />
              <View style={{ width: 4, height: size / 2 - 64, backgroundColor: t.tint, borderRadius: 2 }} />
            </View>
          </View>
          <View style={{ position: 'absolute', left: size / 2 - 6, top: size / 2 - 6, width: 12, height: 12, borderRadius: 6, backgroundColor: t.tint }} />
        </View>
      </View>
      <T size={22} weight="700">{Math.round(bearing)}° from North</T>
      {live ? (
        <Muted style={{ textAlign: 'center' }}>
          {aligned ? 'You are facing the Qibla.' : `Turn ${diff! > 0 ? 'right' : 'left'} ${Math.abs(Math.round(diff!))}°`}
        </Muted>
      ) : request ? (
        <Button title="Turn on compass" kind="secondary" icon="compass" onPress={request} />
      ) : (
        <Muted style={{ textAlign: 'center' }}>
          No compass on this device. Face {Math.round(bearing)}° clockwise from North (use a phone for a live compass).
        </Muted>
      )}
      {live ? <Muted size={12} style={{ textAlign: 'center' }}>Hold the phone flat, away from metal and magnets.</Muted> : null}
    </View>
  );
}
