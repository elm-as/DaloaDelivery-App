import React, { useMemo, useState } from 'react';
import { View, ScrollView, RefreshControl, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { colors, showAlert } from '@daloa/ui';
import { Haptics, withTimeout, GPS_TIMEOUT_MS } from '@daloa/utils';
import { useDriverDailyStats, useAvailableRuns, useActiveDriverRun, deliveryService } from '@daloa/api';
import { AvailableDeliveryRun } from '@daloa/types';
import { useDriverAuth } from '../../src/context/DriverAuthContext';
import { DeliveryTopBar } from '../../src/components/DeliveryTopBar';
import { styles } from '../../src/components/livreur/livreurStyles';
import { isCurfewActive } from '../../src/utils/security';
import { DriverGuestView } from '../../src/components/livreur/DriverGuestView';
import { DriverHome } from '../../src/components/livreur/DriverHome';

export default function LivreurTabScreen() {
  const router = useRouter();
  const {
    driverProfile, isOnline, toggleOnlineStatus, isAuthenticated, driverLocation,
    refreshDriverProfile, isLoading, isAdmin,
  } = useDriverAuth();

  const [locating, setLocating] = useState(false);

  const { data: stats, refetch: refetchStats, isRefetching } = useDriverDailyStats(driverProfile?.id);
  const { data: availableRuns, isLoading: runsLoading, refetch: refetchRuns } = useAvailableRuns(
    driverLocation,
    isOnline
  );

  const runList: AvailableDeliveryRun[] = availableRuns || [];
  const { data: activeRun, refetch: refetchActive } = useActiveDriverRun(driverProfile?.id);

  const sortedRuns = useMemo(() => {
    const zones = driverProfile?.coverage_zones || [];
    if (zones.length === 0) return runList;

    const inZone = (run: AvailableDeliveryRun) => {
      const pickup = (run.pickupLocation || '').toLowerCase();
      const dropoff = (run.dropoffLocation || '').toLowerCase();
      return zones.some((z: string) => {
        const zone = z.toLowerCase();
        return pickup.includes(zone) || dropoff.includes(zone);
      });
    };

    return [...runList].sort((a, b) => Number(inZone(b)) - Number(inZone(a)));
  }, [runList, driverProfile?.coverage_zones]);

  const handleRefresh = async () => {
    await Promise.all([refetchStats(), refetchRuns(), refetchActive(), refreshDriverProfile()]);
  };

  const handleUpdateLocation = async () => {
    try {
      setLocating(true);
      Haptics.lightImpact();
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        showAlert('Localisation refusée', 'Activez le GPS dans les réglages pour recevoir les courses à proximité.');
        return;
      }
      const pos = await withTimeout(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        GPS_TIMEOUT_MS
      );
      if (!pos) {
        showAlert('Délai GPS dépassé', 'Impossible d’obtenir le signal GPS. Vérifiez que la localisation est active.');
        return;
      }
      if (driverProfile?.id) {
        await deliveryService.updateDriverLocation(driverProfile.id, {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        await refreshDriverProfile();
        Haptics.success();
        showAlert('Position actualisée', 'Votre position a été mise à jour.');
      }
    } catch (err: any) {
      showAlert('Erreur GPS', err?.message || 'Impossible de récupérer votre position.');
    } finally {
      setLocating(false);
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary.DEFAULT} />
      </SafeAreaView>
    );
  }

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.container}>
        <DeliveryTopBar />
        <DriverGuestView />
      </SafeAreaView>
    );
  }

  // Admin sans fiche livreur : cet accueil est celui d'un livreur, le sien est l'accueil public.
  if (isAdmin && !driverProfile) return <Redirect href="/(tabs)" />;

  const curfew = isCurfewActive();
  const hasLocation = Boolean(driverLocation || driverProfile?.current_location);

  return (
    <SafeAreaView style={styles.container}>
      <DeliveryTopBar />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.primary.DEFAULT}
            colors={[colors.primary.DEFAULT]}
          />
        }
      >
        <View style={styles.contentPad}>
          <DriverHome
            name={driverProfile?.name}
            zones={driverProfile?.coverage_zones || []}
            isOnline={isOnline}
            onToggleOnline={() => toggleOnlineStatus(!isOnline)}
            curfew={curfew}
            activeRun={activeRun as any}
            onOpenActiveRun={() => activeRun && router.push(`/run/${(activeRun as any).assignmentId}` as any)}
            runsToday={stats?.completedRunsToday || 0}
            earnedToday={stats?.earningsToday || 0}
            runs={sortedRuns}
            driverLocation={driverLocation}
            onOpenRuns={() => router.push('/(tabs)/available' as any)}
            balance={stats?.totalAvailableBalance || 0}
            onOpenGains={() => router.push('/(tabs)/earnings' as any)}
            rating={driverProfile?.total_reviews ? driverProfile?.rating : null}
            totalRuns={stats?.totalCompletedRuns ?? 0}
            hasLocation={hasLocation}
            locating={locating}
            onUpdateLocation={handleUpdateLocation}
            onOpenTraining={() => router.push('/training' as any)}
          />
        </View>
        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}
