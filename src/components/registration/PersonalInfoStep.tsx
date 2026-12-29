import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { User, Phone, Camera, Wallet } from 'lucide-react-native';
import { colors, radii, spacing, Input, typography } from '@daloa/ui';

const PAYOUT_NETWORKS = [
  { id: 'wave', label: 'Wave', color: '#1BA8E0' },
  { id: 'mtn', label: 'MTN MoMo', color: '#FFCC00' },
  { id: 'orange', label: 'Orange Money', color: '#FF7900' },
  { id: 'moov', label: 'Moov Money', color: '#005CA9' },
];

interface Props {
  fullName: string;
  setFullName: (val: string) => void;
  phone: string;
  setPhone: (val: string) => void;
  photoUri: string | null;
  onPickPhoto: () => void;
  payoutNetwork: string;
  setPayoutNetwork: (val: string) => void;
  payoutNumber: string;
  setPayoutNumber: (val: string) => void;
}

export const PersonalInfoStep: React.FC<Props> = ({
  fullName,
  setFullName,
  phone,
  setPhone,
  photoUri,
  onPickPhoto,
  payoutNetwork,
  setPayoutNetwork,
  payoutNumber,
  setPayoutNumber,
}) => {
  return (
    <View style={styles.container}>
      <Text style={styles.stepTitle}>Vos infos et votre Mobile Money</Text>
      <Text style={styles.stepSubtitle}>
        Vos coordonnées et votre compte Mobile Money pour recevoir vos paiements de courses.
      </Text>

      {/* Zone Photo de profil */}
      <View style={styles.photoContainer}>
        <TouchableOpacity accessibilityLabel="Choisir ma photo de profil"
          onPress={onPickPhoto}
          style={styles.avatarWrapper}
          activeOpacity={0.8}
        >
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <User size={36} color={colors.text.subtle} />
            </View>
          )}
          <View style={styles.cameraBadge}>
            <Camera size={14} color={colors.text.inverse} />
          </View>
        </TouchableOpacity>

        <TouchableOpacity onPress={onPickPhoto} activeOpacity={0.7}>
          <Text style={styles.changePhotoText}>
            {photoUri ? 'Modifier la photo' : 'Ajouter une photo de profil *'}
          </Text>
        </TouchableOpacity>
      </View>

      <Input
        label="Nom et prénoms *"
        placeholder="Ex: Koffi Emmanuel"
        value={fullName}
        onChangeText={setFullName}
        leftIcon={<User size={16} color={colors.text.subtle} />}
      />

      <Input
        label="Numéro de téléphone (+225) *"
        placeholder="Ex: 07 01 02 03 04"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        leftIcon={<Phone size={16} color={colors.text.subtle} />}
      />

      {/* Réseau de paiement pour les reversements */}
      <View style={styles.payoutSection}>
        <View style={styles.payoutHeader}>
          <Wallet size={16} color={colors.primary.DEFAULT} />
          <Text style={styles.payoutTitle}>Où recevoir vos gains *</Text>
        </View>

        <View style={styles.networksRow}>
          {PAYOUT_NETWORKS.map((net) => {
            const isSelected = payoutNetwork === net.id;
            return (
              <TouchableOpacity
                hitSlop={6}
                key={net.id}
                onPress={() => setPayoutNetwork(net.id)}
                style={[
                  styles.networkPill,
                  isSelected && styles.networkPillActive,
                ]}
                activeOpacity={0.8}
              >
                <View style={[styles.networkDot, { backgroundColor: net.color }]} />
                <Text
                  style={[
                    styles.networkPillText,
                    isSelected && styles.networkPillTextActive,
                  ]}
                >
                  {net.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Input
          label="Numéro Mobile Money *"
          placeholder="Ex: 07 01 02 03 04 (Wave, MTN...)"
          value={payoutNumber}
          onChangeText={setPayoutNumber}
          keyboardType="phone-pad"
          leftIcon={<Wallet size={16} color={colors.text.subtle} />}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { gap: spacing[3] },
  stepTitle: { fontSize: 16, fontFamily: typography.families.black, color: colors.text.DEFAULT },
  stepSubtitle: { fontSize: 12, color: colors.text.muted, marginTop: -4, marginBottom: 8 },
  photoContainer: {
    alignItems: 'center',
    marginBottom: spacing[2],
    gap: 8,
  },
  avatarWrapper: {
    position: 'relative',
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: colors.primary.DEFAULT,
    overflow: 'visible',
  },
  avatarImage: {
    width: 76,
    height: 76,
    borderRadius: 38,
  },
  avatarPlaceholder: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.bg.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primary.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.bg.surface,
  },
  changePhotoText: {
    fontSize: 12,
    fontFamily: typography.families.bold,
    color: colors.primary.DEFAULT,
  },
  payoutSection: {
    marginTop: spacing[2],
    backgroundColor: colors.grey[50],
    padding: spacing[3],
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    gap: 10,
  },
  payoutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  payoutTitle: {
    fontSize: 13,
    fontFamily: typography.families.extrabold,
    color: colors.text.DEFAULT,
  },
  networksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  networkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.bg.surface,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    borderRadius: radii.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  networkPillActive: {
    backgroundColor: colors.primary[50],
    borderColor: colors.primary.DEFAULT,
  },
  networkDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  networkPillText: {
    fontSize: 12,
    fontFamily: typography.families.semibold,
    color: colors.grey[600],
  },
  networkPillTextActive: {
    color: colors.primary[700],
    fontFamily: typography.families.extrabold,
  },
});
