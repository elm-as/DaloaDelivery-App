import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { ChevronRight, MapPin, Moon, Navigation, Star, Target, Wallet } from 'lucide-react-native';
import { AvailableDeliveryRun, Coordinates } from '@daloa/types';
import { AppPressable, AppText, BottomSheet, colors, radii, spacing, typography } from '@daloa/ui';
import { formatFCFA, Haptics } from '@daloa/utils';
import { distanceFromDriver } from '../runs/RunOffer';

const GOAL_KEY = 'driver_daily_goal';
const GOAL_CHOICES = [4, 6, 8, 10, 12, 15];

/** Objectif du jour choisi par le livreur, gardé sur le téléphone. */
export function useDailyGoal(): [number, (n: number) => void] {
  const [goal, setGoal] = useState(8);
  useEffect(() => {
    (async () => {
      try {
        const raw = Platform.OS === 'web' ? globalThis.localStorage?.getItem(GOAL_KEY) : await SecureStore.getItemAsync(GOAL_KEY);
        const n = Number(raw);
        if (n > 0) setGoal(n);
      } catch {
        // valeur par défaut
      }
    })();
  }, []);
  const save = (n: number) => {
    setGoal(n);
    try {
      if (Platform.OS === 'web') globalThis.localStorage?.setItem(GOAL_KEY, String(n));
      else SecureStore.setItemAsync(GOAL_KEY, String(n));
    } catch {
      // sans gravité
    }
  };
  return [goal, save];
}

function initials(name?: string | null) {
  return (name || 'L')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
}

function formatDistance(km: number) {
  return km < 1 ? `${Math.max(100, Math.round((km * 1000) / 100) * 100)} m` : `${km.toFixed(1).replace('.', ',')} km`;
}

interface Props {
  name?: string | null;
  zones: string[];
  isOnline: boolean;
  onToggleOnline: () => void;
  curfew: boolean;
  activeRun?: { assignmentId: string; status: string; dropoffDistrict?: string; isGrouped?: boolean } | null;
  onOpenActiveRun: () => void;
  runsToday: number;
  earnedToday: number;
  runs: AvailableDeliveryRun[];
  driverLocation?: Coordinates | null;
  onOpenRuns: () => void;
  balance: number;
  onOpenGains: () => void;
  rating?: number | null;
  totalRuns?: number;
  hasLocation: boolean;
  locating: boolean;
  onUpdateLocation: () => void;
}

