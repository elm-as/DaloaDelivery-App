import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Clock, MapPin, Store, Wallet } from 'lucide-react-native';
import { colors, radii, spacing, typography, Button } from '@daloa/ui';
import { Haptics, formatFCFA } from '@daloa/utils';
import { PRICING_CONFIG, calculateDeliveryFee } from '@daloa/config';

const RATE = PRICING_CONFIG.delivery.driverCommissionRate;
const BONUS = PRICING_CONFIG.groupedDelivery.driverBonusPerStop;
const RUNS_PER_DAY = 8;
const DAYS_PER_MONTH = 26;

/** Gain net du livreur et durée estimée, avec la même formule que les offres de course. */
function example(km: number, shops = 1) {
  const fee = calculateDeliveryFee(km);
  const gain = fee - Math.round(fee * RATE) + (shops - 1) * BONUS;
  const minutes = Math.max(10, Math.round((km * 3 + shops * 5) / 5) * 5);
  return { gain, minutes };
}

const HERO = example(5);
const EXAMPLES = [
  { label: 'Course courte', detail: '2 km', Icon: MapPin, ...example(2) },
  { label: 'Course en ville', detail: '5 km', Icon: MapPin, ...example(5) },
  { label: '2 boutiques', detail: '5 km', Icon: Store, ...example(5, 2) },
];
const PER_DAY = HERO.gain * RUNS_PER_DAY;
const PER_MONTH = Math.round((PER_DAY * DAYS_PER_MONTH) / 1000) * 1000;

export function DriverGuestView() {
  const router = useRouter();

  const go = (path: string) => {
    Haptics.selection();
    router.push(path as any);
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
      <View style={styles.hero}>
        <Text style={styles.kicker}>LIVREUR À DALOA</Text>
        <Text style={styles.heroAmount}>{formatFCFA(HERO.gain)}</Text>
        <Text style={styles.heroLine}>pour {HERO.minutes} min de route ou moins</Text>
        <View style={styles.heroChip}>
          <Clock size={14} color={colors.primary[700]} />
          <Text style={styles.heroChipText}>Vous roulez quand vous voulez</Text>
        </View>
      </View>

      <View style={styles.card}>
        {EXAMPLES.map(({ label, detail, Icon, gain, minutes }, i) => (
          <View key={label} style={[styles.row, i > 0 && styles.rowBorder]}>
            <View style={styles.rowIcon}>
              <Icon size={18} color={colors.primary[700]} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.rowLabel}>{label}</Text>
              <Text style={styles.rowSub}>{detail} · {minutes} min</Text>
            </View>
            <Text style={styles.rowGain}>+{formatFCFA(gain)}</Text>
          </View>
        ))}
      </View>

      <View style={styles.dream}>
        <Text style={styles.dreamLabel}>{RUNS_PER_DAY} courses par jour</Text>
        <Text style={styles.dreamAmount}>{formatFCFA(PER_DAY)} / jour</Text>
        <Text style={styles.dreamMonth}>soit environ {formatFCFA(PER_MONTH)} par mois</Text>
      </View>

      <View style={styles.perks}>
        <View style={styles.perk}>
          <Wallet size={16} color={colors.status.successDark} />
          <Text style={styles.perkText}>Payé sur Mobile Money</Text>
        </View>
        <View style={styles.perk}>
          <MapPin size={16} color={colors.status.successDark} />
          <Text style={styles.perkText}>Courses près de vous</Text>
        </View>
      </View>

      <View style={styles.ctas}>
        <Button title="Devenir livreur" variant="primary" size="lg" onPress={() => go('/auth/register')} fullWidth />
        <Button title="Essayer une course, sans compte" variant="outline" size="lg" onPress={() => go('/training')} fullWidth />
        <Button title="J’ai déjà un compte" variant="ghost" size="lg" onPress={() => go('/auth/login')} fullWidth />
      </View>

      <Text style={styles.footnote}>
        Exemples calculés sur nos tarifs, {Math.round((1 - RATE) * 100)} % du prix de la course pour vous.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: { paddingHorizontal: spacing[4], paddingTop: spacing[5], paddingBottom: spacing[8], gap: spacing[4] },
  flex: { flex: 1, minWidth: 0 },
  hero: {
    alignItems: 'center',
    paddingVertical: spacing[6],
    paddingHorizontal: spacing[4],
    borderRadius: 24,
    backgroundColor: colors.primary[50],
    borderWidth: 1,
    borderColor: colors.primary[100],
  },
  kicker: { fontSize: 11, fontFamily: typography.families.black, letterSpacing: 1, color: colors.primary[700] },
  heroAmount: {
    fontSize: 52,
    lineHeight: 60,
    fontFamily: typography.families.black,
    color: colors.text.DEFAULT,
    marginTop: spacing[2],
    fontVariant: ['tabular-nums'],
  },
  heroLine: { fontSize: 17, fontFamily: typography.families.semibold, color: colors.text.body },
  heroChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing[4],
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.full,
    backgroundColor: colors.bg.surface,
  },
  heroChipText: { fontSize: 13, fontFamily: typography.families.semibold, color: colors.primary[700] },
  card: {
    backgroundColor: colors.bg.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    paddingHorizontal: spacing[4],
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border.subtle },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: { fontSize: 15, fontFamily: typography.families.semibold, color: colors.text.DEFAULT },
  rowSub: { fontSize: 13, fontFamily: typography.families.normal, color: colors.text.muted },
  rowGain: { fontSize: 17, fontFamily: typography.families.extrabold, color: colors.status.successDark, fontVariant: ['tabular-nums'] },
  dream: {
    alignItems: 'center',
    padding: spacing[5],
    borderRadius: 20,
    backgroundColor: colors.bg.surface,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
  },
  dreamLabel: { fontSize: 13, fontFamily: typography.families.semibold, color: colors.text.muted },
  dreamAmount: {
    fontSize: 30,
    lineHeight: 36,
    fontFamily: typography.families.black,
    color: colors.status.successDark,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  dreamMonth: { fontSize: 14, fontFamily: typography.families.semibold, color: colors.text.body, marginTop: 2 },
  perks: { flexDirection: 'row', gap: spacing[2] },
  perk: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: radii.full,
    backgroundColor: colors.status.successLight,
    paddingHorizontal: 10,
  },
  perkText: { fontSize: 13, fontFamily: typography.families.semibold, color: colors.text.DEFAULT },
  ctas: { gap: spacing[2] },
  footnote: { fontSize: 12, fontFamily: typography.families.normal, color: colors.text.muted, textAlign: 'center' },
});
