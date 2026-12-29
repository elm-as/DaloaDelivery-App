import React from 'react';
import { View, StyleSheet } from 'react-native';
import { TrendingUp, CheckCircle2, Star } from 'lucide-react-native';
import { colors, radii, spacing, AppText, AppPressable, typography } from '@daloa/ui';
import { formatFCFA } from '@daloa/utils';

interface DriverStatsRowProps {
  earningsToday: number;
  completedRunsToday: number;
  rating?: number | null;
  totalReviews?: number;
  onPressEarnings?: () => void;
}

export const DriverStatsRow: React.FC<DriverStatsRowProps> = ({
  earningsToday,
  completedRunsToday,
  rating,
  totalReviews,
  onPressEarnings,
}) => {
  const hasValidRating = typeof rating === 'number' && rating > 0 && (totalReviews === undefined || totalReviews > 0);

  return (
    <View style={styles.container}>
      <AppPressable
        hitSlop={12}
        haptic="light"
        onPress={onPressEarnings}
        style={[styles.kpiCard, styles.earningsCard]}
        accessibilityLabel="Détails des gains du jour"
      >
        <View style={[styles.iconWrap, { backgroundColor: colors.primary[50] }]}>
          <TrendingUp size={16} color={colors.primary[700]} />
        </View>
        <AppText variant="caption" color={colors.text.muted} style={styles.kpiLabel}>
          Gains du jour
        </AppText>
        <AppText variant="title" color={colors.primary[700]} style={styles.tabularNumbers}>
          {formatFCFA(earningsToday)}
        </AppText>
      </AppPressable>

      <View style={styles.kpiCard}>
        <View style={[styles.iconWrap, { backgroundColor: colors.status.successLight }]}>
          <CheckCircle2 size={16} color="#059669" />
        </View>
        <AppText variant="caption" color={colors.text.muted} style={styles.kpiLabel}>
          Livrées
        </AppText>
        <AppText variant="title" color="#059669" style={styles.tabularNumbers}>
          {completedRunsToday}
        </AppText>
      </View>

      <View style={styles.kpiCard}>
        <View style={[styles.iconWrap, { backgroundColor: '#FEF3C7' }]}>
          <Star size={16} color={colors.categories.home.text} />
        </View>
        <AppText variant="caption" color={colors.text.muted} style={styles.kpiLabel}>
          {hasValidRating ? 'Note' : 'Statut'}
        </AppText>
        <AppText variant="title" color={colors.categories.home.text} style={styles.tabularNumbers}>
          {hasValidRating ? rating.toFixed(1) : 'Nouveau'}
        </AppText>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: spacing[2],
    marginHorizontal: spacing[4],
    marginTop: spacing[3],
    marginBottom: spacing[4],
  },
  kpiCard: {
    flex: 1,
    backgroundColor: colors.bg.surface,
    borderRadius: radii.xl,
    padding: spacing[3],
    borderWidth: 1,
    borderColor: colors.bg.subtle,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  earningsCard: {
    borderColor: colors.primary[100],
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  kpiLabel: {
    fontSize: 11,
    fontFamily: typography.families.semibold,
    marginBottom: 2,
  },
  tabularNumbers: {
    fontVariant: ['tabular-nums'],
    fontFamily: typography.families.extrabold,
    fontSize: 15,
  },
});
