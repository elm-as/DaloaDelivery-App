import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { colors, radii, spacing, Button, BottomSheet, typography } from '@daloa/ui';
import { COD_REFUSAL_REASONS } from '@daloa/api';
import { CodRefusalReason } from '@daloa/types';
import { AlertTriangle, PhoneOff, Banknote, XCircle, MapPinOff } from 'lucide-react-native';

interface Props {
  visible: boolean;
  onClose: () => void;
  onSubmit: (reason: CodRefusalReason, notes?: string) => Promise<void>;
  loading: boolean;
}

export const CodRefusalModal: React.FC<Props> = ({
  visible,
  onClose,
  onSubmit,
  loading,
}) => {
  const [selectedReason, setSelectedReason] = useState<CodRefusalReason>('buyer_unreachable');
  const [notes, setNotes] = useState('');

  const handleFormSubmit = async () => {
    await onSubmit(selectedReason, notes.trim() || undefined);
    setNotes('');
  };

  const getIcon = (id: CodRefusalReason) => {
    switch (id) {
      case 'buyer_unreachable':
        return <PhoneOff size={16} color={colors.status.errorDark} />;
      case 'buyer_refused_no_money':
        return <Banknote size={16} color={colors.status.warningDark} />;
      case 'buyer_refused_changed_mind':
        return <XCircle size={16} color={colors.status.errorDark} />;
      case 'buyer_fake_location':
        return <MapPinOff size={16} color={colors.status.warningDark} />;
      default:
        return <AlertTriangle size={16} color={colors.text.muted} />;
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Refus ou client injoignable">
      <View style={styles.container}>
        <View style={styles.warningBanner}>
          <AlertTriangle size={16} color={colors.status.warningDark} />
          <Text style={styles.instructions}>
            La commande entière est refusée. Les articles retournent chez les vendeurs. Pas de pénalité pour vous.
          </Text>
        </View>

        <Text style={styles.sectionLabel}>Qu’est-ce qui se passe ?</Text>

        <View style={styles.reasonsList}>
          {COD_REFUSAL_REASONS.map((r) => {
            const isSelected = selectedReason === r.id;
            return (
              <TouchableOpacity
                hitSlop={4}
                key={r.id}
                onPress={() => setSelectedReason(r.id)}
                style={[styles.reasonCard, isSelected && styles.reasonCardSelected]}
                activeOpacity={0.75}
              >
                <View style={styles.reasonHeader}>
                  {getIcon(r.id)}
                  <Text style={[styles.reasonLabel, isSelected && styles.reasonLabelSelected]}>
                    {r.label}
                  </Text>
                </View>
                <View style={[styles.radioCircle, isSelected && styles.radioCircleSelected]}>
                  {isSelected && <View style={styles.radioDot} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <TextInput
          style={styles.input}
          multiline
          numberOfLines={2}
          placeholder="Note (facultatif) : ce que le client a dit…"
          placeholderTextColor={colors.text.subtle}
          value={notes}
          onChangeText={setNotes}
        />

        <View style={{ marginTop: spacing[3] }}>
          <Button
            title="Confirmer et libérer la course"
            variant="primary"
            size="lg"
            onPress={handleFormSubmit}
            loading={loading}
            disabled={loading}
            fullWidth
          />
          <Text style={styles.footnote}>Le refus compte dans la fiabilité du client. Les vendeurs sont prévenus.</Text>
        </View>
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  footnote: { fontSize: 12, color: colors.text.muted, textAlign: 'center', marginTop: spacing[2], fontFamily: typography.families.normal },
  container: {
    padding: spacing[4],
    gap: spacing[2],
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.status.warningLight,
    padding: spacing[3],
    borderRadius: radii.lg,
    marginBottom: spacing[1],
  },
  instructions: {
    flex: 1,
    fontSize: 13,
    color: colors.status.warningDark,
    lineHeight: 17,
    fontFamily: typography.families.medium,
  },
  sectionLabel: {
    fontSize: 13,
    fontFamily: typography.families.semibold,
    color: colors.text.DEFAULT,
  },
  reasonsList: {
    gap: 6,
  },
  reasonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing[3],
    backgroundColor: colors.bg.subtle,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: colors.border.DEFAULT,
  },
  reasonCardSelected: {
    backgroundColor: colors.status.errorLight,
    borderColor: colors.status.errorDark,
  },
  reasonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  reasonLabel: {
    fontSize: 13,
    color: colors.text.body,
    flex: 1,
    fontFamily: typography.families.medium,
  },
  reasonLabelSelected: {
    color: colors.status.errorDark,
    fontFamily: typography.families.bold,
  },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleSelected: {
    borderColor: colors.status.errorDark,
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: radii.full,
    backgroundColor: colors.status.errorDark,
  },
  input: {
    backgroundColor: colors.bg.surface,
    borderRadius: radii.lg,
    padding: 12,
    fontSize: 13,
    color: colors.text.DEFAULT,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    minHeight: 60,
    textAlignVertical: 'top',
    marginTop: 4,
  },
});
