import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, radii, spacing, typography } from '@daloa/ui';

export function HomeRecruitCard() {
  const router = useRouter();

  return (
    <View style={styles.recruitCard}>
      <Text style={styles.recruitTitle}>Vous êtes coursier à Daloa ?</Text>
      <Text style={styles.recruitBody}>
        Rejoignez le réseau DaloaDelivery, recevez des courses directement sur votre
        téléphone et touchez 90 % des frais de livraison.
      </Text>
      <View style={styles.recruitActions}>
        <TouchableOpacity
          hitSlop={4}
          activeOpacity={0.88}
          onPress={() => router.push('/devenir-livreur' as any)}
          style={styles.recruitPrimaryBtn}
        >
          <Text style={styles.recruitPrimaryText}>Devenir livreur</Text>
        </TouchableOpacity>
        <TouchableOpacity
          hitSlop={4}
          activeOpacity={0.88}
          onPress={() => router.push('/auth/login' as any)}
          style={styles.recruitSecondaryBtn}
        >
          <Text style={styles.recruitSecondaryText}>Espace livreur</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity activeOpacity={0.7} onPress={() => router.push('/training' as any)} style={styles.recruitLink}>
        <Text style={styles.recruitLinkText}>Essayer une course, sans compte</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  recruitCard: {
    marginHorizontal: spacing[4],
    marginTop: spacing[5],
    padding: spacing[4],
    borderRadius: radii['2xl'],
    backgroundColor: colors.primary[50],
    borderWidth: 1,
    borderColor: colors.primary[100],
  },
  recruitTitle: {
    fontSize: 17,
    fontFamily: typography.families.black,
    color: colors.text.DEFAULT,
    marginBottom: 4,
  },
  recruitBody: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.text.body,
    marginBottom: spacing[3],
  },
  recruitActions: {
    flexDirection: 'row',
    gap: 10,
  },
  recruitPrimaryBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: radii.xl,
    backgroundColor: colors.primary.DEFAULT,
    alignItems: 'center',
  },
  recruitPrimaryText: {
    fontSize: 13,
    fontFamily: typography.families.extrabold,
    color: colors.text.inverse,
  },
  recruitSecondaryBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: radii.xl,
    backgroundColor: colors.bg.surface,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    alignItems: 'center',
  },
  recruitSecondaryText: {
    fontSize: 13,
    fontFamily: typography.families.extrabold,
    color: colors.text.DEFAULT,
  },
  recruitLink: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: spacing[1] },
  recruitLinkText: { fontSize: 14, fontFamily: typography.families.semibold, color: colors.primary[700] },
});
