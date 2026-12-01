import { View } from 'react-native';
import type { HalalDetails } from '@/lib/types';
import { Chip, Field, Muted, Row, Segmented, T } from './ui';

const MEATS = ['chicken', 'beef', 'lamb', 'goat', 'turkey', 'all meat'];

export function HalalDetailsForm({
  value,
  onChange,
  muslimOwned,
  onMuslimOwned,
}: {
  value: HalalDetails;
  onChange: (d: HalalDetails) => void;
  muslimOwned: boolean | null;
  onMuslimOwned: (v: boolean | null) => void;
}) {
  const tri = (v: boolean | null) => (v === true ? 'yes' : v === false ? 'no' : 'unknown');
  const fromTri = (v: string) => (v === 'yes' ? true : v === 'no' ? false : null);
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 6 }}>
        <T weight="600">How halal is the menu?</T>
        <Segmented
          value={value.level}
          onChange={(level) => onChange({ ...value, level })}
          options={[
            { value: 'fully_halal', label: 'Everything halal' },
            { value: 'halal_options', label: 'Some halal options' },
            { value: 'unknown', label: 'Not sure' },
          ]}
        />
      </View>
      <View style={{ gap: 6 }}>
        <T weight="600">Which meat is halal?</T>
        <Row>
          {MEATS.map((m) => (
            <Chip
              key={m}
              label={m[0].toUpperCase() + m.slice(1)}
              active={value.halalMeats.includes(m)}
              onPress={() =>
                onChange({
                  ...value,
                  halalMeats: value.halalMeats.includes(m) ? value.halalMeats.filter((x) => x !== m) : [...value.halalMeats, m],
                })
              }
            />
          ))}
        </Row>
        <Muted size={13}>For example, pick only Chicken if just the chicken is halal.</Muted>
      </View>
      <View style={{ gap: 6 }}>
        <T weight="600">Is alcohol served?</T>
        <Segmented
          value={tri(value.alcoholServed)}
          onChange={(v) => onChange({ ...value, alcoholServed: fromTri(v) })}
          options={[
            { value: 'no', label: 'No alcohol' },
            { value: 'yes', label: 'Alcohol served' },
            { value: 'unknown', label: 'Not sure' },
          ]}
        />
      </View>
      <View style={{ gap: 6 }}>
        <T weight="600">Is pork served?</T>
        <Segmented
          value={tri(value.porkServed)}
          onChange={(v) => onChange({ ...value, porkServed: fromTri(v) })}
          options={[
            { value: 'no', label: 'No pork' },
            { value: 'yes', label: 'Pork served' },
            { value: 'unknown', label: 'Not sure' },
          ]}
        />
      </View>
      <View style={{ gap: 6 }}>
        <T weight="600">Muslim-owned?</T>
        <Segmented
          value={tri(muslimOwned)}
          onChange={(v) => onMuslimOwned(fromTri(v))}
          options={[
            { value: 'yes', label: 'Yes' },
            { value: 'no', label: 'No' },
            { value: 'unknown', label: 'Not sure' },
          ]}
        />
      </View>
      <Field
        label="Anything else? (optional)"
        value={value.note ?? ''}
        onChangeText={(note) => onChange({ ...value, note })}
        placeholder="e.g. Ask for the halal menu, chicken is from a certified supplier"
        multiline
      />
    </View>
  );
}