/** Accueil livreur (maquette « Accueil livreur »). */
export function DriverHome(p: Props) {
  const [goal, setGoal] = useDailyGoal();
  const [goalSheet, setGoalSheet] = useState(false);
  const left = Math.max(0, goal - p.runsToday);
  const progress = Math.min(1, p.runsToday / Math.max(1, goal));

  const nearest = p.runs
    .map((r) => distanceFromDriver(r, p.driverLocation))
    .filter((d): d is number => d != null)
    .sort((a, b) => a - b)[0];
  const groupedCount = p.runs.filter((r) => r.isGrouped).length;
  const runsSub = [
    nearest != null ? `La plus proche à ${formatDistance(nearest)}` : null,
    groupedCount > 0 ? `dont ${groupedCount} groupée${groupedCount > 1 ? 's' : ''}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={styles.wrap}>
      <View style={styles.hello}>
        <View style={styles.avatar}>
          <AppText style={styles.avatarText}>{initials(p.name)}</AppText>
        </View>
        <View>
          <AppText variant="caption" color={colors.text.muted}>Bonjour</AppText>
          <AppText variant="h2" numberOfLines={1}>{p.name || 'Livreur'}</AppText>
        </View>
      </View>

      {p.activeRun && (
        <AppPressable onPress={p.onOpenActiveRun} style={styles.activeRun} accessibilityLabel="Reprendre la course en cours">
          <Navigation size={20} color={colors.text.inverse} />
          <View style={styles.flex}>
            <AppText variant="bodyStrong" color={colors.text.inverse}>Course en cours</AppText>
            <AppText variant="caption" color={colors.text.inverse}>
              {p.activeRun.status === 'in_transit' ? 'En route vers le client' : 'Collecte en cours'}
              {p.activeRun.dropoffDistrict ? ` · ${p.activeRun.dropoffDistrict}` : ''}
            </AppText>
          </View>
          <ChevronRight size={20} color={colors.text.inverse} />
        </AppPressable>
      )}

      {/* En ligne */}
      <AppPressable
        onPress={() => {
          Haptics.mediumImpact();
          p.onToggleOnline();
        }}
        style={[styles.card, styles.onlineCard, p.isOnline && styles.onlineCardOn]}
        accessibilityRole="switch"
        accessibilityState={{ checked: p.isOnline }}
        accessibilityLabel={p.isOnline ? 'Passer hors ligne' : 'Passer en ligne'}
      >
        <View style={styles.flex}>
          <AppText variant="title">{p.isOnline ? 'Vous êtes en ligne' : 'Vous êtes hors ligne'}</AppText>
          <AppText variant="caption" color={colors.text.body}>
            {p.isOnline
              ? p.zones.length > 0
                ? `Vous recevez les courses de ${p.zones.slice(0, 3).join(', ')}`
                : 'Vous recevez les courses de Daloa'
              : 'Touchez pour recevoir des courses'}
          </AppText>
        </View>
        <View style={[styles.switch, p.isOnline && styles.switchOn]}>
          <View style={[styles.knob, p.isOnline && styles.knobOn]} />
        </View>
      </AppPressable>

      {p.curfew && (
        <View style={[styles.card, styles.curfew]}>
          <Moon size={20} color={colors.primary[700]} />
          <AppText variant="caption" color={colors.text.body} style={styles.flex}>
            Pause de nuit : pas de nouvelles courses entre 22 h 30 et 5 h 30. Reprise à 5 h 30.
          </AppText>
        </View>
      )}

      {/* Objectif du jour */}
      <AppPressable onPress={() => setGoalSheet(true)} style={styles.card} accessibilityLabel="Changer mon objectif du jour">
        <View style={styles.row}>
          <Target size={18} color={colors.primary[700]} />
          <AppText variant="bodyStrong" style={styles.flex}>Objectif du jour</AppText>
          <AppText variant="body" color={colors.text.body}>
            {p.runsToday} course{p.runsToday > 1 ? 's' : ''} sur {goal}
          </AppText>
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
        <View style={styles.rowBetween}>
          <AppText variant="caption" color={colors.text.muted}>Gagné aujourd’hui</AppText>
          <AppText style={styles.earned}>{formatFCFA(p.earnedToday)}</AppText>
        </View>
        <AppText variant="caption" color={left === 0 ? colors.status.successDark : colors.text.muted}>
          {left === 0 ? 'Objectif atteint, bravo !' : `Encore ${left} course${left > 1 ? 's' : ''} pour atteindre votre objectif`}
        </AppText>
      </AppPressable>

      {/* Courses disponibles */}
      {p.isOnline && !p.curfew && (
        <AppPressable onPress={p.onOpenRuns} style={[styles.card, styles.runsCard]} accessibilityLabel="Voir les courses disponibles">
          <View style={styles.flex}>
            <AppText variant="title">
              {p.runs.length === 0 ? 'Aucune course pour le moment' : `${p.runs.length} course${p.runs.length > 1 ? 's' : ''} disponible${p.runs.length > 1 ? 's' : ''}`}
            </AppText>
            <AppText variant="caption" color={colors.text.body}>
              {p.runs.length === 0 ? 'Une alerte sonne dès qu’une course arrive.' : runsSub || 'Touchez pour les voir'}
            </AppText>
          </View>
          <ChevronRight size={20} color={colors.primary[700]} />
        </AppPressable>
      )}

      <View style={styles.tiles}>
        <AppPressable onPress={p.onOpenGains} style={[styles.card, styles.tile]} accessibilityLabel="Voir mes gains">
          <Wallet size={18} color={colors.status.successDark} />
          <AppText variant="caption" color={colors.text.muted}>Solde à retirer</AppText>
          <AppText style={styles.tileValue}>{formatFCFA(p.balance)}</AppText>
          <AppText variant="caption" color={colors.text.muted}>sur Mobile Money</AppText>
        </AppPressable>
        <View style={[styles.card, styles.tile]}>
          <Star size={18} color={colors.primary.DEFAULT} />
          <AppText variant="caption" color={colors.text.muted}>Note</AppText>
          <AppText style={styles.tileValue}>{p.rating != null ? Number(p.rating).toFixed(1).replace('.', ',') : 'Nouveau'}</AppText>
          <AppText variant="caption" color={colors.text.muted}>sur {p.totalRuns ?? 0} course{(p.totalRuns ?? 0) > 1 ? 's' : ''}</AppText>
        </View>
      </View>

      <AppPressable onPress={p.onUpdateLocation} disabled={p.locating} style={styles.locRow} accessibilityLabel="Mettre à jour ma position">
        <MapPin size={16} color={p.hasLocation ? colors.status.successDark : colors.primary[700]} />
        <AppText variant="caption" color={colors.text.body} style={styles.flex}>
          {p.locating ? 'Recherche du signal GPS…' : p.hasLocation ? 'Position connue' : 'Position inconnue : les courses proches ne s’affichent pas en premier'}
        </AppText>
        <AppText variant="label" color={colors.primary[700]}>Mettre à jour</AppText>
      </AppPressable>

      <BottomSheet visible={goalSheet} onClose={() => setGoalSheet(false)} title="Objectif du jour">
        <View style={styles.goalSheet}>
          <AppText variant="body" color={colors.text.body}>Combien de courses voulez-vous faire aujourd’hui ?</AppText>
          <View style={styles.goalGrid}>
            {GOAL_CHOICES.map((n) => (
              <AppPressable
                key={n}
                haptic="selection"
                onPress={() => {
                  setGoal(n);
                  setGoalSheet(false);
                }}
                style={[styles.goalChip, n === goal && styles.goalChipOn]}
              >
                <AppText variant="bodyStrong" color={n === goal ? colors.primary[700] : colors.text.DEFAULT}>{n}</AppText>
              </AppPressable>
            ))}
          </View>
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing[3] },
  flex: { flex: 1, minWidth: 0 },
  hello: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], marginBottom: spacing[1] },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary[50], alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 17, fontFamily: typography.families.bold, color: colors.primary[700] },
  activeRun: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    padding: spacing[4],
    borderRadius: 18,
    backgroundColor: colors.primary.DEFAULT,
    minHeight: 56,
  },
  card: { backgroundColor: colors.bg.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border.DEFAULT, padding: spacing[4], gap: spacing[2] },
  onlineCard: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  onlineCardOn: { backgroundColor: colors.status.successLight, borderColor: colors.status.successBorder ?? colors.status.successLight },
  switch: { width: 56, height: 32, borderRadius: 16, backgroundColor: colors.grey[300], padding: 3, justifyContent: 'center' },
  switchOn: { backgroundColor: colors.status.success },
  knob: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.bg.surface },
  knobOn: { transform: [{ translateX: 24 }] },
  curfew: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], backgroundColor: colors.primary[50], borderColor: colors.primary[100] },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  rowBetween: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  track: { height: 10, borderRadius: 5, backgroundColor: colors.bg.subtle, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5, backgroundColor: colors.primary.DEFAULT },
  earned: { fontSize: 22, fontFamily: typography.families.extrabold, color: colors.status.successDark, fontVariant: ['tabular-nums'] },
  runsCard: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], backgroundColor: colors.primary[50], borderColor: colors.primary[100] },
  tiles: { flexDirection: 'row', gap: spacing[3] },
  tile: { flex: 1, gap: 2 },
  tileValue: { fontSize: 20, fontFamily: typography.families.extrabold, color: colors.text.DEFAULT, fontVariant: ['tabular-nums'] },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], minHeight: 44, paddingHorizontal: spacing[1] },
  goalSheet: { padding: spacing[4], gap: spacing[3] },
  goalGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  goalChip: {
    width: 64,
    height: 52,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg.surface,
  },
  goalChipOn: { borderColor: colors.primary.DEFAULT, borderWidth: 2, backgroundColor: colors.primary[50] },
});
