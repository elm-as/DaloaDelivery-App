import React, { useState } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  Text,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Bike, Lock, Mail, ArrowLeft, AlertCircle, Eye, EyeOff } from 'lucide-react-native';
import { colors, spacing, Input, Button, KeyboardScreen } from '@daloa/ui';
import { Haptics, formatUserErrorMessage } from '@daloa/utils';
import { supabase, deliveryPersonService, rpcOutcome } from '@daloa/api';
import { useDriverAuth } from '../../src/context/DriverAuthContext';
import { signInWithGoogle } from '../../src/lib/googleAuth';
import { GoogleIcon } from '../../src/components/GoogleIcon';
import { loginStyles as styles } from '../../src/components/auth/loginStyles';

export default function DriverLoginScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { login, isAuthenticated, profile, driverProfile, isAdmin } = useDriverAuth();

  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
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
      if (session?.user?.id) {
        const dp = await deliveryPersonService.getDeliveryPersonByUserId(session.user.id);
        if (dp) {
          router.replace('/(tabs)/livreur' as any);
          return;
        }
        const { data: userRow } = await supabase.from('users').select('role').eq('id', session.user.id).maybeSingle();
        if (userRow?.role === 'admin' || userRow?.role === 'superadmin') {
          router.replace('/admin' as any);
        } else {
          router.replace('/auth/register' as any);
        }
      } else {
        router.replace('/(tabs)' as any);
      }
    } catch (err: any) {
      try {
        const { data: provRaw } = await supabase.rpc('get_auth_provider_for_email', {
          p_email: emailOrPhone.trim(),
        });
        const provInfo = rpcOutcome<{ exists?: boolean; has_password?: boolean; provider?: string }>(provRaw);
        if (provInfo?.exists && !provInfo?.has_password && provInfo?.provider === 'google') {
          setErrorMsg(
            "Ce compte a été créé avec Google sur DaloaMarket. Aucun mot de passe n'est configuré : veuillez cliquer sur « Continuer avec Google » ci-dessous."
          );
          return;
        }
      } catch {}
      setErrorMsg(formatUserErrorMessage(err, 'Identifiants livreur incorrects.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setIsGoogleLoading(true);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.id) {
        Haptics.success();
        const dp = await deliveryPersonService.getDeliveryPersonByUserId(session.user.id);
        if (dp) {
          router.replace('/(tabs)/livreur' as any);
          return;
        }
        const { data: userRow } = await supabase.from('users').select('role').eq('id', session.user.id).maybeSingle();
        if (userRow?.role === 'admin' || userRow?.role === 'superadmin') {
          router.replace('/admin' as any);
        } else {
          router.replace('/auth/register' as any);
        }
      }
    } catch (err: any) {
      setErrorMsg(formatUserErrorMessage(err, 'Échec de la connexion avec Google'));
    } finally {
      setIsGoogleLoading(false);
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
        {/* Barre de retour supérieure */}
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

        {/* En-tête épuré */}
        <View style={styles.header}>
          <View style={styles.iconBadge}>
            <Bike size={26} color={colors.primary.DEFAULT} />
          </View>
          <Text style={styles.title}>Connexion Livreur</Text>
          <Text style={styles.subtitle}>
            Accédez à votre espace coursier et démarrez vos livraisons.
          </Text>
        </View>

        {/* Formulaire sans surcharge */}
        <View style={styles.form}>
          {errorMsg && (
            <View style={styles.errorBox}>
              <AlertCircle size={18} color={colors.status.errorDark} />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          )}

          <Input
            label="Adresse e-mail *"
            placeholder="Ex : coursier@gmail.com"
            keyboardType="email-address"
            value={emailOrPhone}
            onChangeText={setEmailOrPhone}
            leftIcon={<Mail size={16} color={colors.text.subtle} />}
            autoCapitalize="none"
          />

          <View>
            <Input
              label="Mot de passe *"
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

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>ou</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Google OAuth épuré */}
          <TouchableOpacity
            onPress={handleGoogleAuth}
            disabled={isGoogleLoading || isLoading}
            style={styles.googleBtn}
            activeOpacity={0.85}
          >
            {isGoogleLoading ? (
              <ActivityIndicator size="small" color={colors.grey[600]} />
            ) : (
              <GoogleIcon size={18} />
            )}
            <Text style={styles.googleBtnText}>
              {isGoogleLoading ? 'Connexion Google…' : 'Continuer avec Google'}
            </Text>
          </TouchableOpacity>

          <View style={styles.registerRow}>
            <Text style={styles.registerText}>Pas encore de compte ?</Text>
            <TouchableOpacity onPress={() => router.push('/auth/register' as any)}>
              <Text style={styles.registerLink}>Devenir coursier partenaire</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardScreen>
  );
}
