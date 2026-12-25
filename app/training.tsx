import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { GraduationCap, MessageCircle, Navigation, Phone } from 'lucide-react-native';
import { AppText, colors, radii, showAlert, spacing } from '@daloa/ui';
import { formatFCFA, Haptics } from '@daloa/utils';
import { useDriverAuth } from '../src/context/DriverAuthContext';
import { OtpVerificationModal } from '../src/components/OtpVerificationModal';
import { RunFocusCard, RunProgressHeader } from '../src/components/run/RunFocus';
import { AcceptRunSheet, RunOfferCard } from '../src/components/runs/RunOffer';
import { TRAINING_CODES, TRAINING_ITEM, TRAINING_RUN } from '../src/components/training/trainingRun';
import { openSupport } from '../src/lib/support';

type Stage = 'offer' | 'pickup' | 'delivery' | 'done';

const DONE_STEPS: Record<Stage, number> = { offer: 0, pickup: 0, delivery: 1, done: 2 };

/**
 * Course d'essai : tout le parcours du livreur, sans compte, sans vraie commande
 * et à toute heure (la pause de nuit ne la bloque pas). Aucun appel au serveur.
 */
export default function TrainingScreen() {
  const router = useRouter();
  const { driverProfile } = useDriverAuth();
  const [stage, setStage] = useState<Stage>('offer');
  const [offerOpen, setOfferOpen] = useState(false);
  const [codeOpen, setCodeOpen] = useState(false);

  const codeType = stage === 'delivery' ? 'delivery' : 'pickup';

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/livreur' as any);
  };

  const explain = (title: string, message: string) => () => {
    Haptics.lightImpact();
    showAlert(title, message);
  };

  const handleCode = async (otp: string) => {
    if (otp !== TRAINING_CODES[codeType]) {
      Haptics.warning();
      throw new Error('Code incorrect. Recopiez le code affiché au-dessus.');
    }
    Haptics.success();
    setCodeOpen(false);
    setStage(codeType === 'pickup' ? 'delivery' : 'done');
  };

  const contactActions = (who: string) => [
    {
      label: 'Appeler',
      icon: <Phone size={18} color={colors.status.successDark} />,
      onPress: explain('Appeler', `Pendant une vraie course, ce bouton appelle ${who}.`),
    },
    {
      label: 'GPS',
      icon: <Navigation size={18} color={colors.secondary.DEFAULT} />,
      onPress: explain('GPS', 'Pendant une vraie course, ce bouton ouvre l’itinéraire dans votre application de carte.'),
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <RunProgressHeader title="Course d’essai" total={2} done={DONE_STEPS[stage]} onBack={handleBack} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.notice}>
          <GraduationCap size={18} color={colors.primary[700]} />
          <AppText variant="caption" color={colors.text.body} style={styles.flex}>
            Exercice : ni vrai client, ni vrai argent.
          </AppText>
        </View>

        {stage === 'offer' && (
          <>
            <View style={styles.intro}>
              <AppText variant="h2">Une course arrive</AppText>
              <AppText variant="body" color={colors.text.body}>Touchez-la pour voir le trajet et l’accepter.</AppText>
            </View>
            <RunOfferCard run={TRAINING_RUN} onPress={() => setOfferOpen(true)} />
          </>
        )}

        {stage === 'pickup' && (
          <RunFocusCard
            kicker="Récupérer à la boutique"
            title={TRAINING_RUN.sellerName}
            subtitle={`${TRAINING_RUN.pickupDistrict}, ${TRAINING_RUN.pickupLocation}`}
            actions={contactActions('le vendeur')}
            primary={{ title: 'Je suis arrivé : code du vendeur', onPress: () => setCodeOpen(true) }}
          />
        )}

        {stage === 'delivery' && (
          <RunFocusCard
            kicker="Colis récupéré · en route vers le client"
            title={`${TRAINING_RUN.buyerName} · ${TRAINING_RUN.dropoffDistrict}`}
            subtitle={TRAINING_RUN.dropoffLocation}
            note="Si le client paie en espèces, le montant à encaisser s’affiche ici en gros."
            actions={contactActions('le client')}
            primary={{ title: 'Code du client', onPress: () => setCodeOpen(true) }}
          />
        )}

        {stage === 'done' && (
          <RunFocusCard
            kicker="Course d’essai réussie"
            title="Vous savez livrer"
            subtitle={`Une vraie course comme celle-ci vous rapporte ${formatFCFA(TRAINING_RUN.driverNetGain)}, versés sur votre Mobile Money.`}
            actions={[
              {
                label: 'Donner mon avis',
                icon: <MessageCircle size={18} color={colors.whatsappDark} />,
                onPress: () => openSupport('Bonjour, j’ai fait la course d’essai DaloaDelivery. Mon avis : '),
              },
            ]}
            primary={
              driverProfile
                ? { title: 'Voir les vraies courses', onPress: () => router.replace('/(tabs)/available' as any) }
                : { title: 'Devenir livreur', onPress: () => router.replace('/auth/register' as any) }
            }
            link={{ title: 'Recommencer', onPress: () => setStage('offer') }}
          />
        )}
      </ScrollView>

      <AcceptRunSheet
        run={TRAINING_RUN}
        visible={offerOpen}
        accepting={false}
        onClose={() => setOfferOpen(false)}
        onAccept={() => {
          Haptics.success();
          setOfferOpen(false);
          setStage('pickup');
        }}
      />
      <OtpVerificationModal
        visible={codeOpen}
        onClose={() => setCodeOpen(false)}
        type={codeType}
        practiceCode={TRAINING_CODES[codeType]}
        checklist={
          codeType === 'pickup'
            ? [TRAINING_ITEM, 'Colis fermé, nom du client dessus']
            : ['Le client a vérifié son colis']
        }
        onSubmit={handleCode}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg.DEFAULT },
  content: { padding: spacing[4], paddingBottom: spacing[8], gap: spacing[3] },
  flex: { flex: 1, minWidth: 0 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    padding: spacing[3],
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.primary[100],
    backgroundColor: colors.primary[50],
  },
  intro: { gap: 4, marginTop: spacing[1] },
});
