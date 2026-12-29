import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { BottomSheet, Button, OtpInput, colors, radii, spacing, typography, showAlert } from '@daloa/ui';
import { Camera, CheckCircle2 } from 'lucide-react-native';
import { Haptics, formatUserErrorMessage } from '@daloa/utils';

export interface OtpVerificationModalProps {
  visible: boolean;
  onClose: () => void;
  type: 'pickup' | 'delivery';
  /** Code pré-rempli uniquement lors d'un scan QR réel. */
  initialCode?: string;
  onSubmit: (otp: string, photoUri: string, photoBase64?: string | null) => Promise<void>;
  loading?: boolean;
  /** Tournée : nom de la boutique dont on saisit le code de collecte. */
  partyName?: string;
  /** « Avant de valider, vérifiez » : articles et état du colis. */
  checklist?: string[];
  /** Ouvre le scanner QR à la place de la saisie. */
  onScan?: () => void;
  /** Course d'essai : le code à recopier est affiché et la photo devient facultative. */
  practiceCode?: string;
}

export const OtpVerificationModal: React.FC<OtpVerificationModalProps> = ({
  visible,
  onClose,
  type,
  initialCode = '',
  onSubmit,
  loading = false,
  partyName,
  checklist,
  onScan,
  practiceCode,
}) => {
  const [otpCode, setOtpCode] = useState(initialCode);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [codeError, setCodeError] = useState(false);

  const handleCodeChange = (code: string) => {
    setOtpCode(code);
    if (codeError) {
      setCodeError(false);
      setErrorMsg(null);
    }
  };

  React.useEffect(() => {
    if (visible) {
      setOtpCode(initialCode);
      setErrorMsg(null);
      setCodeError(false);
    }
  }, [visible, initialCode]);

  const isPickup = type === 'pickup';
  const modalTitle = partyName
    ? `Code de ${partyName}`
    : isPickup ? 'Code du vendeur' : 'Code du client';
  const personRole = partyName || (isPickup ? 'le vendeur' : 'le client');

  const handleTakePhoto = async () => {
    Haptics.lightImpact();
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      showAlert('Permission requise', 'L’accès à la caméra est nécessaire pour photographier le colis.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      quality: 0.5,
      allowsEditing: true,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      setPhotoUri(result.assets[0].uri);
      setPhotoBase64(result.assets[0].base64 ?? null);
      if (!codeError) setErrorMsg(null);
      Haptics.selection();
    }
  };

  const handleConfirm = async () => {
    if (otpCode.length !== 6) {
      setCodeError(true);
      setErrorMsg(`Saisissez les 6 chiffres donnés par ${personRole}.`);
      return;
    }
    if (!photoUri && !practiceCode) {
      setCodeError(false);
      setErrorMsg('Prenez une photo du colis avant de confirmer.');
      return;
    }

    try {
      setErrorMsg(null);
      setCodeError(false);
      await onSubmit(otpCode, photoUri ?? '', photoBase64);
      setOtpCode('');
      setPhotoUri(null);
      setPhotoBase64(null);
    } catch (err: any) {
      setCodeError(true);
      setErrorMsg(formatUserErrorMessage(err, 'Code incorrect ou erreur de validation'));
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={modalTitle}>
      <View style={styles.content}>
        <Text style={styles.lead}>
          {practiceCode
            ? `Pour cet essai, ${personRole} vous donne le code ${practiceCode.slice(0, 3)}\u00A0${practiceCode.slice(3)}.`
            : isPickup
              ? 'Demandez le code affiché sur le téléphone du vendeur.'
              : 'Demandez au client son code de remise.'}
        </Text>
        <OtpInput
          length={6}
          value={otpCode}
          onChange={handleCodeChange}
          isError={codeError}
          autoFocus={visible && initialCode.length < 6}
        />

        {onScan && (
          <TouchableOpacity hitSlop={4} onPress={onScan} style={styles.scanLink} activeOpacity={0.8}>
            <Text style={styles.scanLinkText}>Scanner le QR à la place</Text>
          </TouchableOpacity>
        )}

        <Text style={styles.photoLabel}>{isPickup ? 'Photo du colis' : 'Photo de la remise'} ({practiceCode ? 'facultative pour l’essai' : 'obligatoire'})</Text>
        {photoUri ? (
          <View style={styles.photoRowDone}>
            <Image source={{ uri: photoUri }} style={styles.photoThumb} />
            <View style={{ flex: 1 }}>
              <View style={styles.photoStatusRow}>
                <CheckCircle2 size={15} color={colors.status.successDark} />
                <Text style={styles.photoDoneText}>Photo du colis prête</Text>
              </View>
              <Text style={styles.photoDoneSub}>Prête pour validation</Text>
            </View>
            <TouchableOpacity hitSlop={7} onPress={handleTakePhoto} style={styles.retakeBtn} activeOpacity={0.8}>
              <Camera size={14} color={colors.grey[700]} />
              <Text style={styles.retakeText}>Refaire</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            hitSlop={4}
            onPress={handleTakePhoto}
            activeOpacity={0.85}
            style={styles.cameraRow}
          >
            <View style={styles.cameraIconWrap}>
              <Camera size={20} color={colors.primary.DEFAULT} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cameraText}>
                {isPickup ? 'Prendre la photo du colis' : 'Photo de remise au client'}
              </Text>
              <Text style={styles.cameraSub}>Appuyez ici pour ouvrir l’appareil photo</Text>
            </View>
          </TouchableOpacity>
        )}

        {checklist && checklist.length > 0 && (
          <View style={styles.checkBox}>
            <Text style={styles.checkTitle}>Avant de valider, vérifiez</Text>
            {checklist.map((c) => (
              <View key={c} style={styles.checkRow}>
                <CheckCircle2 size={15} color={colors.status.successDark} />
                <Text style={styles.checkText}>{c}</Text>
              </View>
            ))}
          </View>
        )}

        {errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

        <Button
          title={isPickup ? 'Valider la récupération' : 'Livraison terminée'}
          variant="primary"
          size="lg"
          loading={loading}
          disabled={otpCode.length !== 6 || (!photoUri && !practiceCode) || loading}
          onPress={handleConfirm}
          fullWidth
          style={styles.submitBtn}
        />
        <Text style={styles.gpsNote}>
          {practiceCode ? 'Pendant une vraie course, votre position est vérifiée' : 'Votre position est vérifiée'} : restez à moins de 100 m {isPickup ? 'de la boutique' : 'du client'}.
        </Text>
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing[2],
    gap: spacing[2],
  },
  cameraRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    borderWidth: 1.5,
    borderColor: colors.primary[200],
    borderStyle: 'dashed',
    borderRadius: radii.xl,
    backgroundColor: colors.primary[50],
    paddingHorizontal: spacing[3],
    paddingVertical: 10,
    marginTop: spacing[1],
  },
  cameraIconWrap: {
    width: 38,
    height: 38,
    borderRadius: radii.lg,
    backgroundColor: colors.bg.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primary[100],
  },
  cameraText: {
    color: colors.primary[700],
    fontSize: 13,
    fontFamily: typography.families.bold,
  },
  cameraSub: {
    color: colors.grey[600],
    fontSize: 11,
    marginTop: 1,
  },
  photoRowDone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: radii.xl,
    padding: 8,
    marginTop: spacing[1],
  },
  photoThumb: {
    width: 44,
    height: 44,
    borderRadius: radii.lg,
    backgroundColor: colors.bg.subtle,
  },
  photoStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  photoDoneText: {
    color: '#065F46',
    fontSize: 13,
    fontFamily: typography.families.bold,
  },
  photoDoneSub: {
    color: '#047857',
    fontSize: 11,
    marginTop: 1,
  },
  retakeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.surface,
    borderWidth: 1,
    borderColor: '#D1FAE5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.md,
    gap: 5,
  },
  retakeText: {
    color: colors.grey[800],
    fontSize: 11,
    fontFamily: typography.families.semibold,
  },
  errorText: {
    color: colors.status.error,
    fontSize: 12,
    fontFamily: typography.families.medium,
    textAlign: 'center',
    marginTop: 2,
  },
  submitBtn: {
    marginTop: spacing[1],
  },
  lead: { fontSize: 14, fontFamily: typography.families.normal, color: colors.text.body },
  scanLink: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  scanLinkText: { fontSize: 14, fontFamily: typography.families.semibold, color: colors.primary[700] },
  photoLabel: { fontSize: 13, fontFamily: typography.families.semibold, color: colors.text.body, marginTop: spacing[1] },
  checkBox: { gap: 6, padding: spacing[3], borderRadius: radii.lg, backgroundColor: colors.bg.subtle },
  checkTitle: { fontSize: 13, fontFamily: typography.families.bold, color: colors.text.DEFAULT },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkText: { flex: 1, fontSize: 13, fontFamily: typography.families.normal, color: colors.text.body },
  gpsNote: { fontSize: 12, fontFamily: typography.families.normal, color: colors.text.muted, textAlign: 'center' },
});
