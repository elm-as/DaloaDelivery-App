import React from 'react';
import { View, StyleSheet } from 'react-native';
import { AvailableDeliveryRun, Coordinates } from '@daloa/types';
import { AppText, AppPressable, BottomSheet, Button, colors, radii, spacing, typography } from '@daloa/ui';
import { formatFCFA, haversineDistance } from '@daloa/utils';
import { PRICING_CONFIG } from '@daloa/config';

/** « 600 m » ou « 2,3 km ». */
function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(100, Math.round((km * 1000) / 100) * 100)} m`;
  return `${km.toFixed(1).replace('.', ',')} km`;
}

/** Durée indicative d'une course : environ 3 min par km à moto, plus 5 min par arrêt. */
export function runMinutes(run: AvailableDeliveryRun): number {
  const stops = run.isGrouped ? Math.max(1, run.groupTotalStops || 1) : 1;
  return Math.max(10, Math.round((run.distanceKm * 3 + stops * 5) / 5) * 5);
}

export function distanceFromDriver(run: AvailableDeliveryRun, driver?: Coordinates | null): number | null {
  const c: any = driver;
  if (!c || typeof c.lat !== 'number' || !run.pickupCoordinates) return null;
  return haversineDistance({ lat: c.lat, lng: c.lng }, run.pickupCoordinates);
}

function activeStops(run: AvailableDeliveryRun) {
  return (run.groupedStops || []).filter((s) => s.status !== 'cancelled');
}

function fromLabel(run: AvailableDeliveryRun): string {
  const stops = activeStops(run);
  if (run.isGrouped && stops.length > 0) return stops.map((s) => s.shopName).join(', ');
  return `${run.sellerName} · ${run.pickupDistrict}`;
}

function Badge({ text, bg, fg }: { text: string; bg: string; fg: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <AppText variant="caption" color={fg} style={styles.badgeText}>{text}</AppText>
    </View>
  );
}

/** Carte d'une course disponible (maquette « Courses disponibles »). */
export function RunOfferCard({
  run,
  driverLocation,
  onPress,
}: {
  run: AvailableDeliveryRun;
  driverLocation?: Coordinates | null;
  onPress: () => void;
}) {
  const away = distanceFromDriver(run, driverLocation);
  const stops = run.isGrouped ? Math.max(activeStops(run).length, run.groupTotalStops || 1) : 1;
  const meta = [
    away != null ? `à ${formatDistance(away)}` : null,
    `${formatDistance(run.distanceKm)}${stops > 1 ? ' en tout' : ''}`,
    run.isExpress && run.payerRole === 'recipient' ? 'le destinataire paie' : `environ ${runMinutes(run)} min`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <AppPressable
      onPress={onPress}
      haptic="light"
      style={[styles.card, run.isGrouped && styles.cardGrouped]}
      accessibilityLabel={`Course à ${formatFCFA(run.driverNetGain)}, de ${fromLabel(run)} vers ${run.dropoffDistrict}`}
    >
      <View style={styles.topRow}>
        <View style={styles.badges}>
          {stops > 1 && <Badge text={`${stops} arrêts`} bg={colors.primary[50]} fg={colors.primary[700]} />}
          {Boolean(run.cashToCollect) && <Badge text="Espèces" bg={colors.status.warningLight} fg={colors.status.warningDark} />}
          {run.isFood && <Badge text="Repas, à livrer vite" bg={colors.status.errorLight} fg={colors.status.errorDark} />}
          {run.isExpress && <Badge text="Express" bg={colors.secondary[50]} fg={colors.secondary.DEFAULT} />}
        </View>
        <AppText style={styles.gain}>{formatFCFA(run.driverNetGain)}</AppText>
      </View>

      <View style={styles.route}>
        <View style={styles.routeRow}>
          <View style={[styles.dot, { backgroundColor: colors.primary.DEFAULT }]} />
          <AppText variant="body" numberOfLines={1} style={styles.flex}>{fromLabel(run)}</AppText>
        </View>
        <View style={styles.routeRow}>
          <View style={[styles.dot, { backgroundColor: colors.secondary.DEFAULT }]} />
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.flex}>
            {run.dropoffDistrict}
            {run.dropoffLocation && run.dropoffLocation !== run.dropoffDistrict ? `, ${run.dropoffLocation}` : ''}
          </AppText>
        </View>
      </View>

      <AppText variant="caption" color={colors.text.muted}>{meta}</AppText>
    </AppPressable>
  );
}

/** Modale « Accepter une course » : arrêts numérotés, gain, espèces à prévoir. */
export function AcceptRunSheet({
  run,
  visible,
  accepting,
  onClose,
  onAccept,
}: {
  run: AvailableDeliveryRun | null;
  visible: boolean;
  accepting: boolean;
  onClose: () => void;
  onAccept: () => void;
}) {
  if (!run) return null;
  const stops = activeStops(run);
  const grouped = run.isGrouped && stops.length > 1;
  const bonus = grouped ? (stops.length - 1) * PRICING_CONFIG.groupedDelivery.driverBonusPerStop : 0;
  const list = grouped
    ? stops.map((s, i) => ({ n: String(i + 1), name: s.shopName, sub: [s.district, s.address].filter(Boolean).join(', ') }))
    : [{ n: '1', name: run.sellerName, sub: run.pickupLocation }];
  const all = [...list, { n: 'C', name: `Client · ${run.buyerName}`, sub: `${run.dropoffDistrict}, ${run.dropoffLocation}` }];

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Accepter une course">
      <View style={styles.sheet}>
        <View style={styles.sheetHead}>
          <AppText variant="body" color={colors.text.body}>
            {grouped ? `Course groupée · ${stops.length} boutiques` : run.isExpress ? 'Course Express' : run.isFood ? 'Course repas' : 'Course'}
          </AppText>
          <View style={styles.sheetGain}>
            <AppText style={styles.gain}>{formatFCFA(run.driverNetGain)}</AppText>
            {bonus > 0 && (
              <AppText variant="caption" color={colors.status.successDark}>dont {formatFCFA(bonus)} de bonus arrêts</AppText>
            )}
          </View>
        </View>

        <View style={styles.stops}>
          {all.map((s, i) => (
            <View key={`${s.n}-${i}`} style={styles.stopRow}>
              <View style={styles.stopRail}>
                <View style={[styles.stopNum, { backgroundColor: s.n === 'C' ? colors.secondary.DEFAULT : colors.primary.DEFAULT }]}>
                  <AppText variant="caption" color={colors.text.inverse} style={styles.stopNumText}>{s.n}</AppText>
                </View>
                {i < all.length - 1 && <View style={styles.stopLine} />}
              </View>
              <View style={styles.flex}>
                <AppText variant="bodyStrong" numberOfLines={1}>{s.name}</AppText>
                {Boolean(s.sub) && <AppText variant="caption" color={colors.text.muted} numberOfLines={2}>{s.sub}</AppText>}
              </View>
            </View>
          ))}
        </View>

        {Boolean(run.cashToCollect) && (
          <View style={styles.cashBox}>
            <AppText variant="body" color={colors.text.DEFAULT}>
              {run.cashAt === 'pickup' ? 'L’expéditeur paie ' : 'Le client paie '}
              <AppText variant="bodyStrong">{formatFCFA(run.cashToCollect || 0)} en espèces</AppText>
              {run.cashAt === 'pickup' ? ' au ramassage.' : '. Prévoyez de la monnaie.'}
            </AppText>
          </View>
        )}

        <AppText variant="caption" color={colors.text.muted}>
          {formatDistance(run.distanceKm)}
          {grouped ? ' en tout' : ''} · environ {runMinutes(run)} min
          {grouped ? ' · ordre des arrêts calculé pour vous' : ''}
        </AppText>

        <View style={styles.actions}>
          <Button title="Passer" variant="outline" onPress={onClose} style={styles.skip} />
          <Button title="Accepter la course" variant="primary" onPress={onAccept} loading={accepting} style={styles.flex} />
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: {
    backgroundColor: colors.bg.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    padding: spacing[4],
    gap: spacing[2],
    marginBottom: spacing[3],
  },
  cardGrouped: { borderWidth: 2, borderColor: colors.primary.DEFAULT },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[2] },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, flex: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radii.full },
  badgeText: { fontFamily: typography.families.bold },
  gain: { fontSize: 22, fontFamily: typography.families.extrabold, color: colors.status.successDark, fontVariant: ['tabular-nums'] },
  route: { gap: 6 },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  dot: { width: 8, height: 8, borderRadius: 4 },
  sheet: { padding: spacing[4], gap: spacing[3] },
  sheetHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing[2] },
  sheetGain: { alignItems: 'flex-end' },
  stops: { gap: 0 },
  stopRow: { flexDirection: 'row', gap: spacing[3] },
  stopRail: { alignItems: 'center', width: 26 },
  stopNum: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  stopNumText: { fontFamily: typography.families.bold },
  stopLine: { width: 2, flex: 1, minHeight: 14, backgroundColor: colors.border.DEFAULT, marginVertical: 2 },
  cashBox: {
    padding: spacing[3],
    borderRadius: radii.lg,
    backgroundColor: colors.primary[50],
    borderWidth: 1,
    borderColor: colors.primary[100],
  },
  actions: { flexDirection: 'row', gap: spacing[2], marginTop: spacing[1] },
  skip: { minWidth: 110 },
});
