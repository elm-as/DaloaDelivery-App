import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, Redirect } from 'expo-router';
import { useDriverAuth } from '../../src/context/DriverAuthContext';
import { supabase } from '@daloa/api';
import { colors, radii, typography } from '@daloa/ui';
import { ChevronLeft, Package } from 'lucide-react-native';
import { formatFCFA } from '@daloa/utils';
import { PRICING_CONFIG } from '@daloa/config';
import { HistoryRunCard } from '../../src/components/history/HistoryRunCard';

export default function HistoryScreen() {
  const router = useRouter();
  const { driverProfile, isAuthenticated, isLoading: authLoading } = useDriverAuth();
  const [activeRuns, setActiveRuns] = useState<any[]>([]);
  const [historyRuns, setHistoryRuns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchHistory = async () => {
    if (!driverProfile?.id) return;
    try {
      const select = '*, orders:order_id(id, listings:listing_id(title))';

      const [enCours, terminees] = await Promise.all([
        supabase
          .from('delivery_assignments')
          .select(select)
          .eq('delivery_person_id', driverProfile.id)
          .in('status', ['pending_seller_confirmation', 'awaiting_pickup', 'accepted', 'picked_up', 'in_transit'])
          .order('created_at', { ascending: false }),
        supabase
          .from('delivery_assignments')
          .select(select)
          .eq('delivery_person_id', driverProfile.id)
          .in('status', ['delivered', 'auto_released', 'disputed', 'cancelled'])
          .order('created_at', { ascending: false }),
      ]);

      if (enCours.error) throw enCours.error;
      if (terminees.error) throw terminees.error;
      setActiveRuns(enCours.data || []);
      setHistoryRuns(terminees.data || []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [driverProfile?.id]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchHistory();
  };

  if (authLoading || loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingCenter}>
          <ActivityIndicator size="large" color={colors.primary.DEFAULT} />
        </View>
      </SafeAreaView>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/(tabs)" />;
  }

  const RATE = PRICING_CONFIG.delivery.driverCommissionRate;
  const net = (r: any) => {
    const p = Number(r.delivery_price) || 0;
    return p - Math.round(p * RATE);
  };
  const doneAt = (r: any) => String(r.delivered_at || r.updated_at || r.created_at);
  const isDone = (r: any) => r.status === 'delivered' || r.status === 'auto_released';
  const delivered = historyRuns.filter(isDone);
  const successRate = historyRuns.length > 0 ? Math.round((delivered.length / historyRuns.length) * 100) : null;

  const shortPlace = (s?: string | null) => String(s || '').split(' (')[0].trim();
  const district = (s?: string | null) => String(s || '').match(/\(([^)]+)\)\s*$/)?.[1]?.trim() || shortPlace(s);
  const label = (r: any) => {
    const stops = r.is_grouped ? Number(r.group_total_stops) || 1 : 1;
    const from = stops > 1 ? `${stops} boutiques` : r.is_express ? 'Express' : shortPlace(r.pickup_location) || 'Course';
    return `${from} vers ${district(r.dropoff_location) || 'le client'}`;
  };
  const sub = (r: any) => {
    if (r.status === 'disputed') return 'Litige en cours';
    if (r.status === 'cancelled') return 'Annulée';
    return `Livré${r.is_grouped ? ' · groupée' : ''}`;
  };

  const dayKey = (iso: string) => new Date(iso).toDateString();
  const dayLabel = (iso: string) => {
    const d = new Date(iso);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'AUJOURD’HUI';
    if (d.toDateString() === yesterday.toDateString()) return 'HIER';
    return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' }).toUpperCase();
  };
  const days: { key: string; label: string; total: number; runs: any[] }[] = [];
  [...historyRuns]
    .sort((a, b) => doneAt(b).localeCompare(doneAt(a)))
    .forEach((r) => {
      const k = dayKey(doneAt(r));
      let g = days.find((x) => x.key === k);
      if (!g) {
        g = { key: k, label: dayLabel(doneAt(r)), total: 0, runs: [] };
        days.push(g);
      }
      g.runs.push(r);
      if (isDone(r)) g.total += net(r);
    });

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile' as any))}
          style={styles.backBtn}
          accessibilityLabel="Retour"
        >
          <ChevronLeft size={22} color={colors.text.DEFAULT} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Historique</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary.DEFAULT}
            colors={[colors.primary.DEFAULT]}
          />
        }
      >
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{delivered.length}</Text>
            <Text style={styles.statLabel}>courses</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{successRate != null ? `${successRate} %` : '0 %'}</Text>
            <Text style={styles.statLabel}>réussies</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statValue}>
              {driverProfile?.total_reviews ? Number(driverProfile.rating).toFixed(1).replace('.', ',') : 'Nouveau'}
            </Text>
            <Text style={styles.statLabel}>note</Text>
          </View>
        </View>

        {activeRuns.length > 0 && (
          <>
            <Text style={styles.dayLabel}>EN COURS</Text>
            {activeRuns.map((run) => (
              <HistoryRunCard key={run.id} run={run} isInProgressTab onPress={() => router.push(`/run/${run.id}` as any)} />
            ))}
          </>
        )}

        {days.length === 0 && activeRuns.length === 0 ? (
          <View style={styles.emptyCard}>
            <Package size={30} color={colors.grey[300]} />
            <Text style={styles.emptyTitle}>Aucune course pour l’instant</Text>
            <Text style={styles.emptySub}>Vos courses terminées apparaîtront ici, jour par jour.</Text>
            <TouchableOpacity style={styles.emptyBtn} activeOpacity={0.8} onPress={() => router.push('/(tabs)/available' as any)}>
              <Text style={styles.emptyBtnText}>Voir les courses disponibles</Text>
            </TouchableOpacity>
          </View>
        ) : (
          days.map((d) => (
            <View key={d.key}>
              <View style={styles.dayHead}>
                <Text style={styles.dayLabel}>{d.label}</Text>
                <Text style={styles.dayTotal}>{formatFCFA(d.total)}</Text>
              </View>
              <View style={styles.dayCard}>
                {d.runs.map((r, idx) => (
                  <TouchableOpacity
                    key={r.id}
                    onPress={() => router.push(`/run/${r.id}` as any)}
                    style={[styles.row, idx > 0 && styles.rowBorder]}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.dot, { backgroundColor: isDone(r) ? colors.status.successDark : colors.status.warningDark }]} />
                    <View style={styles.flex1}>
                      <Text style={styles.rowLabel} numberOfLines={1}>{label(r)}</Text>
                      <Text style={styles.rowSub}>{sub(r)}</Text>
                    </View>
                    {isDone(r) && <Text style={styles.rowGain}>+{formatFCFA(net(r))}</Text>}
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg.DEFAULT },
  loadingCenter: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg.DEFAULT },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8 },
  backBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 24, fontFamily: typography.families.extrabold, color: colors.text.DEFAULT },
  scrollContent: { padding: 16, paddingTop: 4, gap: 12, paddingBottom: 40 },
  flex1: { flex: 1, minWidth: 0 },
  statsRow: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, backgroundColor: colors.bg.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border.DEFAULT, paddingVertical: 14, alignItems: 'center' },
  statValue: { fontSize: 22, fontFamily: typography.families.extrabold, color: colors.text.DEFAULT, fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: 12, fontFamily: typography.families.normal, color: colors.text.muted },
  dayHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginBottom: 6 },
  dayLabel: { fontSize: 12, fontFamily: typography.families.bold, color: colors.text.muted, letterSpacing: 0.4 },
  dayTotal: { fontSize: 13, fontFamily: typography.families.bold, color: colors.text.DEFAULT, fontVariant: ['tabular-nums'] },
  dayCard: { backgroundColor: colors.bg.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border.DEFAULT, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 10 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border.subtle },
  dot: { width: 10, height: 10, borderRadius: 5 },
  rowLabel: { fontSize: 15, fontFamily: typography.families.semibold, color: colors.text.DEFAULT },
  rowSub: { fontSize: 12.5, fontFamily: typography.families.normal, color: colors.text.muted },
  rowGain: { fontSize: 15, fontFamily: typography.families.bold, color: colors.status.successDark, fontVariant: ['tabular-nums'] },
  emptyCard: { alignItems: 'center', gap: 6, padding: 28, backgroundColor: colors.bg.surface, borderRadius: radii.xl, borderWidth: 1, borderColor: colors.border.DEFAULT },
  emptyTitle: { fontSize: 16, fontFamily: typography.families.extrabold, color: colors.text.DEFAULT, marginTop: 6 },
  emptySub: { fontSize: 13, fontFamily: typography.families.normal, color: colors.text.muted, textAlign: 'center' },
  emptyBtn: { marginTop: 10, minHeight: 44, paddingHorizontal: 16, borderRadius: radii.full, borderWidth: 1, borderColor: colors.border.DEFAULT, justifyContent: 'center' },
  emptyBtnText: { fontSize: 14, fontFamily: typography.families.semibold, color: colors.text.DEFAULT },
});
