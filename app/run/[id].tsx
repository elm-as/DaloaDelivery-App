import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AlertTriangle, Navigation, Phone, UserX } from 'lucide-react-native';
import { colors, showAlert, Button, EmptyState, GroupedStopsTimeline } from '@daloa/ui';
import { formatFCFA, Haptics } from '@daloa/utils';
import { deliveryService, antiLapinService, groupedDeliveryService } from '@daloa/api';
import { CodRefusalReason, GroupedPickupStop } from '@daloa/types';
import { useDriverAuth } from '../../src/context/DriverAuthContext';
import { OtpVerificationModal } from '../../src/components/OtpVerificationModal';
import { QrScannerModal } from '../../src/components/QrScannerModal';
import { RunProgressHeader, RunFocusCard } from '../../src/components/run/RunFocus';
import { PRICING_CONFIG } from '@daloa/config';
import { RunPickupDeadlineBanner } from '../../src/components/run/RunPickupDeadlineBanner';
import { RunOrderSummaryCard } from '../../src/components/run/RunOrderSummaryCard';
import { RunIncidentModal } from '../../src/components/run/RunIncidentModal';
import { CodRefusalModal } from '../../src/components/run/CodRefusalModal';
import { SkipStopSheet, PartialRefusalSheet, type SkipReason } from '../../src/components/run/GroupedRunSheets';
import { isCurfewActive } from '../../src/utils/security';
import { makePhoneCall, openExternalGps } from '../../src/utils/navigationHelper';
import { driverLocationTracker } from '../../src/services/driverLocationTracker';
import { useDeliveryRun } from '../../src/hooks/useDeliveryRun';
import { runStyles as styles } from '../../src/components/run/runStyles';

