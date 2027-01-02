import React from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { AppPressable, AppText, Button, colors, spacing, typography } from '@daloa/ui';

const STEPS = [
  { title: 'Votre compte', sub: Platform.OS === 'ios' ? 'Apple, Google ou e-mail' : 'Google ou e-mail' },
  { title: 'Vos infos et votre Mobile Money', sub: 'Nom, téléphone, numéro pour vos gains' },
  { title: 'Votre engin et vos zones', sub: 'Moto ou tricycle, les quartiers où vous livrez' },
];

/** Écran d'accueil de l'inscription livreur (maquette LivInscription). */
export function RegistrationIntro({ onStart, onBack, onLogin }: { onStart: () => void; onBack: () => void; onLogin: () => void }) {
  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <AppPressable onPress={onBack} style={styles.back} accessibilityLabel="Retour">
        <ChevronLeft size={22} color={colors.text.DEFAULT} />
      </AppPressable>

      <AppText variant="label" color={colors.primary[700]}>DEVENIR LIVREUR</AppText>
      <AppText style={styles.title}>Livrez à Daloa, quand vous voulez</AppText>
      <AppText variant="body" color={colors.text.body}>
        Vous choisissez vos heures et vos quartiers. Vos gains arrivent sur votre Mobile Money.
      </AppText>

      <View style={styles.card}>
        <AppText variant="caption" color={colors.text.muted}>3 étapes, environ 5 minutes</AppText>
        {STEPS.map((s, i) => (
          <View key={s.title} style={styles.step}>
            <View style={[styles.num, i === 0 && styles.numOn]}>
              <AppText variant="bodyStrong" color={i === 0 ? colors.text.inverse : colors.text.body}>{i + 1}</AppText>
            </View>
            <View style={styles.flex}>
              <AppText variant="bodyStrong">{s.title}</AppText>
              <AppText variant="caption" color={colors.text.muted}>{s.sub}</AppText>
            </View>
          </View>
        ))}
      </View>

      <AppText variant="caption" color={colors.text.muted} style={styles.center}>
        Ensuite, faites vérifier votre pièce d’identité depuis votre profil.
      </AppText>
      <Button title="Commencer" variant="primary" size="lg" onPress={onStart} fullWidth />
      <AppPressable onPress={onLogin} style={styles.login}>
        <AppText variant="label" color={colors.primary[700]}>J’ai déjà un compte</AppText>
      </AppPressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing[4], gap: spacing[3], paddingBottom: spacing[8] },
  flex: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginLeft: -spacing[2] },
  title: { fontSize: 28, lineHeight: 34, fontFamily: typography.families.extrabold, color: colors.text.DEFAULT },
  card: {
    backgroundColor: colors.bg.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    padding: spacing[4],
    gap: spacing[3],
    marginTop: spacing[2],
  },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  num: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.bg.subtle, alignItems: 'center', justifyContent: 'center' },
  numOn: { backgroundColor: colors.primary.DEFAULT },
  login: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
