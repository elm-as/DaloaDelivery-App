import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, AlertTriangle } from 'lucide-react-native';
import { colors, showAlert, BuyerReliabilityBadge, GroupedStopsTimeline } from '@daloa/ui';
import { formatFCFA, Haptics } from '@daloa/utils';
import { deliveryService, antiLapinService, groupedDeliveryService } from '@daloa/api';
import { CodRefusalReason, GroupedPickupStop } from '@daloa/types';
import { useDriverAuth } from '../../src/context/DriverAuthContext';
import { OtpVerificationModal } from '../../src/components/OtpVerificationModal';
import { QrScannerModal } from '../../src/components/QrScannerModal';
import { RunStageCard } from '../../src/components/run/RunStageCard';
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
import { isFestiveSeason, festiveGreeting } from '../../src/lib/season';

/** Pendant les fêtes (15 décembre au 6 janvier), un mot de l'équipe après une livraison. */
function festiveNote(): string {
  return isFestiveSeason() ? `\n\n${festiveGreeting()} et merci pour votre travail 🎄` : '';
}

const RUN_STAGE_LABELS: Record<string, string> = {
  pending_seller_confirmation: 'En attente du vendeur',
  awaiting_pickup: 'À accepter',
  accepted: 'Étape 1 : Ramassage',
  picked_up: 'Étape 2 : Livraison',
  in_transit: 'Étape 2 : Livraison',
  delivered: 'Livrée',
  auto_released: 'Livrée',
  disputed: 'Litige en cours',
  cancelled: 'Annulée',
};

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
        showAlert('Ramassage validé ! 🎉', 'En route vers le destinataire.');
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
        showAlert('Livraison réussie ! 🚀', `Félicitations ! Vos gains ont été crédités sur votre solde.${showReturns(result.returns)}${festiveNote()}`, [
          { text: 'Voir mes courses', onPress: () => router.replace('/(tabs)/livreur') },
        ]);
      }
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const isExpress = Boolean(assignment?.is_express || (order as any)?.order_type === 'express');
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
                `L'encaissement de ${formatFCFA(amount)} est enregistré. Remettez à chaque vendeur sa part selon votre accord.${showReturns(result.returns)}${festiveNote()}`,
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

  if (loading || !assignment || !order) {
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
  const netGain = deliveryPrice - Math.round(deliveryPrice * 0.1);
  const curfew = isCurfewActive();
  const senderPhone = isExpress ? (assignment.sender_phone || order.sender_phone) : order.seller?.phone;
  const recipientPhone = isExpress ? (assignment.recipient_phone || order.recipient_phone) : order.buyer?.phone;

  const isGenericPickup =
    !assignment.pickup_location ||
    assignment.pickup_location.toLowerCase() === 'boutique du vendeur' ||
    assignment.pickup_location.toLowerCase() === 'boutique';

  const sellerDistrict = order.seller?.district || order.listings?.district || assignment.sender_district || null;
  const pickupLocation = isGenericPickup
    ? (order.seller?.shop_name || order.seller?.full_name || 'Boutique du vendeur')
    : assignment.pickup_location;
  const buyerDistrict = order.buyer?.district || assignment.recipient_district || null;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.8}>
          <ChevronLeft size={22} color={colors.text.DEFAULT} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Course #{assignment.id.slice(0, 8).toUpperCase()}</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {curfew && (
          <View style={styles.curfewBanner}>
            <AlertTriangle size={18} color={colors.categories.home.text} />
            <Text style={styles.curfewText}>
              Couvre-feu logistique en vigueur (22h30 - 05h30). Soyez vigilant lors de vos déplacements.
            </Text>
          </View>
        )}

        <View style={styles.gainCard}>
          <View>
            <Text style={styles.gainLabel}>{isExpress ? 'Gain Net Express (90%)' : 'Gain Net (90%)'}</Text>
            <Text style={styles.gainAmount}>{formatFCFA(netGain)}</Text>
          </View>
          <View style={styles.stageStatusBadge}>
            <Text style={styles.stageStatusText}>{RUN_STAGE_LABELS[assignment.status] ?? 'Course indisponible'}</Text>
          </View>
        </View>

        {isPickupStage && (
          <RunPickupDeadlineBanner
            acceptedAt={assignment.accepted_at}
            createdAt={assignment.created_at}
            onReleasePress={handleReleaseRunConfirm}
            releasing={isReleasingRun}
          />
        )}

        {assignment.is_grouped && Array.isArray(assignment.grouped_stops) && assignment.grouped_stops.length > 0 && (
          <View style={{ marginBottom: 12 }}>
            <GroupedStopsTimeline
              stops={assignment.grouped_stops.map((s: any, idx: number) => ({
                stopIndex: Number(s.stop_index) || idx + 1,
                sellerId: s.seller_id,
                shopName: s.shop_name || s.seller_name || 'Boutique',
                address: s.address || s.pickup_address,
                district: s.district,
                status: s.status === 'picked_up' || s.status === 'cancelled' ? s.status : 'pending',
                cancelReason: s.cancel_reason ?? null,
              }))}
              dropoffAddress={assignment.dropoff_location || 'Adresse client'}
              totalStops={Number(assignment.group_total_stops ?? assignment.grouped_stops.length)}
              completedStops={Number(assignment.group_completed_stops) || 0}
              onConfirmStop={isPickupStage ? handleConfirmGroupedStop : undefined}
              onSkipStop={isPickupStage ? setStopForSkip : undefined}
              confirmingStopIndex={confirmingStopIndex}
            />
          </View>
        )}

        {!isGrouped && (
        <RunStageCard
          stepNumber={1}
          title={isExpress ? "Ramassage chez l'Expéditeur" : 'Ramassage chez le Vendeur'}
          district={sellerDistrict}
          location={pickupLocation || 'Quartier Vendeur'}
          partnerName={isExpress ? (assignment.sender_name || order.sender_name || 'Expéditeur') : (order.seller?.shop_name || order.seller?.full_name || 'Boutique Vendeur')}
          partnerPhone={senderPhone || 'Non renseigné'}
          isActive={isPickupStage}
          isDone={isDeliveryStage || isCompleted}
          onCall={() => makePhoneCall(senderPhone)}
          onGps={() => openExternalGps(pickupLocation, isExpress ? assignment.pickup_lat : order.seller?.shop_latitude, isExpress ? assignment.pickup_lng : order.seller?.shop_longitude)}
          onScan={() => { setOtpType('pickup'); setIsScannerOpen(true); }}
          onEnterOtp={() => handleOpenOtpModal('pickup')}
          scanButtonText="Scanner le QR code"
        />
        )}

        <RunStageCard
          stepNumber={2}
          title={isExpress ? 'Livraison au Destinataire' : "Livraison chez l'Acheteur"}
          district={buyerDistrict}
          location={assignment.dropoff_location || 'Quartier Destinataire'}
          partnerName={isExpress ? (assignment.recipient_name || order.recipient_name || 'Destinataire') : (order.buyer?.full_name || 'Client Destinataire')}
          partnerPhone={recipientPhone || 'Non renseigné'}
          isActive={isDeliveryStage}
          isDone={isCompleted}
          onCall={() => makePhoneCall(recipientPhone)}
          onGps={() => openExternalGps(assignment.dropoff_location, isExpress ? assignment.dropoff_lat : order.delivery_lat, isExpress ? assignment.dropoff_lng : order.delivery_lng)}
          onScan={() => { setOtpType('delivery'); setIsScannerOpen(true); }}
          onEnterOtp={() => handleOpenOtpModal('delivery')}
          scanButtonText="Scanner le QR code"
          primaryAction={
            isCashOnDelivery
              ? { title: `Livré et encaissé · ${formatFCFA(cashToCollect)}`, onPress: () => handleConfirmCashDelivery(null) }
              : undefined
          }
          secondaryAction={
            isCashOnDelivery && isDeliveryStage && !isCompleted
              ? { title: 'Signaler un refus / Injoignable', onPress: () => setIsCodRefusalModalOpen(true), variant: 'outline' }
              : undefined
          }
          reliabilityBadge={
            !isExpress && order.buyer ? (
              <BuyerReliabilityBadge
                compact
                score={order.buyer.cod_reliability_score}
                tier={
                  (order.buyer.cod_refused_count ?? 0) >= 2
                    ? 'at_risk'
                    : (order.buyer.cod_refused_count ?? 0) === 1
                    ? 'warning'
                    : (order.buyer.cod_delivered_count ?? 0) === 0
                    ? 'new_client'
                    : 'verified'
                }
              />
            ) : undefined
          }
        />

        {isGrouped && isDeliveryStage && activeGroupItems.length > 1 && (
          <TouchableOpacity onPress={() => setIsRefusalOpen(true)} style={styles.incidentBtn} activeOpacity={0.8} accessibilityRole="button">
            <Text style={[styles.incidentBtnText, { color: colors.text.body }]}>Le client refuse un article</Text>
          </TouchableOpacity>
        )}

        <RunOrderSummaryCard
          assignment={assignment}
          order={order}
          isExpress={isExpress}
          deliveryPrice={deliveryPrice}
        />

        {!isCompleted && assignment.status !== 'cancelled' && (
          <TouchableOpacity onPress={() => setIsIncidentModalOpen(true)} style={styles.incidentBtn} activeOpacity={0.8}>
            <AlertTriangle size={16} color={colors.status.errorDark} />
            <Text style={styles.incidentBtnText}>Signaler un incident ou litige</Text>
          </TouchableOpacity>
        )}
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
