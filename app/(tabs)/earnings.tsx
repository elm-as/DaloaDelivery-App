import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Linking, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownRight, Clock, Smartphone } from 'lucide-react-native';
import { supabase, useDriverDailyStats, usePayoutHistory, usePayoutSettings } from '@daloa/api';
import { getSupportWhatsAppUrl, PRICING_CONFIG } from '@daloa/config';
import { AppPressable, AppText, colors, radii, spacing, StatusPill, typography } from '@daloa/ui';
import { formatDate, formatFCFA, Haptics } from '@daloa/utils';
import { useDriverAuth } from '../../src/context/DriverAuthContext';

type Period = 'day' | 'week' | 'month';
const PERIODS: { key: Period; label: string; title: string; list: string }[] = [
  { key: 'day', label: 'Aujourd’hui', title: 'Gagné aujourd’hui', list: 'COURSES DU JOUR' },
  { key: 'week', label: 'Semaine', title: 'Gagné cette semaine', list: 'COURSES DE LA SEMAINE' },
  { key: 'month', label: 'Mois', title: 'Gagné ce mois-ci', list: 'COURSES DU MOIS' },
];
const RATE = PRICING_CONFIG.delivery.driverCommissionRate;
const BONUS = PRICING_CONFIG.groupedDelivery.driverBonusPerStop;

function periodStart(p: Period): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (p === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  if (p === 'month') d.setDate(1);
  return d;
}

/** « Boutique Awa (Commerce) » → « Boutique Awa » ; « rue X (Lobia) » → « Lobia ». */
const beforeParen = (s?: string | null) => String(s || '').split(' (')[0].trim();
const inParen = (s?: string | null) => String(s || '').match(/\(([^)]+)\)\s*$/)?.[1]?.trim() || beforeParen(s);

async function fetchPeriodRuns(driverId: string, p: Period) {
  const { data, error } = await supabase
    .from('delivery_assignments')
    .select('id, delivery_price, delivered_at, pickup_location, dropoff_location, is_grouped, group_total_stops, is_express')
    .eq('delivery_person_id', driverId)
    .eq('status', 'delivered')
    .gte('delivered_at', periodStart(p).toISOString())
    .order('delivered_at', { ascending: false });
  if (error) throw error;
  return ((data as any[]) || []).map((r) => {
    const price = Number(r.delivery_price) || 0;
    const stops = r.is_grouped ? Math.max(1, Number(r.group_total_stops) || 1) : 1;
    return {
      id: r.id as string,
      net: price - Math.round(price * RATE),
      bonus: stops > 1 ? (stops - 1) * BONUS : 0,
      label: `${stops > 1 ? `${stops} boutiques` : r.is_express ? 'Express' : beforeParen(r.pickup_location) || 'Course'} vers ${inParen(r.dropoff_location) || 'le client'}`,
      grouped: stops > 1,
      at: r.delivered_at as string,
    };
  });
}