export default function DeliveryRunExecutionScreen() {
  const { id: assignmentId } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { driverLocation } = useDriverAuth();

  const {
    assignment,
    order,
    loading,
    fetchRunData,
    reportIncident,
    isSubmittingIncident,
    releaseRun,
    isReleasingRun,
  } = useDeliveryRun(assignmentId);

  const [isOtpModalOpen, setIsOtpModalOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannedOtp, setScannedOtp] = useState('');
  const [otpType, setOtpType] = useState<'pickup' | 'delivery'>('pickup');
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [isIncidentModalOpen, setIsIncidentModalOpen] = useState(false);
  const [isCodRefusalModalOpen, setIsCodRefusalModalOpen] = useState(false);
  const [isReportingRefusal, setIsReportingRefusal] = useState(false);
  const [confirmingStopIndex, setConfirmingStopIndex] = useState<number | null>(null);
  // Tournée multi-boutiques
  const [groupOrders, setGroupOrders] = useState<any[]>([]);
  const [stopForCode, setStopForCode] = useState<GroupedPickupStop | null>(null);
  const [stopForSkip, setStopForSkip] = useState<GroupedPickupStop | null>(null);
  const [isSkipping, setIsSkipping] = useState(false);
  const [isRefusalOpen, setIsRefusalOpen] = useState(false);
  const [refusal, setRefusal] = useState<{ orderIds: string[]; reason: string } | null>(null);

  const groupId: string | null = assignment?.delivery_group_id ?? null;
  const loadGroup = React.useCallback(async () => {
    if (!groupId) return;
    const details = await groupedDeliveryService.getGroupedRunDetails(groupId);
    setGroupOrders((details?.orders as any[]) || []);
  }, [groupId]);
  useEffect(() => {
    loadGroup();
  }, [loadGroup, assignment?.status, assignment?.group_completed_stops]);

  useEffect(() => {
    if (!assignment?.id) return;
    if (['accepted', 'picked_up', 'in_transit'].includes(assignment.status)) {
      const stop = driverLocationTracker.startTracking(assignment.id);
      return () => stop();
    }
    driverLocationTracker.stopTracking();
  }, [assignment?.id, assignment?.status]);

  useEffect(() => () => driverLocationTracker.stopTracking(), []);

  const handleOpenOtpModal = (type: 'pickup' | 'delivery') => {
    setOtpType(type);
    setScannedOtp('');
    setIsOtpModalOpen(true);
  };

  const handleCodeScanned = (code: string) => {
    Haptics.success();
    setIsScannerOpen(false);
    setScannedOtp(code);
    setIsOtpModalOpen(true);
  };

  const handleReleaseRunConfirm = () => {
    showAlert(
      'Remettre la course en ligne ?',
      'Si vous ne pouvez plus récupérer le colis chez le vendeur, la course sera immédiatement proposée aux autres livreurs disponibles.',
      [
        { text: 'Continuer la course', style: 'cancel' },
        {
          text: 'Oui, me désister',
          style: 'destructive',
          onPress: async () => {
            const released = await releaseRun();
            if (released) {
              showAlert('Course remise en ligne', 'La livraison est de nouveau ouverte aux autres coursiers.', [
                { text: 'OK', onPress: () => router.replace('/(tabs)/livreur') },
              ]);
            }
          },
        },
      ]
    );
  };

  // Chaque boutique donne son propre code de collecte.
  const handleConfirmGroupedStop = (stop: GroupedPickupStop) => {
    setStopForCode(stop);
    setOtpType('pickup');
    setScannedOtp('');
    setIsOtpModalOpen(true);
  };

  const submitGroupedStop = async (stop: GroupedPickupStop, otp: string, photoPath: string) => {
    setConfirmingStopIndex(stop.stopIndex);
    try {
      const res = await groupedDeliveryService.confirmPickupStop({
        assignmentId: assignment.id,
        stopIndex: stop.stopIndex,
        sellerId: stop.sellerId,
        otpCode: otp,
        notes: photoPath ? `photo:${photoPath}` : undefined,
      });
      Haptics.success();
      setIsOtpModalOpen(false);
      setStopForCode(null);
      await fetchRunData();
      await loadGroup();
      showAlert(
        res.allCompleted ? 'Tout est collecté' : `${stop.shopName} : collecté`,
        res.allCompleted
          ? 'En route vers le client.'
          : `${res.completedStops} sur ${res.totalStops} boutiques collectées.`
      );
    } finally {
      setConfirmingStopIndex(null);
    }
  };

  const handleSkipStop = async (reason: SkipReason, notes?: string) => {
    if (!stopForSkip) return;
    try {
      setIsSkipping(true);
      const res = await groupedDeliveryService.skipPickupStop({
        assignmentId: assignment.id,
        sellerId: stopForSkip.sellerId,
        reason,
        notes,
      });
      Haptics.warning();
      const name = stopForSkip.shopName;
      setStopForSkip(null);
      await fetchRunData();
      await loadGroup();
      if (res.runCancelled) {
        showAlert('Tournée annulée', 'Plus aucune boutique à collecter. Le client est prévenu.', [
          { text: 'Voir mes courses', onPress: () => router.replace('/(tabs)/livreur') },
        ]);
      } else {
        showAlert(
          `${name} retirée`,
          res.allCompleted
            ? 'Tout le reste est collecté. En route vers le client.'
            : `Le client est prévenu${res.refunded ? ' et remboursé' : ''}. Continuez avec les autres boutiques.`
        );
      }
    } catch (err: any) {
      showAlert('Erreur', err.message || 'Signalement impossible.');
    } finally {
      setIsSkipping(false);
    }
  };

  const showReturns = (returns?: Array<{ shopName: string }>) => {
    if (!returns?.length) return '';
    return `\n\nÀ rapporter : ${returns.map((r) => r.shopName).join(', ')}.`;
  };

  const handleConfirmOtp = async (otp: string, photoUri?: string, photoBase64?: string | null) => {
    try {
      setIsVerifyingOtp(true);
      const uploadedPhotoUrl = photoUri
        ? await deliveryService.uploadDeliveryProof({ fileUri: photoUri, base64: photoBase64 }, assignment.id)
        : '';

      if (otpType === 'pickup' && stopForCode) {
        await submitGroupedStop(stopForCode, otp, uploadedPhotoUrl);
        return;
      }
      if (otpType === 'pickup') {
        const pickupCoords =
          order?.seller?.shop_latitude != null && order?.seller?.shop_longitude != null
            ? { lat: Number(order.seller.shop_latitude), lng: Number(order.seller.shop_longitude) }
            : null;
        await deliveryService.verifyPickupWithOtpAndGps({
          assignmentId: assignment.id,
          enteredOtp: otp,
          photoUrl: uploadedPhotoUrl,
          driverCoords: driverLocation || undefined,
          targetCoords: pickupCoords,
        });
        Haptics.success();
        setIsOtpModalOpen(false);
        await fetchRunData();
        showAlert('Ramassage validé !', 'En route vers le destinataire.');
      } else {
        const dropoffCoords =
          order?.delivery_lat != null && order?.delivery_lng != null
            ? { lat: Number(order.delivery_lat), lng: Number(order.delivery_lng) }
            : null;
        const result = await deliveryService.verifyDeliveryWithOtpAndGps({
          assignmentId: assignment.id,
          enteredOtp: otp,
          photoUrl: uploadedPhotoUrl,
          driverCoords: driverLocation || undefined,
          targetCoords: dropoffCoords,
          refusedOrderIds: refusal?.orderIds,
          refusalReason: refusal?.reason,
        });
        Haptics.success();
        setIsOtpModalOpen(false);
        setRefusal(null);
        await fetchRunData();
        showAlert('Livraison réussie !', `Félicitations ! Vos gains ont été crédités sur votre solde.${showReturns(result.returns)}`, [
          { text: 'Voir mes courses', onPress: () => router.replace('/(tabs)/livreur') },
        ]);
      }
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const isExpress = Boolean(assignment?.is_express || (order as any)?.order_type === 'express');
  const isFood = (order as any)?.order_type === 'food' || assignment?.package_type === 'food';
  const foodResto: string | null = isFood ? String(assignment?.package_description || '').replace(/^Repas : /, '') || null : null;
  const isGrouped = Boolean(assignment?.is_grouped && Array.isArray(assignment?.grouped_stops) && assignment.grouped_stops.length > 0);
  const activeGroupItems = groupOrders
    .filter((o) => ['in_transit', 'picked_up'].includes(o.status))
    .map((o) => ({
      orderId: o.id as string,
      shopName: String(o.seller?.shop_name || o.seller?.full_name || 'Boutique').trim(),
      amount: Number(o.total_amount) || 0,
    }));
  const cashToCollect = isGrouped
    ? activeGroupItems.reduce((sum, i) => sum + i.amount, 0)
    : Number(order?.total_amount) || 0;
  const isCashOnDelivery = Boolean(order?.payment_method && order.payment_method !== 'online' && !isExpress);

  const handleConfirmCashDelivery = (refused: { orderIds: string[]; reason: string } | null = null) => {
    const amount = isGrouped
      ? activeGroupItems.filter((i) => !refused?.orderIds.includes(i.orderId)).reduce((sum, i) => sum + i.amount, 0)
      : Number(order?.total_amount) || 0;
    showAlert(
      'Livré et encaissé ?',
      `Confirmez que vous avez remis le colis et encaissé ${formatFCFA(amount)} auprès du client.`,
      [
        { text: 'Pas encore', style: 'cancel', onPress: () => setRefusal(null) },
        {
          text: 'Oui, encaissé',
          onPress: async () => {
            try {
              setIsVerifyingOtp(true);
              const dropoffCoords =
                order?.delivery_lat != null && order?.delivery_lng != null
                  ? { lat: Number(order.delivery_lat), lng: Number(order.delivery_lng) }
                  : null;
              const result = await deliveryService.verifyDeliveryWithOtpAndGps({
                assignmentId: assignment.id,
                enteredOtp: '',
                photoUrl: '',
                driverCoords: driverLocation || undefined,
                targetCoords: dropoffCoords,
                refusedOrderIds: refused?.orderIds,
                refusalReason: refused?.reason,
              });
              Haptics.success();
              setRefusal(null);
              await fetchRunData();
              showAlert(
                'Livraison validée',
                `L'encaissement de ${formatFCFA(amount)} est enregistré. Remettez à chaque vendeur sa part selon votre accord.${showReturns(result.returns)}`,
                [{ text: 'Voir mes courses', onPress: () => router.replace('/(tabs)/livreur') }]
              );
            } catch (err: any) {
              showAlert('Validation impossible', err.message || 'Réessayez dans un instant.');
            } finally {
              setIsVerifyingOtp(false);
            }
          },
        },
      ]
    );
  };

  const handleCodRefusalSubmit = async (reason: CodRefusalReason, notes?: string) => {
    if (!order) return;
    try {
      setIsReportingRefusal(true);
      await antiLapinService.reportCodRefusal({ orderId: order.id, reason, notes });
      Haptics.warning();
      setIsCodRefusalModalOpen(false);
      showAlert(
        'Incident Anti-Lapin enregistré',
        isGrouped
          ? 'Toute la tournée est clôturée. Rapportez chaque colis à sa boutique.'
          : 'La commande a été clôturée et votre responsabilité est dégagée.',
        [{ text: 'Voir mes courses', onPress: () => router.replace('/(tabs)/livreur') }]
      );
    } catch (err: any) {
      showAlert('Erreur', err.message || 'Impossible d’enregistrer le refus.');
    } finally {
      setIsReportingRefusal(false);
    }
  };

  // Réseau coupé : on propose de réessayer. Une fois la course affichée, une simple
  // actualisation ne la cache plus.
  if (!loading && (!assignment || !order)) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <EmptyState
          title="Course non chargée"
          description="Vérifiez votre connexion, puis réessayez."
          actionTitle="Réessayer"
          actionVariant="delivery"
          onActionPress={() => void fetchRunData()}
        />
        <Button title="Retour" variant="ghost" onPress={() => router.replace('/(tabs)/livreur')} />
      </SafeAreaView>
    );
  }

  if (!assignment || !order) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary.DEFAULT} />
        <Text style={styles.loadingText}>Chargement des données de course…</Text>
      </SafeAreaView>
    );
  }

  // Tournée : la course reste en collecte tant qu'une boutique n'est pas passée.
  const isPickupStage = assignment.status === 'accepted' || (isGrouped && assignment.status === 'picked_up');
  const isDeliveryStage = isGrouped
    ? assignment.status === 'in_transit'
    : assignment.status === 'picked_up' || assignment.status === 'in_transit';
  const isCompleted = assignment.status === 'delivered' || assignment.status === 'auto_released';
  const deliveryPrice = Number(assignment.delivery_price ?? order?.delivery_fee ?? 500);
  const netGain = deliveryPrice - Math.round(deliveryPrice * PRICING_CONFIG.delivery.driverCommissionRate);
  const curfew = isCurfewActive();
  const senderPhone = isExpress ? (assignment.sender_phone || order.sender_phone) : order.seller?.phone;
  // Cadeau (« Offrir ») : livré au destinataire, déjà payé ; on l'appelle lui, pas l'acheteur.
  const isGift = Boolean((order as any)?.is_gift);
  const giftName: string | null = isGift ? order.recipient_name || assignment.recipient_name || null : null;
  const recipientPhone = isExpress
    ? (assignment.recipient_phone || order.recipient_phone)
    : (isGift && (order.recipient_phone || assignment.recipient_phone)) || (order as any).contact_phone || order.buyer?.phone;

  const isGenericPickup =
    !assignment.pickup_location ||
    assignment.pickup_location.toLowerCase() === 'boutique du vendeur' ||
    assignment.pickup_location.toLowerCase() === 'boutique';

  const sellerDistrict = order.seller?.district || order.listings?.district || assignment.sender_district || null;
  const pickupLocation = isGenericPickup
    ? (order.seller?.shop_name || order.seller?.full_name || 'Boutique du vendeur')
    : assignment.pickup_location;
  const buyerDistrict = order.buyer?.district || assignment.recipient_district || null;

  // Arrêts de la tournée (ou l'unique vendeur), puis le client.
  const stops: GroupedPickupStop[] = isGrouped
    ? (assignment.grouped_stops as any[]).map((st: any, idx: number) => ({
        stopIndex: Number(st.stop_index) || idx + 1,
        sellerId: st.seller_id,
        shopName: st.shop_name || st.seller_name || 'Boutique',
        address: st.address || st.pickup_address,
        district: st.district,
        latitude: st.latitude ?? st.lat ?? null,
        longitude: st.longitude ?? st.lng ?? null,
        phone: st.seller_phone ?? st.phone ?? null,
        status: st.status === 'picked_up' || st.status === 'cancelled' ? st.status : 'pending',
        cancelReason: st.cancel_reason ?? null,
      }))
    : [];
  const liveStops = stops.filter((st) => st.status !== 'cancelled');
  const nextStop = liveStops.find((st) => st.status === 'pending') || null;
  const pickedNames = liveStops.filter((st) => st.status === 'picked_up').map((st) => st.shopName);
  const totalSteps = (isGrouped ? Math.max(1, liveStops.length) : 1) + 1;
  const doneSteps = isCompleted
    ? totalSteps
    : isDeliveryStage
      ? totalSteps - 1
      : isGrouped
        ? pickedNames.length
        : 0;
  const pickupName = isExpress
    ? assignment.sender_name || order.sender_name || 'Expéditeur'
    : foodResto ? foodResto
    : order.seller?.shop_name || order.seller?.full_name || 'Boutique';
  const clientName = isExpress
    ? assignment.recipient_name || order.recipient_name || 'Destinataire'
    : giftName || order.buyer?.full_name || 'Client';
  // « Avant de valider, vérifiez » : les articles de la boutique, puis l'état du colis.
  const itemLabel = (title?: string | null, qty?: number | null) =>
    title ? `${qty && qty > 1 ? `${qty} × ` : ''}${title}` : null;
  const pickupItems: string[] = stopForCode
    ? groupOrders
        .filter((o) => o.seller_id === stopForCode.sellerId)
        .map((o) => itemLabel(o.listing?.title, o.quantity))
        .filter(Boolean) as string[]
    : isExpress
      ? [order.package_description || assignment.package_description].filter(Boolean)
      : isFood
        ? ((order as any).food_order_items as any[] ?? []).map((it) => {
            const opts = Array.isArray(it.options) ? it.options.map((o: any) => o.label).filter(Boolean).join(', ') : '';
            return itemLabel(opts ? `${it.name} (${opts})` : it.name, it.quantity);
          })
      : ((order.order_items as any[])?.length
          ? (order.order_items as any[]).map((it) => itemLabel(it.listings?.title, it.quantity))
          : [itemLabel(order.listings?.title, order.quantity)]
        ).filter(Boolean) as string[];
  const otpChecklist =
    otpType === 'pickup'
      ? [...pickupItems, isFood ? 'Sac fermé, boissons à part, rien ne coule' : 'Colis fermé, nom du client dessus']
      : [
          'Le client a vérifié son colis',
          ...(isCashOnDelivery ? [`Argent reçu : ${formatFCFA(cashToCollect)}`] : []),
        ];
  const canAct = !isCompleted && assignment.status !== 'cancelled' && assignment.status !== 'disputed';

  return (
    <SafeAreaView style={styles.container}>
      <RunProgressHeader
        title={isGrouped ? `Course · ${liveStops.length} boutiques` : isExpress ? 'Course Express' : isFood ? 'Course repas' : 'Course'}
        total={totalSteps}
        done={doneSteps}
        onBack={() => router.back()}
        onProblem={canAct ? () => setIsIncidentModalOpen(true) : undefined}
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {curfew && (
          <View style={styles.curfewBanner}>
            <AlertTriangle size={18} color={colors.primary[700]} />
            <Text style={styles.curfewText}>Pause de nuit (22 h 30 à 5 h 30) : soyez prudent sur la route.</Text>
          </View>
        )}

        {isPickupStage && (
          <RunPickupDeadlineBanner
            acceptedAt={assignment.accepted_at}
            createdAt={assignment.created_at}
            onReleasePress={handleReleaseRunConfirm}
            releasing={isReleasingRun}
          />
        )}

        {/* Collecte : tournée multi-boutiques */}
        {isPickupStage && isGrouped && nextStop && (
          <RunFocusCard
            kicker={`Arrêt ${pickedNames.length + 1} sur ${liveStops.length}`}
            title={nextStop.shopName}
            subtitle={[nextStop.district, nextStop.address].filter(Boolean).join(', ') || null}
            note={pickedNames.length > 0 ? `Déjà récupéré : ${pickedNames.join(', ')}` : null}
            actions={[
              ...(nextStop.phone ? [{ label: 'Appeler', icon: <Phone size={18} color={colors.status.successDark} />, onPress: () => makePhoneCall(nextStop.phone!) }] : []),
              { label: 'GPS', icon: <Navigation size={18} color={colors.secondary.DEFAULT} />, onPress: () => openExternalGps(nextStop.address || nextStop.shopName, nextStop.latitude ?? undefined, nextStop.longitude ?? undefined) },
              { label: 'Problème', icon: <AlertTriangle size={18} color={colors.status.errorDark} />, onPress: () => setStopForSkip(nextStop), tone: 'danger' as const },
            ]}
            primary={{ title: 'Je suis arrivé : code du vendeur', onPress: () => handleConfirmGroupedStop(nextStop) }}
          />
        )}

        {/* Collecte : un seul vendeur ou expéditeur */}
        {isPickupStage && !isGrouped && (
          <RunFocusCard
            kicker={isExpress ? 'Récupérer chez l’expéditeur' : isFood ? 'Récupérer au resto' : 'Récupérer à la boutique'}
            title={pickupName}
            subtitle={[sellerDistrict, pickupLocation !== pickupName ? pickupLocation : null].filter(Boolean).join(', ') || null}
            actions={[
              ...(senderPhone ? [{ label: 'Appeler', icon: <Phone size={18} color={colors.status.successDark} />, onPress: () => makePhoneCall(senderPhone) }] : []),
              {
                label: 'GPS',
                icon: <Navigation size={18} color={colors.secondary.DEFAULT} />,
                onPress: () => openExternalGps(pickupLocation, isExpress || isFood ? assignment.pickup_lat : order.seller?.shop_latitude, isExpress || isFood ? assignment.pickup_lng : order.seller?.shop_longitude),
              },
            ]}
            primary={{ title: isExpress ? 'Je suis arrivé : code de l’expéditeur' : isFood ? 'Je suis au resto : code du resto' : 'Je suis arrivé : code du vendeur', onPress: () => handleOpenOtpModal('pickup') }}
            link={{ title: 'Scanner le QR à la place', onPress: () => { setOtpType('pickup'); setIsScannerOpen(true); } }}
          />
        )}

        {/* Livraison au client */}
        {isDeliveryStage && (
          <RunFocusCard
            kicker={isGift ? 'Cadeau 🎁 · déjà payé' : isGrouped ? 'Tout est récupéré · dernier arrêt' : 'Colis récupéré · en route vers le client'}
            title={`${clientName}${buyerDistrict ? ` · ${buyerDistrict}` : ''}`}
            subtitle={assignment.dropoff_location || null}
            cash={isCashOnDelivery ? { amount: cashToCollect, hint: 'Laissez le client vérifier avant de prendre l’argent.' } : null}
            actions={[
              ...(recipientPhone ? [{ label: 'Appeler', icon: <Phone size={18} color={colors.status.successDark} />, onPress: () => makePhoneCall(recipientPhone) }] : []),
              {
                label: 'GPS',
                icon: <Navigation size={18} color={colors.secondary.DEFAULT} />,
                onPress: () => openExternalGps(assignment.dropoff_location, isExpress ? assignment.dropoff_lat : order.delivery_lat, isExpress ? assignment.dropoff_lng : order.delivery_lng),
              },
              ...(isCashOnDelivery
                ? [{ label: 'Refus ou injoignable', icon: <UserX size={18} color={colors.status.errorDark} />, onPress: () => setIsCodRefusalModalOpen(true), tone: 'danger' as const }]
                : []),
            ]}
            note={
              isGift
                ? `C’est un cadeau pour ${clientName}. Ne parlez pas du prix et appelez ${clientName}, pas l’acheteur.`
                : !isExpress && order.buyer && isCashOnDelivery
                ? (order.buyer.cod_refused_count ?? 0) > 0
                  ? `Ce client a déjà refusé ${order.buyer.cod_refused_count} commande${(order.buyer.cod_refused_count ?? 0) > 1 ? 's' : ''}. Appelez-le avant d’arriver.`
                  : null
                : null
            }
            primary={
              isCashOnDelivery
                ? { title: 'Argent reçu : valider la livraison', onPress: () => handleConfirmCashDelivery(null) }
                : { title: 'Code du client', onPress: () => handleOpenOtpModal('delivery') }
            }
            link={
              isGrouped && activeGroupItems.length > 1
                ? { title: 'Le client refuse un article', onPress: () => setIsRefusalOpen(true) }
                : !isCashOnDelivery
                  ? { title: 'Scanner le QR à la place', onPress: () => { setOtpType('delivery'); setIsScannerOpen(true); } }
                  : null
            }
          />
        )}

        {isCompleted && (
          <RunFocusCard
            kicker="Livraison terminée"
            title={`+${formatFCFA(netGain)} pour vous`}
            subtitle="Votre part arrive automatiquement sur votre Mobile Money."
            actions={[]}
            primary={{ title: 'Voir d’autres courses', onPress: () => router.replace('/(tabs)/available' as any) }}
          />
        )}

        {/* Tous les arrêts d'une tournée */}
        {isGrouped && (
          <View style={{ marginBottom: 12 }}>
            <GroupedStopsTimeline
              stops={stops}
              dropoffAddress={assignment.dropoff_location || 'Adresse client'}
              totalStops={Number(assignment.group_total_stops ?? stops.length)}
              completedStops={Number(assignment.group_completed_stops) || 0}
              onConfirmStop={isPickupStage ? handleConfirmGroupedStop : undefined}
              onSkipStop={isPickupStage ? setStopForSkip : undefined}
              confirmingStopIndex={confirmingStopIndex}
            />
          </View>
        )}

        <RunOrderSummaryCard
          assignment={assignment}
          order={order}
          isExpress={isExpress}
          deliveryPrice={deliveryPrice}
        />
      </ScrollView>

      <QrScannerModal
        visible={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        type={otpType}
        onCodeScanned={handleCodeScanned}
        onManualEntry={() => { setIsScannerOpen(false); handleOpenOtpModal(otpType); }}
      />
      <OtpVerificationModal
        visible={isOtpModalOpen}
        onClose={() => {
          setIsOtpModalOpen(false);
          setStopForCode(null);
          setRefusal(null);
        }}
        type={otpType}
        partyName={otpType === 'pickup' ? stopForCode?.shopName : undefined}
        checklist={otpChecklist}
        onScan={() => {
          setIsOtpModalOpen(false);
          setIsScannerOpen(true);
        }}
        initialCode={scannedOtp}
        onSubmit={handleConfirmOtp}
        loading={isVerifyingOtp}
      />
      <RunIncidentModal
        visible={isIncidentModalOpen}
        onClose={() => setIsIncidentModalOpen(false)}
        onSubmit={reportIncident}
        loading={isSubmittingIncident}
      />
      <SkipStopSheet
        visible={Boolean(stopForSkip)}
        shopName={stopForSkip?.shopName || 'cette boutique'}
        onClose={() => setStopForSkip(null)}
        onSubmit={handleSkipStop}
        loading={isSkipping}
      />
      <PartialRefusalSheet
        visible={isRefusalOpen}
        items={activeGroupItems}
        isCash={isCashOnDelivery}
        onClose={() => setIsRefusalOpen(false)}
        onConfirm={(orderIds, reason) => {
          const next = { orderIds, reason };
          setRefusal(next);
          setIsRefusalOpen(false);
          if (isCashOnDelivery) {
            handleConfirmCashDelivery(next);
          } else {
            handleOpenOtpModal('delivery');
          }
        }}
      />
      <CodRefusalModal
        visible={isCodRefusalModalOpen}
        onClose={() => setIsCodRefusalModalOpen(false)}
        onSubmit={handleCodRefusalSubmit}
        loading={isReportingRefusal}
      />
    </SafeAreaView>
  );
}
