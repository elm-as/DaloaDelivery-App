import React, { useState } from 'react';
import { Linking, StyleSheet, TextInput, View } from 'react-native';
import { Bike, Box, MapPinOff, MessageCircle, PhoneOff, Store } from 'lucide-react-native';
import { AppPressable, AppText, BottomSheet, Button, colors, radii, spacing, typography } from '@daloa/ui';
import { getSupportWhatsAppUrl } from '@daloa/config';

const CASES = [
  { label: 'Client absent ou injoignable', Icon: PhoneOff },
  { label: 'Vendeur indisponible', Icon: Store },
  { label: 'Adresse introuvable', Icon: MapPinOff },
  { label: 'Colis endommagé', Icon: Box },
  { label: 'Panne ou imprévu', Icon: Bike },
];

interface Props {
  visible: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => Promise<void>;
  loading: boolean;
}

/** « Signaler un problème » (maquette) : un cas, des détails, et le support WhatsApp en urgence. */
export const RunIncidentModal: React.FC<Props> = ({ visible, onClose, onSubmit, loading }) => {
  const [picked, setPicked] = useState<string | null>(null);
  const [details, setDetails] = useState('');

  const reason = [picked, details.trim()].filter(Boolean).join(' : ');

  const handleSubmit = async () => {
    if (!reason) return;
    await onSubmit(reason);
    setPicked(null);
    setDetails('');
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Signaler un problème">
      <View style={styles.container}>
        <View style={styles.cases}>
          {CASES.map(({ label, Icon }) => {
            const on = picked === label;
            return (
              <AppPressable
                key={label}
                haptic="selection"
                onPress={() => setPicked(on ? null : label)}
                style={[styles.case, on && styles.caseOn]}
                accessibilityState={{ selected: on }}
              >
                <Icon size={18} color={on ? colors.primary[700] : colors.text.body} />
                <AppText variant={on ? 'bodyStrong' : 'body'} color={on ? colors.primary[700] : colors.text.body}>
                  {label}
                </AppText>
              </AppPressable>
            );
          })}
        </View>

        <AppText variant="label" color={colors.text.body}>Détails</AppText>
        <TextInput
          style={styles.input}
          multiline
          numberOfLines={3}
          placeholder="Ex : la boutique est fermée, le gérant ne répond pas."
          placeholderTextColor={colors.text.subtle}
          value={details}
          onChangeText={setDetails}
        />

        <Button
          title="Envoyer le signalement"
          variant="primary"
          size="lg"
          onPress={handleSubmit}
          loading={loading}
          disabled={!reason || loading}
          fullWidth
        />
        <AppPressable
          onPress={() => Linking.openURL(getSupportWhatsAppUrl(`Urgent sur une course${reason ? ` : ${reason}` : ''}`))}
          style={styles.urgent}
          accessibilityLabel="Urgent : support WhatsApp"
        >
          <MessageCircle size={16} color={colors.whatsappDark} />
          <AppText variant="label" color={colors.text.DEFAULT}>Urgent : support WhatsApp</AppText>
        </AppPressable>
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  container: { padding: spacing[4], gap: spacing[2] },
  cases: { gap: spacing[2], marginBottom: spacing[2] },
  case: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 52,
    paddingHorizontal: spacing[3],
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    backgroundColor: colors.bg.surface,
  },
  caseOn: { borderColor: colors.primary.DEFAULT, backgroundColor: colors.primary[50] },
  input: {
    backgroundColor: colors.bg.surface,
    borderRadius: radii.lg,
    padding: 12,
    fontSize: 14,
    fontFamily: typography.families.normal,
    color: colors.text.DEFAULT,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    minHeight: 75,
    textAlignVertical: 'top',
    marginBottom: spacing[2],
  },
  urgent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[2],
    minHeight: 48,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
  },
});
