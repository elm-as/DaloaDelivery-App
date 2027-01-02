import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { AppPressable, AppText, colors, radii, spacing } from '@daloa/ui';
import { Haptics, formatUserErrorMessage } from '@daloa/utils';
import { supabase } from '@daloa/api';
import { GoogleIcon } from '../GoogleIcon';
import { signInWithApple } from '../../lib/appleAuth';
import { signInWithGoogle } from '../../lib/googleAuth';

interface Props {
  /** Appelé une fois la session ouverte. */
  onSignedIn: (userId: string) => Promise<void> | void;
  onError: (message: string | null) => void;
  disabled?: boolean;
}

/** Connexion en un geste : Apple (iPhone seulement) et Google, puis « ou avec votre e-mail ». */
export const SocialLogin: React.FC<Props> = ({ onSignedIn, onError, disabled = false }) => {
  const [hasApple, setHasApple] = useState(false);
  const [busy, setBusy] = useState<'apple' | 'google' | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    AppleAuthentication.isAvailableAsync().then(setHasApple).catch(() => {});
  }, []);

  const run = async (provider: 'apple' | 'google') => {
    if (busy || disabled) return;
    setBusy(provider);
    onError(null);
    try {
      if (provider === 'apple') {
        if (!(await signInWithApple())) return;
      } else {
        await signInWithGoogle();
      }
      const { data } = await supabase.auth.getSession();
      if (!data.session?.user) return;
      Haptics.success();
      await onSignedIn(data.session.user.id);
    } catch (err) {
      onError(
        formatUserErrorMessage(
          err,
          provider === 'apple' ? 'Impossible de se connecter avec Apple.' : 'Impossible de se connecter avec Google.'
        )
      );
    } finally {
      setBusy(null);
    }
  };

  const waiting = disabled || busy !== null;

  return (
    <View style={styles.container}>
      {hasApple && (
        <View style={waiting && styles.waiting} pointerEvents={waiting ? 'none' : 'auto'}>
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={radii.xl}
            style={styles.apple}
            onPress={() => run('apple')}
          />
        </View>
      )}

      <AppPressable
        haptic="light"
        onPress={() => run('google')}
        disabled={waiting}
        style={styles.google}
        accessibilityLabel="Continuer avec Google"
      >
        {busy === 'google' ? <ActivityIndicator size="small" color={colors.grey[600]} /> : <GoogleIcon size={20} />}
        <AppText variant="bodyStrong" color={colors.text.DEFAULT}>
          {busy === 'google' ? 'Connexion Google…' : 'Continuer avec Google'}
        </AppText>
      </AppPressable>

      <View style={styles.divider}>
        <View style={styles.line} />
        <AppText variant="caption" color={colors.text.muted}>ou avec votre e-mail</AppText>
        <View style={styles.line} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { gap: spacing[3] },
  // Même hauteur et même arrondi pour les deux : Apple demande un bouton au moins aussi visible.
  apple: { width: '100%', height: 50 },
  waiting: { opacity: 0.5 },
  google: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 50,
    borderRadius: radii.xl,
    backgroundColor: colors.bg.surface,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
  },
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], marginVertical: spacing[1] },
  line: { flex: 1, height: 1, backgroundColor: colors.border.DEFAULT },
});
