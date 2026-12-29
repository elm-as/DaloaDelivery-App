import React, { useEffect, useState } from 'react';
import { View, StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { colors, radii, spacing, Button, BottomSheet, AppText, typography } from '@daloa/ui';
import { formatFCFA } from '@daloa/utils';
import { Check, DoorClosed, PackageX, PhoneOff, PackageOpen } from 'lucide-react-native';

export type SkipReason = 'shop_closed' | 'item_missing' | 'seller_unreachable' | 'item_damaged';

const SKIP_REASONS: Array<{ id: SkipReason; label: string; Icon: typeof DoorClosed }> = [
  { id: 'shop_closed', label: 'Boutique fermée', Icon: DoorClosed },
  { id: 'item_missing', label: 'Article absent ou pas prêt', Icon: PackageX },
  { id: 'seller_unreachable', label: 'Vendeur injoignable', Icon: PhoneOff },
  { id: 'item_damaged', label: 'Article abîmé', Icon: PackageOpen },
];

/** Le livreur ne peut pas collecter une boutique : elle sort de la tournée, le reste continue. */
export function SkipStopSheet({
  visible,
  shopName,
  onClose,
  onSubmit,
  loading,
}: {
  visible: boolean;
  shopName: string;
  onClose: () => void;
  onSubmit: (reason: SkipReason, notes?: string) => Promise<void>;
  loading: boolean;
}) {
  const [reason, setReason] = useState<SkipReason | null>(null);
  const [notes, setNotes] = useState('');
  useEffect(() => {
    if (visible) {
      setReason(null);
      setNotes('');
    }
  }, [visible]);

  return (
    <BottomSheet visible={visible} onClose={onClose} title={`Problème chez ${shopName}`}>
      <View style={styles.body}>
        <AppText variant="body" color={colors.text.body}>
          Cette boutique sort de la tournée. Le client est prévenu et remboursé s’il a payé en ligne. Vous continuez avec les autres.
        </AppText>
        <View style={styles.list}>
          {SKIP_REASONS.map(({ id, label, Icon }) => {
            const on = reason === id;
            return (
              <TouchableOpacity
                key={id}
                onPress={() => setReason(id)}
                activeOpacity={0.8}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                style={[styles.row, on && styles.rowOn]}
              >
                <Icon size={18} color={on ? colors.primary[700] : colors.text.muted} />
                <AppText variant="bodyStrong" style={styles.rowLabel}>{label}</AppText>
                {on && <Check size={18} color={colors.primary[700]} />}
              </TouchableOpacity>
            );
          })}
        </View>
        <TextInput
          style={styles.input}
          placeholder="Détail (facultatif)"
          placeholderTextColor={colors.text.subtle}
          value={notes}
          onChangeText={setNotes}
        />
        <Button
          title="Retirer cette boutique"
          variant="danger"
          disabled={!reason}
          loading={loading}
          onPress={() => reason && onSubmit(reason, notes.trim() || undefined)}
          fullWidth
        />
      </View>
    </BottomSheet>
  );
}

const REFUSAL_REASONS = ['Article abîmé', 'Pas conforme à l’annonce', 'Mauvaise taille', 'Ne veut plus cet article'];

export interface RefusableItem {
  orderId: string;
  shopName: string;
  amount: number;
}

/**
 * Le client accepte une partie de la tournée. Les articles cochés repartent chez
 * leur boutique ; le reste est remis et validé normalement.
 */
export function PartialRefusalSheet({
  visible,
  items,
  isCash,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  items: RefusableItem[];
  isCash: boolean;
  onClose: () => void;
  onConfirm: (orderIds: string[], reason: string) => void;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const [reason, setReason] = useState<string>('');
  useEffect(() => {
    if (visible) {
      setPicked([]);
      setReason('');
    }
  }, [visible]);

  const allPicked = picked.length > 0 && picked.length >= items.length;
  const kept = items.filter((i) => !picked.includes(i.orderId)).reduce((sum, i) => sum + i.amount, 0);

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Le client refuse un article">
      <View style={styles.body}>
        <AppText variant="body" color={colors.text.body}>
          Cochez ce qu’il refuse. Vous rapporterez ces articles à leur boutique.
        </AppText>
        <View style={styles.list}>
          {items.map((item) => {
            const on = picked.includes(item.orderId);
            return (
              <TouchableOpacity
                key={item.orderId}
                onPress={() => setPicked((p) => (on ? p.filter((x) => x !== item.orderId) : [...p, item.orderId]))}
                activeOpacity={0.8}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                style={[styles.row, on && styles.rowOn]}
              >
                <View style={[styles.box, on && styles.boxOn]}>{on && <Check size={14} color="#FFFFFF" />}</View>
                <AppText variant="bodyStrong" style={styles.rowLabel} numberOfLines={1}>{item.shopName}</AppText>
                <AppText variant="caption" color={colors.text.muted}>{formatFCFA(item.amount)}</AppText>
              </TouchableOpacity>
            );
          })}
        </View>

        <AppText variant="label" color={colors.text.muted}>Pourquoi ?</AppText>
        <View style={styles.chips}>
          {REFUSAL_REASONS.map((r) => (
            <TouchableOpacity
              hitSlop={4}
              key={r}
              onPress={() => setReason(r)}
              activeOpacity={0.8}
              style={[styles.chip, reason === r && styles.chipOn]}
            >
              <AppText variant="caption" color={reason === r ? colors.primary[700] : colors.text.body}>{r}</AppText>
            </TouchableOpacity>
          ))}
        </View>

        {allPicked ? (
          <AppText variant="caption" color={colors.status.errorDark}>
            Il refuse tout : fermez et utilisez « Le client refuse la commande ».
          </AppText>
        ) : picked.length > 0 && isCash ? (
          <AppText variant="bodyStrong" color={colors.text.DEFAULT}>
            À encaisser : {formatFCFA(kept)}
          </AppText>
        ) : null}

        <Button
          title={isCash ? 'Continuer vers l’encaissement' : 'Continuer avec le code du client'}
          variant="primary"
          disabled={picked.length === 0 || allPicked || !reason}
          onPress={() => onConfirm(picked, reason)}
          fullWidth
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing[3], paddingBottom: spacing[2] },
  list: { gap: spacing[2] },
  row: {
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
  rowOn: { borderColor: colors.primary.DEFAULT, backgroundColor: colors.primary[50] },
  rowLabel: { flex: 1 },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.border.strong ?? colors.border.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.primary.DEFAULT, borderColor: colors.primary.DEFAULT },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  chip: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
  },
  chipOn: { borderColor: colors.primary.DEFAULT, backgroundColor: colors.primary[50] },
  input: {
    minHeight: 48,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    paddingHorizontal: spacing[3],
    fontFamily: typography.families.normal,
    color: colors.text.DEFAULT,
  },
});
