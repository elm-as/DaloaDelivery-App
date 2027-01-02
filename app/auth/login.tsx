import React, { useState } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  Text,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Lock, Mail, ArrowLeft, AlertCircle, Eye, EyeOff } from 'lucide-react-native';
import { colors, spacing, Input, Button, KeyboardScreen } from '@daloa/ui';
import { Haptics, formatUserErrorMessage } from '@daloa/utils';
import { supabase, deliveryPersonService, rpcOutcome } from '@daloa/api';
import { useDriverAuth } from '../../src/context/DriverAuthContext';
import { SocialLogin } from '../../src/components/auth/SocialLogin';
import { loginStyles as styles } from '../../src/components/auth/loginStyles';

export default function DriverLoginScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { login, isAuthenticated, profile, driverProfile, isAdmin } = useDriverAuth();

  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  React.useEffect(() => {
    // Attendre le profil : avant, on ne sait pas encore si c'est un admin ou un livreur.
    if (isAuthenticated && (profile || driverProfile)) {
      if (driverProfile) {
        router.replace('/(tabs)/livreur' as any);
      } else if (isAdmin) {
        router.replace('/admin' as any);
      } else {
        router.replace('/auth/register' as any);
      }
    }
  }, [isAuthenticated, profile, driverProfile, isAdmin, router]);

  const goAfterLogin = async (userId: string) => {
    const dp = await deliveryPersonService.getDeliveryPersonByUserId(userId);
    if (dp) {
      router.replace('/(tabs)/livreur' as any);
      return;
    }
    const { data: userRow } = await supabase.from('users').select('role').eq('id', userId).maybeSingle();
    const admin = userRow?.role === 'admin' || userRow?.role === 'superadmin';
    router.replace((admin ? '/admin' : '/auth/register') as any);
  };

  const handleLogin = async () => {
    if (!emailOrPhone.trim()) {
      setErrorMsg('Veuillez renseigner votre adresse e-mail.');
      return;
    }
    if (!password) {
      setErrorMsg('Veuillez saisir votre mot de passe.');
      return;
    }

    try {
      setIsLoading(true);
      setErrorMsg(null);
      await login({ emailOrPhone: emailOrPhone.trim(), password });
      Haptics.success();
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.id) await goAfterLogin(session.user.id);
      else router.replace('/(tabs)' as any);
    } catch (err: any) {
      try {
        const { data: provRaw } = await supabase.rpc('get_auth_provider_for_email', {
          p_email: emailOrPhone.trim(),
        });
        const provInfo = rpcOutcome<{ exists?: boolean; has_password?: boolean; provider?: string }>(provRaw);
        const provider = provInfo?.provider === 'google' ? 'Google' : provInfo?.provider === 'apple' ? 'Apple' : null;
        if (provInfo?.exists && !provInfo?.has_password && provider) {
          setErrorMsg(
            provider === 'Apple' && Platform.OS !== 'ios'
              ? 'Ce compte a été créé avec Apple sur un iPhone et n’a pas de mot de passe. Touchez « Mot de passe oublié ? » pour en choisir un.'
              : `Ce compte a été créé avec ${provider} et n’a pas de mot de passe. Touchez « Continuer avec ${provider} ».`
          );
          return;
        }
      } catch {}
      setErrorMsg(formatUserErrorMessage(err, 'Identifiants livreur incorrects.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)' as any);
  };

  return (
    <KeyboardScreen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + spacing[3] }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={handleBack}
            style={styles.backBtn}
            accessibilityLabel="Retour"
            activeOpacity={0.7}
          >
            <ArrowLeft size={20} color={colors.text.DEFAULT} />
          </TouchableOpacity>
        </View>

        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">Connexion livreur</Text>
          <Text style={styles.subtitle}>Retrouvez vos courses et vos gains.</Text>
        </View>

        <View style={styles.form}>
          {errorMsg && (
            <View style={styles.errorBox}>
              <AlertCircle size={18} color={colors.status.errorDark} />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          )}

          <SocialLogin onSignedIn={goAfterLogin} onError={setErrorMsg} disabled={isLoading} />

          <Input
            label="Adresse e-mail"
            placeholder="Ex : coursier@gmail.com"
            keyboardType="email-address"
            value={emailOrPhone}
            onChangeText={setEmailOrPhone}
            leftIcon={<Mail size={16} color={colors.text.subtle} />}
            autoCapitalize="none"
          />

          <View>
            <Input
              label="Mot de passe"
              placeholder="Votre mot de passe"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              leftIcon={<Lock size={16} color={colors.text.subtle} />}
              rightIcon={
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  {showPassword ? (
                    <EyeOff size={18} color={colors.text.subtle} />
                  ) : (
                    <Eye size={18} color={colors.text.subtle} />
                  )}
                </TouchableOpacity>
              }
            />
          </View>

          <TouchableOpacity
            onPress={() => router.push('/auth/reset-password' as any)}
            style={styles.forgotBtn}
            accessibilityRole="button"
            activeOpacity={0.7}
          >
            <Text style={styles.forgotText}>Mot de passe oublié ?</Text>
          </TouchableOpacity>

          <Button
            title={isLoading ? 'Connexion en cours...' : 'Se connecter'}
            variant="primary"
            size="lg"
            loading={isLoading}
            onPress={handleLogin}
            fullWidth
          />

          <View style={styles.registerRow}>
            <Text style={styles.registerText}>Pas encore livreur ?</Text>
            <TouchableOpacity onPress={() => router.push('/auth/register' as any)} style={styles.registerBtn} accessibilityRole="button">
              <Text style={styles.registerLink}>Créer mon compte</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardScreen>
  );
}
