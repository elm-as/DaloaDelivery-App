import React, { useState, useEffect } from 'react';
import { View, ScrollView, TouchableOpacity, Text, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { AlertCircle } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { colors } from '@daloa/ui';
import { Haptics, formatUserErrorMessage } from '@daloa/utils';
import { normalizePayoutNetwork } from '@daloa/config';
import { supabase, deliveryPersonService, rpcOutcome } from '@daloa/api';
import { useDriverAuth } from '../../src/context/DriverAuthContext';
import { signInWithGoogle } from '../../src/lib/googleAuth';
import { RegistrationStepHeader } from '../../src/components/registration/RegistrationStepHeader';
import { AuthStep } from '../../src/components/registration/AuthStep';
import { PersonalInfoStep } from '../../src/components/registration/PersonalInfoStep';
import { ServiceInfoStep } from '../../src/components/registration/ServiceInfoStep';
import { ZonesSelectionModal } from '../../src/components/registration/ZonesSelectionModal';
import { AlreadyDriverView } from '../../src/components/registration/AlreadyDriverView';
import { RegistrationIntro } from '../../src/components/registration/RegistrationIntro';
import { RegistrationNavButtons } from '../../src/components/registration/RegistrationNavButtons';
import { registrationStyles as styles } from '../../src/components/registration/registrationStyles';

export default function DriverRegisterScreen() {
  const router = useRouter();
  const { user, refreshDriverProfile } = useDriverAuth();

  const [step, setStep] = useState(1);
  // Écran « Devenir livreur » avant la première étape (sauté si déjà connecté).
  const [showIntro, setShowIntro] = useState(true);
  const [isCheckingProfile, setIsCheckingProfile] = useState(true);
  const [hasExistingProfile, setHasExistingProfile] = useState(false);

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [payoutNetwork, setPayoutNetwork] = useState('wave');
  const [payoutNumber, setPayoutNumber] = useState('');
  const [vehicleType, setVehicleType] = useState('Moto');
  const [vehicleDetails, setVehicleDetails] = useState('');
  const [coverageZones, setCoverageZones] = useState<string[]>([]);
  const [pricingDescription, setPricingDescription] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showZonesModal, setShowZonesModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    async function checkAuthAndProfile() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          const profile = await deliveryPersonService.getDeliveryPersonByUserId(session.user.id);
          if (profile) {
            setHasExistingProfile(true);
            return;
          }

          const { data: uRow } = await supabase
            .from('users_private')
            .select('full_name, phone, avatar_url')
            .eq('id', session.user.id)
            .maybeSingle();

          if (uRow?.full_name) {
            setFullName(uRow.full_name);
          } else if (session.user.user_metadata?.full_name) {
            setFullName(session.user.user_metadata.full_name);
          }

          if (uRow?.phone) {
            setPhone(uRow.phone);
          } else if (session.user.user_metadata?.phone) {
            setPhone(session.user.user_metadata.phone);
          }

          if (session.user.email) {
            setEmail(session.user.email);
          }
          const avatar =
            uRow?.avatar_url ||
            session.user.user_metadata?.avatar_url ||
            session.user.user_metadata?.picture;
          if (avatar) setPhotoUri(avatar);
          setStep(2);
        }
      } catch (err) {
        console.warn('Erreur vérification profil livreur:', err);
      } finally {
        setIsCheckingProfile(false);
      }
    }
    checkAuthAndProfile();
  }, [user]);

  const handlePickPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setErrorMsg("Autorisation d'accès aux photos refusée.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      setPhotoUri(result.assets[0].uri);
      setPhotoBase64(result.assets[0].base64 || null);
    }
  };

  const handleGoogleAuth = async () => {
    setIsGoogleLoading(true);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
      Haptics.success();
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const existing = await deliveryPersonService.getDeliveryPersonByUserId(session.user.id);
        if (existing) {
          router.replace('/(tabs)/livreur' as any);
          return;
        }
        if (session.user.user_metadata?.full_name) setFullName(session.user.user_metadata.full_name);
        if (session.user.email) setEmail(session.user.email);
        const googlePic = session.user.user_metadata?.avatar_url || session.user.user_metadata?.picture;
        if (googlePic) setPhotoUri(googlePic);
        setStep(2);
      }
    } catch (err: any) {
      setErrorMsg(formatUserErrorMessage(err, 'Échec de la connexion Google'));
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const canGoNext = (): boolean => {
    if (step === 1) return email.trim().length > 0 && password.length >= 6 && password === confirmPassword;
    if (step === 2) return fullName.trim().length >= 2 && phone.trim().length >= 8;
    if (step === 3) return vehicleType.length > 0 && coverageZones.length > 0 && termsAccepted;
    return false;
  };

  const handleNext = () => {
    setErrorMsg(null);
    if (step === 1) {
      if (!email.includes('@')) { setErrorMsg('Veuillez renseigner un email valide.'); return; }
      if (password.length < 6) { setErrorMsg('Le mot de passe doit comporter au moins 6 caractères.'); return; }
      if (password !== confirmPassword) { setErrorMsg('Les mots de passe ne correspondent pas.'); return; }
      Haptics.lightImpact();
      setStep(2);
    } else if (step === 2) {
      if (!phone.trim()) { setErrorMsg('Veuillez renseigner un numéro de téléphone joignable.'); return; }
      Haptics.lightImpact();
      setStep(3);
    }
  };

  const handleSubmit = async () => {
    if (!termsAccepted) {
      setErrorMsg('Veuillez accepter les CGU pour finaliser votre inscription.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);

    try {
      let authUserId = user?.id;

      if (!authUserId) {
        const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              phone: phone.trim(),
              role: 'livreur',
            },
          },
        });

        if (signUpErr) {
          const isAlreadyRegistered =
            signUpErr.message?.toLowerCase().includes('already registered') ||
            signUpErr.message?.toLowerCase().includes('already exists') ||
            (signUpErr as any).status === 422;

          if (isAlreadyRegistered) {
            // Vérifier d'abord si ce compte a été créé via Google (aucun mot de passe configuré)
            try {
              const { data: provRaw } = await supabase.rpc('get_auth_provider_for_email', {
                p_email: email.trim(),
              });
              const provInfo = rpcOutcome<{ exists?: boolean; has_password?: boolean; provider?: string }>(provRaw);
              if (provInfo?.exists && !provInfo?.has_password && provInfo?.provider === 'google') {
                throw new Error(
                  "Ce compte a été créé avec Google sur DaloaMarket. Aucun mot de passe n'a été défini pour cette adresse. Veuillez cliquer sur « Continuer avec Google » en haut pour activer votre profil livreur en 1 clic !"
                );
              }
            } catch (rpcErr: any) {
              if (rpcErr.message && rpcErr.message.includes('Continuer avec Google')) {
                throw rpcErr;
              }
            }

            // Le compte existe déjà sur DaloaMarket : tentative de connexion avec le mot de passe saisi
            const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
              email: email.trim(),
              password,
            });

            if (signInErr) {
              throw new Error(
                "Un compte DaloaMarket existe déjà avec cette adresse email. Le mot de passe entré ne correspond pas à ce compte."
              );
            }
            authUserId = signInData.user?.id;
          } else {
            throw signUpErr;
          }
        } else {
          authUserId = signUpData.user?.id;
        }
      }

      if (!authUserId) {
        throw new Error('Impossible de valider votre compte utilisateur.');
      }

      // Vérifier si ce compte possède déjà un profil livreur
      const existingDriver = await deliveryPersonService.getDeliveryPersonByUserId(authUserId);
      if (existingDriver) {
        Haptics.success();
        await refreshDriverProfile();
        router.replace('/(tabs)/livreur' as any);
        return;
      }

      let uploadedPhotoUrl: string | null = null;
      if (photoBase64) {
        try {
          uploadedPhotoUrl = await deliveryPersonService.uploadProfilePhoto(
            { base64: photoBase64 },
            authUserId
          );
        } catch (photoErr) {
          console.warn('Upload photo échoué (non bloquant):', photoErr);
        }
      } else if (photoUri && photoUri.startsWith('http')) {
        uploadedPhotoUrl = photoUri;
      }

      const cleanPayoutNetwork = normalizePayoutNetwork(payoutNetwork);

      const { data: currentUserRow } = await supabase
        .from('users')
        .select('avatar_url')
        .eq('id', authUserId)
        .maybeSingle();

      // Pas de `role` ici : la base refuse qu'un utilisateur change le sien et
      // l'UPDATE entier échouait (numéro de versement perdu). Le rôle livreur
      // est posé par le trigger delivery_person_sets_role à la création de la
      // fiche, sans jamais rétrograder un admin.
      const { error: profileErr } = await supabase
        .from('users')
        .update({
          full_name: fullName.trim(),
          phone: phone.trim(),
          avatar_url: uploadedPhotoUrl || currentUserRow?.avatar_url || null,
          payout_network: cleanPayoutNetwork,
          payout_number: payoutNumber || phone.trim(),
        } as any)
        .eq('id', authUserId);
      if (profileErr) throw profileErr;

      await deliveryPersonService.createDeliveryPerson({
        user_id: authUserId,
        name: fullName.trim(),
        phone: phone.trim(),
        photo_url: uploadedPhotoUrl || null,
        is_available: true,
        vehicle_type: vehicleType,
        vehicle_details: vehicleDetails.trim(),
        coverage_zones: coverageZones,
        pricing_description: pricingDescription.trim(),
        payout_network: cleanPayoutNetwork,
        payout_number: payoutNumber || phone.trim(),
      });

      Haptics.success();
      await refreshDriverProfile();
      router.replace('/(tabs)/livreur' as any);
    } catch (err: any) {
      console.error('Erreur inscription:', err);
      setErrorMsg(formatUserErrorMessage(err, "Une erreur est survenue lors de l'inscription."));
    } finally {
      setSubmitting(false);
    }
  };

  if (isCheckingProfile) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary.DEFAULT} />
      </View>
    );
  }

  if (hasExistingProfile) {
    return <AlreadyDriverView onGoToDashboard={() => router.replace('/(tabs)')} />;
  }

  if (showIntro && step === 1) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <RegistrationIntro
          onStart={() => setShowIntro(false)}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/livreur' as any))}
          onLogin={() => router.replace('/auth/login' as any)}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <RegistrationStepHeader
        step={step}
        totalSteps={3}
        onBack={() => (step > 1 ? setStep(step - 1) : setShowIntro(true))}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {errorMsg && (
          <View style={styles.errorBanner}>
            <AlertCircle size={18} color={colors.status.errorDark} />
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        )}

        <View style={styles.card}>
          {step === 1 && (
            <AuthStep
              email={email}
              setEmail={setEmail}
              password={password}
              setPassword={setPassword}
              confirmPassword={confirmPassword}
              setConfirmPassword={setConfirmPassword}
              showPassword={showPassword}
              setShowPassword={setShowPassword}
              onGoogleAuth={handleGoogleAuth}
              isGoogleLoading={isGoogleLoading}
              onGoToLogin={() => router.push('/auth/login' as any)}
            />
          )}

          {step === 2 && (
            <PersonalInfoStep
              fullName={fullName}
              setFullName={setFullName}
              phone={phone}
              setPhone={setPhone}
              photoUri={photoUri}
              onPickPhoto={handlePickPhoto}
              payoutNetwork={payoutNetwork}
              setPayoutNetwork={setPayoutNetwork}
              payoutNumber={payoutNumber}
              setPayoutNumber={setPayoutNumber}
            />
          )}

          {step === 3 && (
            <ServiceInfoStep
              vehicleType={vehicleType}
              setVehicleType={setVehicleType}
              vehicleDetails={vehicleDetails}
              setVehicleDetails={setVehicleDetails}
              coverageZones={coverageZones}
              onOpenZonesModal={() => setShowZonesModal(true)}
              pricingDescription={pricingDescription}
              setPricingDescription={setPricingDescription}
              termsAccepted={termsAccepted}
              setTermsAccepted={setTermsAccepted}
            />
          )}
        </View>

        <RegistrationNavButtons
          step={step}
          submitting={submitting}
          canGoNext={canGoNext()}
          onPrev={() => setStep(step - 1)}
          onNext={handleNext}
          onSubmit={handleSubmit}
        />

        {step === 1 && (
          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Déjà coursier partenaire ? </Text>
            <TouchableOpacity onPress={() => router.replace('/auth/login')}>
              <Text style={styles.loginLink}>Se connecter</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      <ZonesSelectionModal
        visible={showZonesModal}
        onClose={() => setShowZonesModal(false)}
        selectedZones={coverageZones}
        onToggleZone={(zone) => {
          setCoverageZones((prev) =>
            prev.includes(zone) ? prev.filter((z) => z !== zone) : [...prev, zone]
          );
        }}
      />
    </SafeAreaView>
  );
}
