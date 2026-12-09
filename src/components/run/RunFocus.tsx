import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AlertTriangle, ChevronLeft } from 'lucide-react-native';
import { AppPressable, AppText, Button, colors, radii, spacing, typography } from '@daloa/ui';
import { formatFCFA } from '@daloa/utils';

/** En-tête de course : retour, barre de progression par arrêt, « Problème ». */
export function RunProgressHeader({
  total,
  done,
  title,
  onBack,
  onProblem,
}: {
  total: number;
  done: number;
  title: string;
  onBack: () => void;
  onProblem?: () => void;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.headerRow}>
        <AppPressable onPress={onBack} style={styles.iconBtn} accessibilityLabel="Retour">
          <ChevronLeft size={22} color={colors.text.DEFAULT} />
        </AppPressable>
        <AppText variant="bodyStrong" style={styles.flex} numberOfLines={1}>{title}</AppText>
        {onProblem && (
          <AppPressable onPress={onProblem} style={styles.problemBtn} accessibilityLabel="Signaler un problème">
            <AlertTriangle size={15} color={colors.status.errorDark} />
            <AppText variant="label" color={colors.status.errorDark}>Problème</AppText>
          </AppPressable>
        )}
      </View>
      <View style={styles.progress} accessibilityLabel={`${done} étape${done > 1 ? 's' : ''} sur ${total}`}>
        {Array.from({ length: total }).map((_, i) => (
          <View key={i} style={[styles.segment, i < done && styles.segmentDone, i === done && styles.segmentNow]} />
        ))}
      </View>
    </View>
  );
}

export interface FocusAction {
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
  tone?: 'default' | 'danger';
}

/** Carte « prochaine étape » : un nom en gros, l'adresse, les actions rapides et un seul gros bouton. */
export function RunFocusCard({
  kicker,
  title,
  subtitle,
  note,
  cash,
  actions,
  primary,
  link,
}: {
  kicker: string;
  title: string;
  subtitle?: string | null;
  note?: string | null;
  cash?: { amount: number; hint: string } | null;
  actions: FocusAction[];
  primary?: { title: string; onPress: () => void; loading?: boolean };
  link?: { title: string; onPress: () => void } | null;
}) {
  return (
    <View style={styles.card}>
      <AppText variant="caption" color={colors.text.muted}>{kicker}</AppText>
      <AppText style={styles.title} numberOfLines={2}>{title}</AppText>
      {Boolean(subtitle) && <AppText variant="body" color={colors.text.body}>{subtitle}</AppText>}

      {cash && (
        <View style={styles.cash}>
          <AppText variant="label" color={colors.primary[700]}>Encaisser en espèces</AppText>
          <AppText style={styles.cashAmount}>{formatFCFA(cash.amount)}</AppText>
          <AppText variant="caption" color={colors.text.body}>{cash.hint}</AppText>
        </View>
      )}

      {actions.length > 0 && (
        <View style={styles.actions}>
          {actions.map((a) => (
            <AppPressable key={a.label} onPress={a.onPress} style={styles.action} accessibilityLabel={a.label}>
              {a.icon}
              <AppText variant="label" color={a.tone === 'danger' ? colors.status.errorDark : colors.text.DEFAULT} numberOfLines={1}>
                {a.label}
              </AppText>
            </AppPressable>
          ))}
        </View>
      )}

      {Boolean(note) && <AppText variant="caption" color={colors.text.muted}>{note}</AppText>}

      {primary && <Button title={primary.title} variant="primary" size="lg" onPress={primary.onPress} loading={primary.loading} fullWidth />}
      {link && (
        <AppPressable onPress={link.onPress} style={styles.link}>
          <AppText variant="label" color={colors.primary[700]}>{link.title}</AppText>
        </AppPressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  header: { paddingHorizontal: spacing[3], paddingTop: spacing[2], paddingBottom: spacing[3], gap: spacing[2], backgroundColor: colors.bg.DEFAULT },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  problemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.status.errorLight,
    backgroundColor: colors.bg.surface,
  },
  progress: { flexDirection: 'row', gap: 4, paddingHorizontal: spacing[1] },
  segment: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.border.DEFAULT },
  segmentDone: { backgroundColor: colors.status.successDark },
  segmentNow: { backgroundColor: colors.primary.DEFAULT },
  card: { backgroundColor: colors.bg.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.border.DEFAULT, padding: spacing[4], gap: spacing[2], marginBottom: spacing[3] },
  title: { fontSize: 24, lineHeight: 30, fontFamily: typography.families.extrabold, color: colors.text.DEFAULT },
  cash: { marginTop: spacing[1], padding: spacing[4], borderRadius: 16, backgroundColor: colors.primary[50], borderWidth: 1, borderColor: colors.primary[100], gap: 2 },
  cashAmount: { fontSize: 34, lineHeight: 40, fontFamily: typography.families.black, color: colors.text.DEFAULT, fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', gap: spacing[2], marginTop: spacing[1] },
  action: {
    flex: 1,
    minHeight: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 4,
  },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
