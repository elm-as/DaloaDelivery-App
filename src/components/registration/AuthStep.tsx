import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react-native';
import { colors, spacing, Input, typography } from '@daloa/ui';
import { SocialLogin } from '../auth/SocialLogin';

interface Props {
  email: string;
  setEmail: (val: string) => void;
  password: string;
  setPassword: (val: string) => void;
  confirmPassword: string;
  setConfirmPassword: (val: string) => void;
  showPassword: boolean;
  setShowPassword: (val: boolean) => void;
  onSocialSignedIn: () => Promise<void>;
  onSocialError: (message: string | null) => void;
  onGoToLogin?: () => void;
}

export const AuthStep: React.FC<Props> = ({
  email,
  setEmail,
  password,
  setPassword,
  confirmPassword,
  setConfirmPassword,
  showPassword,
  setShowPassword,
  onSocialSignedIn,
  onSocialError,
  onGoToLogin,
}) => {
  return (
    <View style={styles.container}>
      <Text style={styles.stepTitle}>Créer vos accès livreur</Text>
      <Text style={styles.stepSubtitle}>
        Le même compte sert aussi sur DaloaMarket.
      </Text>

      <SocialLogin onSignedIn={onSocialSignedIn} onError={onSocialError} />

      <Input
        label="Adresse e-mail *"
        placeholder="votre@email.com"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        leftIcon={<Mail size={16} color={colors.text.subtle} />}
      />

      <View style={styles.passwordWrapper}>
        <Input
          label="Mot de passe *"
          placeholder="Au moins 6 caractères"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          leftIcon={<Lock size={16} color={colors.text.subtle} />}
        />
        <TouchableOpacity
          hitSlop={9}
          onPress={() => setShowPassword(!showPassword)}
          style={styles.eyeBtn}
          accessibilityRole="button"
          accessibilityLabel={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
        >
          {showPassword ? <EyeOff size={18} color={colors.text.subtle} /> : <Eye size={18} color={colors.text.subtle} />}
        </TouchableOpacity>
      </View>

      <View style={styles.passwordWrapper}>
        <Input
          label="Confirmer le mot de passe *"
          placeholder="Retapez votre mot de passe"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry={!showPassword}
          leftIcon={<Lock size={16} color={colors.text.subtle} />}
        />
      </View>

      {onGoToLogin && (
        <TouchableOpacity
          hitSlop={7}
          onPress={onGoToLogin}
          style={styles.loginHintBtn}
          activeOpacity={0.7}
        >
          <Text style={styles.loginHintText}>
            Vous avez déjà un compte DaloaMarket ?{' '}
            <Text style={styles.loginHintLink}>Connectez-vous ici</Text>
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { gap: spacing[3] },
  stepTitle: { fontSize: 16, fontFamily: typography.families.black, color: colors.text.DEFAULT },
  stepSubtitle: { fontSize: 12, color: colors.text.muted, marginTop: -4, marginBottom: 6 },
  passwordWrapper: { position: 'relative' },
  eyeBtn: {
    position: 'absolute',
    right: 12,
    top: 36,
    padding: 4,
  },
  loginHintBtn: {
    marginTop: 8,
    alignItems: 'center',
    paddingVertical: 6,
  },
  loginHintText: {
    fontSize: 12,
    color: colors.text.muted,
    textAlign: 'center',
  },
  loginHintLink: {
    color: colors.primary[700],
    fontFamily: typography.families.bold,
  },
});
