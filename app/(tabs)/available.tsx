import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, Redirect, useFocusEffect } from 'expo-router';
import { useDriverAuth } from '../../src/context/DriverAuthContext';
import { useAvailableRuns, deliveryService } from '@daloa/api';
import { AvailableDeliveryRun } from '@daloa/types';
import { colors, radii, spacing, typography, Skeleton, Button, showAlert } from '@daloa/ui';
import { Zap, AlertCircle, ArrowLeft, Moon, List, MapPin } from 'lucide-react-native';
import { Haptics, isLocationInDaloa } from '@daloa/utils';
import { DALOA_CENTER } from '@daloa/config';
import { DeliveryMap } from '../../src/components/map/DeliveryMap';
import { RunOfferCard, AcceptRunSheet, distanceFromDriver } from '../../src/components/runs/RunOffer';
import { isCurfewActive } from '../../src/utils/security';
import { runAlertEngine } from '../../src/services/runAlertEngine';

export default function AvailableRunsScreen() {
  const router = useRouter();
  const { driverProfile, isOnline, driverLocation, toggleOnlineStatus, isAuthenticated, isLoading: authLoading } = useDriverAuth();
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [offer, setOffer] = useState<AvailableDeliveryRun | null>(null);
  const [view, setView] = useState<'liste' | 'carte'>('liste');

  const { data: runs, isLoading, refetch, isRefetching } = useAvailableRuns(
    driverLocation,
    isOnline
  );

  // Les plus proches d'abord ; sans position, celles de mes zones d'abord.
  const runList = useMemo(() => {
    const list = [...(runs || [])];
    const zones = (driverProfile?.coverage_zones || []).map((z: string) => z.toLowerCase());
    const inZone = (r: AvailableDeliveryRun) =>
      zones.some((z: string) => `${r.pickupLocation} ${r.dropoffLocation}`.toLowerCase().includes(z));
    return list.sort((a, b) => {
      const da = distanceFromDriver(a, driverLocation);
      const db = distanceFromDriver(b, driverLocation);
      if (da != null && db != null) return da - db;
      return Number(inZone(b)) - Number(inZone(a));
    });
  }, [runs, driverLocation, driverProfile?.coverage_zones]);

  const mapDrivers = useMemo(() => {
    const c: any = driverLocation || driverProfile?.current_location;
    if (!c || typeof c.lat !== 'number' || typeof c.lng !== 'number') return [];
    const ok = isLocationInDaloa(c.lat, c.lng);
    return [{
      id: driverProfile?.id || 'me',
      name: driverProfile?.name || 'Ma position',
      vehicle: driverProfile?.vehicle_type || 'Moto',
      rating: Number(driverProfile?.rating) || 5,
      lat: ok ? c.lat : DALOA_CENTER.lat,
      lng: ok ? c.lng : DALOA_CENTER.lng,
    }];
  }, [driverLocation, driverProfile]);

  const mapOrders = useMemo(
    () =>
      runList.flatMap((run) =>
        run.pickupCoordinates
          ? [{ id: run.assignmentId, netPrice: run.driverNetGain, pickup: run.pickupLocation, dropoff: run.dropoffLocation, lat: run.pickupCoordinates.lat, lng: run.pickupCoordinates.lng }]
          : []
      ),
    [runList]
  );

  const handleBack = () => {
    Haptics.lightImpact();
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/livreur');
    }
  };

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  const handleAcceptRun = async (assignmentId: string) => {
    runAlertEngine.stopCurrentAlert(assignmentId);

    if (isCurfewActive()) {
      showAlert(
        'Sécurité Nocturne',
        'Les livraisons sont suspendues entre 22h30 et 05h30 pour votre sécurité.'
      );
      return;
    }
    if (!driverProfile?.id) {
      showAlert('Erreur', 'Profil livreur introuvable.');
      return;
    }

    try {
      setAcceptingId(assignmentId);
      await deliveryService.acceptRun(assignmentId, driverProfile.id);
      Haptics.success();
      setOffer(null);
      await refetch();
      router.push(`/run/${assignmentId}` as any);
    } catch (err: any) {
      setOffer(null);
      showAlert(
        'Acceptation impossible',
        err?.message || 'Un autre livreur vient d’accepter cette course.'
      );
      refetch();
    } finally {
      setAcceptingId(null);
    }
  };

  if (authLoading) {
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

  if (!driverProfile) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity accessibilityLabel="Retour" hitSlop={4} onPress={handleBack} style={styles.backBtn} activeOpacity={0.7}>
            <ArrowLeft size={22} color={colors.text.DEFAULT} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Courses Disponibles</Text>
        </View>
        <View style={styles.missingProfileBox}>
          <AlertCircle size={44} color={colors.primary.DEFAULT} />
          <Text style={styles.missingTitle}>Espace Livreur Partenaire</Text>
          <Text style={styles.missingSub}>
            Vous êtes connecté, mais vous devez enregistrer votre fiche coursier pour voir et accepter des livraisons.
          </Text>
          <View style={styles.missingActions}>
            <Button
              title="Devenir Livreur Partenaire"
              variant="primary"
              size="md"
              onPress={() => router.push('/auth/register' as any)}
            />
            <View style={{ height: 10 }} />
            <Button
              title="Retour à l'accueil"
              variant="outline"
              size="md"
              onPress={() => router.replace('/(tabs)')}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Courses</Text>
          <Text style={styles.headerSub}>
            {driverLocation ? 'Les plus proches d’abord' : 'Celles de vos zones d’abord'}
          </Text>
        </View>
        {isOnline && !isCurfewActive() && runList.length > 0 && (
          <View style={styles.segmented}>
            <TouchableOpacity
              hitSlop={4}
              onPress={() => { Haptics.selection(); setView('liste'); }}
              style={[styles.segItem, view === 'liste' && styles.segItemOn]}
              accessibilityLabel="Voir la liste"
            >
              <List size={16} color={view === 'liste' ? colors.primary[700] : colors.text.muted} />
            </TouchableOpacity>
            <TouchableOpacity
              hitSlop={4}
              onPress={() => { Haptics.selection(); setView('carte'); }}
              style={[styles.segItem, view === 'carte' && styles.segItemOn]}
              accessibilityLabel="Voir la carte"
            >
              <MapPin size={16} color={view === 'carte' ? colors.primary[700] : colors.text.muted} />
            </TouchableOpacity>
          </View>
        )}
      </View>

      {isCurfewActive() ? (
        <View style={styles.curfewBox}>
          <Moon size={36} color={colors.primary[700]} />
          <Text style={styles.curfewTitle}>Pause de nuit</Text>
          <Text style={styles.curfewSub}>
            Pas de nouvelles courses entre 22 h 30 et 5 h 30, pour votre sécurité. Reprise à 5 h 30.
          </Text>
          <View style={{ marginTop: 14 }}>
            <Button title="Faire une course d’essai" variant="outline" size="md" onPress={() => router.push('/training' as any)} />
          </View>
        </View>
      ) : !isOnline ? (
        <View style={styles.offlineBox}>
          <AlertCircle size={38} color={colors.categories.home.text} />
          <Text style={styles.offlineTitle}>Vous êtes hors ligne</Text>
          <Text style={styles.offlineSub}>
            Passez en ligne pour voir les courses et en accepter.
          </Text>
          <View style={{ marginTop: 14 }}>
            <Button
              title="Passer en ligne"
              variant="primary"
              size="md"
              onPress={() => toggleOnlineStatus(true)}
            />
          </View>
        </View>
      ) : view === 'carte' && runList.length > 0 ? (
        <View style={{ flex: 1, padding: 14 }}>
          <DeliveryMap drivers={mapDrivers} orders={mapOrders} height={460} />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={colors.primary.DEFAULT}
              colors={[colors.primary.DEFAULT]}
            />
          }
        >
          {isLoading ? (
            <View style={{ gap: 12 }}>
              <Skeleton width="100%" height={160} borderRadius={radii.xl} />
              <Skeleton width="100%" height={160} borderRadius={radii.xl} />
            </View>
          ) : runList.length === 0 ? (
            <View style={styles.emptyBox}>
              <Zap size={44} color={colors.grey[300]} />
              <Text style={styles.emptyTitle}>Aucune course pour le moment</Text>
              <Text style={styles.emptySub}>
                Restez en ligne : une alerte sonne dès qu’une course arrive près de vous.
              </Text>
              <View style={{ marginTop: 14, gap: 10 }}>
                <Button title="Faire une course d’essai" variant="primary" size="md" onPress={() => router.push('/training' as any)} />
                <Button title="Actualiser" variant="outline" size="md" onPress={() => refetch()} />
              </View>
            </View>
          ) : (
            runList.map((run: AvailableDeliveryRun) => (
              <RunOfferCard
                key={run.assignmentId}
                run={run}
                driverLocation={driverLocation}
                onPress={() => {
                  runAlertEngine.stopCurrentAlert(run.assignmentId);
                  setOffer(run);
                }}
              />
            ))
          )}
        </ScrollView>
      )}

      <AcceptRunSheet
        run={offer}
        visible={Boolean(offer)}
        accepting={Boolean(offer && acceptingId === offer.assignmentId)}
        onClose={() => setOffer(null)}
        onAccept={() => offer && handleAcceptRun(offer.assignmentId)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.DEFAULT,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing[4],
    paddingTop: spacing[3],
    paddingBottom: spacing[3],
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg.subtle,
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: typography.families.extrabold,
    color: colors.text.DEFAULT,
  },
  headerSub: { fontSize: 13, fontFamily: typography.families.normal, color: colors.text.muted },
  segmented: { flexDirection: 'row', backgroundColor: colors.bg.subtle, borderRadius: radii.full, padding: 3, gap: 2 },
  segItem: { width: 44, height: 38, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center' },
  segItemOn: { backgroundColor: colors.bg.surface },
  loadingCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg.surface,
  },
  missingProfileBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing[6],
    backgroundColor: colors.grey[50],
  },
  missingTitle: {
    fontSize: 18,
    fontFamily: typography.families.extrabold,
    color: colors.text.DEFAULT,
    marginTop: 14,
    textAlign: 'center',
  },
  missingSub: {
    fontSize: 13,
    color: colors.grey[600],
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 19,
    maxWidth: 290,
  },
  missingActions: {
    width: '100%',
    maxWidth: 280,
    marginTop: 20,
  },
  badgeCount: {
    backgroundColor: colors.primary[50],
    borderWidth: 1,
    borderColor: colors.primary[100],
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.full,
  },
  badgeText: {
    fontSize: 11,
    fontFamily: typography.families.extrabold,
    color: colors.primary[700],
    fontVariant: ['tabular-nums'],
  },
  scrollContent: {
    padding: 14,
    backgroundColor: colors.bg.DEFAULT,
  },
  curfewBox: { alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.primary[50], borderWidth: 1, borderColor: colors.primary[100], borderRadius: radii.xl, margin: spacing[4] },
  curfewTitle: { fontSize: 17, fontFamily: typography.families.extrabold, color: colors.text.DEFAULT, marginTop: 12 },
  curfewSub: { fontSize: 13, color: colors.text.body, textAlign: 'center', marginTop: 6, lineHeight: 18, maxWidth: 280 },
  offlineBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.bg.DEFAULT },
  offlineTitle: { fontSize: 17, fontFamily: typography.families.extrabold, color: colors.text.DEFAULT, marginTop: 12 },
  offlineSub: { fontSize: 13, color: colors.grey[600], textAlign: 'center', marginTop: 6, lineHeight: 18, maxWidth: 260 },
  emptyBox: { alignItems: 'center', justifyContent: 'center', padding: 40, marginTop: 40 },
  emptyTitle: { fontSize: 16, fontFamily: typography.families.extrabold, color: colors.text.DEFAULT, marginTop: 12 },
  emptySub: { fontSize: 13, color: colors.grey[500], textAlign: 'center', marginTop: 4, maxWidth: 250, lineHeight: 17 },
});
