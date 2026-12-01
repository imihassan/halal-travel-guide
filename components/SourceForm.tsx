import * as ImagePicker from 'expo-image-picker';
import { Image, View } from 'react-native';
import { KNOWN_CERTIFIERS } from '@/lib/halal';
import type { NewSource } from '@/lib/backend';
import { Button, Chip, Field, Muted, Row, Segmented, T } from './ui';

export const emptySource = (): NewSource => ({ type: 'certifier', certifier: '', certificateNumber: '', validUntil: '', note: '', documentUri: null });

export function SourceForm({ value, onChange }: { value: NewSource; onChange: (s: NewSource) => void }) {
  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!r.canceled) onChange({ ...value, documentUri: r.assets[0].uri });
  };
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 6 }}>
        <T weight="600">Who says it's halal?</T>
        <Segmented
          value={value.type === 'import' || value.type === 'community' ? 'certifier' : value.type}
          onChange={(type) => onChange({ ...value, type })}
          options={[
            { value: 'certifier', label: 'A halal certifier' },
            { value: 'owner', label: "I'm the owner" },
          ]}
        />
      </View>
      {value.type === 'certifier' ? (
        <View style={{ gap: 6 }}>
          <T weight="600">Certifier</T>
          <Row>
            {KNOWN_CERTIFIERS.map((c) => (
              <Chip key={c} label={c} active={value.certifier === c} onPress={() => onChange({ ...value, certifier: c })} />
            ))}
          </Row>
          {value.certifier === 'Other' || (value.certifier && !KNOWN_CERTIFIERS.includes(value.certifier)) ? (
            <Field label="Certifier name" value={value.certifier === 'Other' ? '' : value.certifier ?? ''} onChangeText={(certifier) => onChange({ ...value, certifier })} />
          ) : null}
        </View>
      ) : null}
      <Field
        label="Certificate number"
        value={value.certificateNumber ?? ''}
        onChangeText={(certificateNumber) => onChange({ ...value, certificateNumber })}
        placeholder="As printed on the certificate"
      />
      <Field
        label="Valid until"
        value={value.validUntil ?? ''}
        onChangeText={(validUntil) => onChange({ ...value, validUntil })}
        placeholder="YYYY-MM-DD"
        hint="The expiry date on the certificate. We warn people when it has passed."
      />
      <View style={{ gap: 6 }}>
        <T weight="600">Photo of the certificate</T>
        {value.documentUri ? <Image source={{ uri: value.documentUri }} style={{ width: 160, height: 120, borderRadius: 8 }} /> : null}
        <Button title={value.documentUri ? 'Choose another photo' : 'Choose photo'} kind="secondary" icon="camera" onPress={pick} />
        <Muted size={13}>{value.type === 'owner' ? 'Owners: uploading your certificate earns the "Owner declared" badge.' : 'A clear photo of the certificate on the wall is perfect.'}</Muted>
      </View>
      <Field label="Note (optional)" value={value.note ?? ''} onChangeText={(note) => onChange({ ...value, note })} multiline />
    </View>
  );
}

export function validateSource(s: NewSource): string | null {
  if (s.type === 'certifier' && !s.certifier) return 'Please choose the certifier.';
  if (s.validUntil && !/^\d{4}-\d{2}-\d{2}$/.test(s.validUntil)) return 'Please write the date as YYYY-MM-DD, e.g. 2027-06-30.';
  if (s.type === 'owner' && !s.documentUri && !s.certificateNumber) return 'Owners need to add a certificate photo or number.';
  return null;
}
