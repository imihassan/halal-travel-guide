import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import Colors, { type Palette } from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { TRUST_COLOR, TRUST_LABEL, type Trust } from '@/lib/halal';

export function useTheme(): Palette {
  return Colors[useColorScheme()];
}

type IconName = { ios: string; md: string };
export const ICONS = {
  food: { ios: 'fork.knife', md: 'restaurant' },
  mosque: { ios: 'moon.stars', md: 'mosque' },
  prayer: { ios: 'clock', md: 'schedule' },
  person: { ios: 'person.crop.circle', md: 'person' },
  search: { ios: 'magnifyingglass', md: 'search' },
  locate: { ios: 'location', md: 'my_location' },
  add: { ios: 'plus', md: 'add' },
  map: { ios: 'map', md: 'map' },
  list: { ios: 'list.bullet', md: 'list' },
  verified: { ios: 'checkmark.seal', md: 'verified' },
  star: { ios: 'star.fill', md: 'star' },
  bookmark: { ios: 'bookmark.fill', md: 'bookmark' },
  bookmarkOff: { ios: 'bookmark', md: 'bookmark_border' },
  close: { ios: 'xmark', md: 'close' },
  camera: { ios: 'camera', md: 'photo_camera' },
  bell: { ios: 'bell', md: 'notifications' },
  compass: { ios: 'location.north.line', md: 'navigation' },
  premium: { ios: 'crown', md: 'workspace_premium' },
  place: { ios: 'mappin', md: 'place' },
} satisfies Record<string, IconName>;

export function Icon({ name, size = 22, color }: { name: keyof typeof ICONS; size?: number; color?: string }) {
  const t = useTheme();
  const i = ICONS[name];
  return (
    <SymbolView
      name={{ ios: i.ios, android: i.md, web: i.md } as SymbolViewProps['name']}
      size={size}
      tintColor={color ?? t.text}
    />
  );
}

export function Screen({ children, scroll = true, style }: { children: ReactNode; scroll?: boolean; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  if (!scroll) return <View style={[{ flex: 1, backgroundColor: t.background }, style]}>{children}</View>;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.background }}
      contentContainerStyle={[{ padding: 16, paddingBottom: 48, gap: 14, width: '100%', maxWidth: 760, alignSelf: 'center' }, style]}
      keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <View style={[{ backgroundColor: t.card, borderRadius: 14, borderWidth: 1, borderColor: t.border, padding: 14, gap: 8 }, style]}>
      {children}
    </View>
  );
}

export function T({
  children,
  size = 16,
  weight = '400',
  color,
  style,
  numberOfLines,
}: {
  children: ReactNode;
  size?: number;
  weight?: '400' | '500' | '600' | '700' | '800';
  color?: string;
  style?: any;
  numberOfLines?: number;
}) {
  const t = useTheme();
  return (
    <Text numberOfLines={numberOfLines} style={[{ color: color ?? t.text, fontSize: size, fontWeight: weight, lineHeight: size * 1.35 }, style]}>
      {children}
    </Text>
  );
}

export const Muted = (p: { children: ReactNode; size?: number; style?: any; numberOfLines?: number }) => {
  const t = useTheme();
  return <T size={p.size ?? 14} color={t.muted} style={p.style} numberOfLines={p.numberOfLines}>{p.children}</T>;
};

export function H({ children, size = 20 }: { children: ReactNode; size?: number }) {
  return <T size={size} weight="700">{children}</T>;
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  busy,
  disabled,
  style,
}: {
  title: string;
  onPress?: () => void;
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: keyof typeof ICONS;
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const bg = kind === 'primary' ? t.tint : kind === 'secondary' ? t.tintSoft : kind === 'danger' ? t.danger : 'transparent';
  const fg = kind === 'primary' ? t.onTint : kind === 'danger' ? '#fff' : t.tint;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          minHeight: 44,
          borderRadius: 12,
          paddingHorizontal: 16,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
          borderWidth: kind === 'ghost' ? 1 : 0,
          borderColor: t.border,
        },
        style,
      ]}>
      {busy ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <Text style={{ color: fg, fontWeight: '600', fontSize: 16 }}>{title}</Text>
    </Pressable>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      onPress={onPress}
      style={{
        paddingHorizontal: 12,
        height: 36,
        borderRadius: 18,
        justifyContent: 'center',
        backgroundColor: active ? t.tint : t.card,
        borderWidth: 1,
        borderColor: active ? t.tint : t.border,
      }}>
      <Text style={{ color: active ? t.onTint : t.text, fontWeight: '500', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function TrustBadge({ trust, small, label }: { trust: Trust; small?: boolean; label?: string }) {
  const c = TRUST_COLOR[trust];
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        alignSelf: 'flex-start',
        paddingHorizontal: small ? 6 : 8,
        paddingVertical: small ? 2 : 4,
        borderRadius: 8,
        backgroundColor: c + '1f',
      }}>
      {trust === 'certified' ? <Icon name="verified" size={small ? 12 : 14} color={c} /> : null}
      <Text style={{ color: c, fontSize: small ? 12 : 13, fontWeight: '700' }}>{label ?? TRUST_LABEL[trust]}</Text>
    </View>
  );
}

export function Field({ label, hint, ...props }: TextInputProps & { label: string; hint?: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <T size={14} weight="600">{label}</T>
      <TextInput
        placeholderTextColor={t.muted}
        {...props}
        style={[
          {
            borderWidth: 1,
            borderColor: t.border,
            backgroundColor: t.card,
            color: t.text,
            borderRadius: 10,
            paddingHorizontal: 12,
            paddingVertical: 10,
            fontSize: 16,
            minHeight: props.multiline ? 88 : 44,
            textAlignVertical: props.multiline ? 'top' : 'center',
          },
          props.style,
        ]}
      />
      {hint ? <Muted size={13}>{hint}</Muted> : null}
    </View>
  );
}

export function Segmented<V extends string>({
  value,
  options,
  onChange,
}: {
  value: V;
  options: { value: V; label: string }[];
  onChange: (v: V) => void;
}) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => (
        <Chip key={o.value} label={o.label} active={o.value === value} onPress={() => onChange(o.value)} />
      ))}
    </View>
  );
}

export function Stars({ value, size = 14, onChange }: { value: number; size?: number; onChange?: (v: number) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: onChange ? 8 : 2 }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Pressable key={i} disabled={!onChange} onPress={() => onChange?.(i)} accessibilityLabel={`${i} stars`} hitSlop={6}>
          <Text style={{ fontSize: size, color: i <= Math.round(value) ? t.accent : t.border }}>★</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Row({ children, gap = 8, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap, flexWrap: 'wrap' }, style]}>{children}</View>;
}

export function Divider() {
  const t = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.border, marginVertical: 4 }} />;
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' }) {
  const t = useTheme();
  return (
    <View
      style={{
        padding: 12,
        borderRadius: 12,
        backgroundColor: tone === 'warn' ? t.accent + '22' : t.tintSoft,
      }}>
      <T size={14}>{children}</T>
    </View>
  );
}

export function Loading({ label }: { label?: string }) {
  const t = useTheme();
  return (
    <View style={{ padding: 24, alignItems: 'center', gap: 8 }}>
      <ActivityIndicator color={t.tint} />
      {label ? <Muted>{label}</Muted> : null}
    </View>
  );
}