export default function EarningsScreen() {
  const router = useRouter();
  const { user, driverProfile, isAuthenticated, isLoading: authLoading } = useDriverAuth();
  const [period, setPeriod] = useState<Period>('day');
  const [refreshing, setRefreshing] = useState(false);

  const { data: payoutSettings, refetch: refetchSettings } = usePayoutSettings(user?.id);
  const { data: payouts, refetch: refetchPayouts } = usePayoutHistory(user?.id, 'delivery');
  const { data: stats, refetch: refetchStats } = useDriverDailyStats(driverProfile?.id);
  const { data: runs, refetch: refetchRuns, isLoading: runsLoading } = useQuery({
    queryKey: ['driver_period_runs', driverProfile?.id, period],
    enabled: Boolean(driverProfile?.id),
    queryFn: () => fetchPeriodRuns(driverProfile!.id, period),
  });

  useFocusEffect(
    useCallback(() => {
      refetchStats();
      refetchPayouts();
      refetchSettings();
      refetchRuns();
    }, [refetchStats, refetchPayouts, refetchSettings, refetchRuns])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([refetchStats(), refetchPayouts(), refetchSettings(), refetchRuns()]);
    } finally {
      setRefreshing(false);
    }
  };

  if (authLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator style={{ marginTop: 80 }} size="large" color={colors.primary.DEFAULT} />
      </SafeAreaView>
    );
  }
  if (!isAuthenticated) return <Redirect href="/(tabs)" />;

  const meta = PERIODS.find((x) => x.key === period)!;
  const list = runs || [];
  const total = list.reduce((s, r) => s + r.net, 0);
  const bonus = list.reduce((s, r) => s + r.bonus, 0);
  const balance = stats?.totalAvailableBalance || 0;
  const pendingPayout = stats?.pendingPayoutAmount || 0;
  const inProgress = stats?.pendingEscrowAmount || 0;
  const share = Math.round((1 - RATE) * 100);
  const network = payoutSettings?.network ? String(payoutSettings.network).toUpperCase() : null;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <AppText variant="h2">Gains</AppText>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary.DEFAULT} colors={[colors.primary.DEFAULT]} />}
      >
        <View style={styles.segmented}>
          {PERIODS.map((p) => (
            <AppPressable
              key={p.key}
              haptic="selection"
              onPress={() => setPeriod(p.key)}
              style={[styles.segItem, period === p.key && styles.segItemOn]}
              accessibilityState={{ selected: period === p.key }}
            >
              <AppText variant="label" color={period === p.key ? colors.text.DEFAULT : colors.text.muted}>{p.label}</AppText>
            </AppPressable>
          ))}
        </View>

        <View style={styles.card}>
          <AppText variant="caption" color={colors.text.muted}>
            {meta.title} · {list.length} course{list.length > 1 ? 's' : ''}
          </AppText>
          <AppText style={styles.bigGain}>{runsLoading ? '…' : formatFCFA(total)}</AppText>
          {bonus > 0 && (
            <AppText variant="caption" color={colors.status.successDark}>dont {formatFCFA(bonus)} de bonus arrêts groupés</AppText>
          )}
        </View>

        {pendingPayout > 0 && (
          <View style={[styles.card, styles.row]}>
            <Clock size={18} color={colors.primary[700]} />
            <AppText variant="caption" color={colors.text.body} style={styles.flex}>
              Versement de {formatFCFA(pendingPayout)} en cours vers votre Mobile Money.
            </AppText>
          </View>
        )}

        <View style={[styles.card, styles.balanceCard]}>
          <AppText variant="caption" color={colors.text.body}>Solde à recevoir</AppText>
          <AppText style={styles.balance}>{formatFCFA(balance)}</AppText>
          <AppText variant="caption" color={colors.text.body}>
            Votre part ({share} % de chaque course) est versée automatiquement dès le code client validé.
            {inProgress > 0 ? ` ${formatFCFA(inProgress)} arriveront avec vos courses en cours.` : ''}
          </AppText>
          <AppPressable onPress={() => router.push('/payout-setup' as any)} style={styles.accountRow} accessibilityLabel="Compte de versement">
            <Smartphone size={18} color={colors.primary[700]} />
            <AppText variant="body" style={styles.flex} numberOfLines={1}>
              {payoutSettings ? `Versé sur ${network} · ${payoutSettings.phone}` : 'Ajouter un compte Wave, Orange ou MTN'}
            </AppText>
            <AppText variant="label" color={colors.primary[700]}>{payoutSettings ? 'Modifier' : 'Ajouter'}</AppText>
          </AppPressable>
          {balance > 0 && (
            <AppPressable
              onPress={() =>
                Linking.openURL(getSupportWhatsAppUrl(`Bonjour, j'ai ${formatFCFA(balance)} de gains de livraison non encore versés.`))
              }
              style={styles.supportLink}
            >
              <AppText variant="caption" color={colors.text.muted}>
                Rien reçu sous 24 h ? <AppText variant="caption" color={colors.primary[700]}>Prévenir le support</AppText>
              </AppText>
            </AppPressable>
          )}
        </View>

        <AppText variant="label" color={colors.text.muted} style={styles.section}>{meta.list}</AppText>
        <View style={styles.list}>
          {list.length === 0 ? (
            <AppText variant="caption" color={colors.text.muted} style={styles.empty}>
              Aucune course livrée sur cette période.
            </AppText>
          ) : (
            list.map((r, i) => (
              <View key={r.id} style={[styles.listRow, i > 0 && styles.divider]}>
                <View style={styles.flex}>
                  <AppText variant="body" numberOfLines={1}>{r.label}</AppText>
                  <AppText variant="caption" color={colors.text.muted}>
                    {period === 'day'
                      ? new Date(r.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ')
                      : formatDate(r.at, true)}
                    {r.grouped ? ' · groupée' : ''}
                  </AppText>
                </View>
                <AppText variant="bodyStrong" color={colors.status.successDark} style={styles.tnum}>+{formatFCFA(r.net)}</AppText>
              </View>
            ))
          )}
        </View>

        <AppText variant="label" color={colors.text.muted} style={styles.section}>VERSEMENTS</AppText>
        <View style={styles.list}>
          {!payouts || payouts.length === 0 ? (
            <AppText variant="caption" color={colors.text.muted} style={styles.empty}>
              Aucun versement pour le moment.
            </AppText>
          ) : (
            payouts.map((p: any, i: number) => (
              <View key={p.id} style={[styles.listRow, i > 0 && styles.divider]}>
                <ArrowDownRight size={16} color={colors.status.successDark} />
                <View style={styles.flex}>
                  <AppText variant="body">{formatFCFA(p.amount)}</AppText>
                  <AppText variant="caption" color={colors.text.muted}>{formatDate(p.created_at, true)}</AppText>
                </View>
                <StatusPill status={p.status} size="sm" />
              </View>
            ))
          )}
        </View>

        <AppText variant="caption" color={colors.text.muted} style={styles.lifetime}>
          Depuis le début : {formatFCFA(stats?.totalLifetimeEarnings || 0)} sur {stats?.totalCompletedRuns || 0} courses
        </AppText>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg.DEFAULT },
  header: { paddingHorizontal: spacing[4], paddingTop: spacing[3], paddingBottom: spacing[2] },
  scroll: { padding: spacing[4], paddingTop: spacing[1], gap: spacing[3], paddingBottom: spacing[8] },
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  segmented: { flexDirection: 'row', backgroundColor: colors.bg.subtle, borderRadius: radii.full, padding: 4, gap: 4 },
  segItem: { flex: 1, minHeight: 40, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center' },
  segItemOn: { backgroundColor: colors.bg.surface },
  card: { backgroundColor: colors.bg.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border.DEFAULT, padding: spacing[4], gap: 4 },
  bigGain: { fontSize: 34, lineHeight: 40, fontFamily: typography.families.extrabold, color: colors.status.successDark, fontVariant: ['tabular-nums'] },
  balanceCard: { backgroundColor: colors.primary[50], borderColor: colors.primary[100] },
  balance: { fontSize: 26, fontFamily: typography.families.extrabold, color: colors.text.DEFAULT, fontVariant: ['tabular-nums'] },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], marginTop: spacing[2], minHeight: 48, paddingHorizontal: spacing[3], borderRadius: 14, backgroundColor: colors.bg.surface },
  supportLink: { minHeight: 36, justifyContent: 'center' },
  section: { marginTop: spacing[2], fontFamily: typography.families.bold },
  list: { backgroundColor: colors.bg.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border.DEFAULT, paddingHorizontal: spacing[4] },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingVertical: 12 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border.subtle },
  empty: { paddingVertical: spacing[4] },
  tnum: { fontVariant: ['tabular-nums'] },
  lifetime: { textAlign: 'center', marginTop: spacing[2] },
});
