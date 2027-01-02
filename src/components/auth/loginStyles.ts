import { StyleSheet } from 'react-native';
import { colors, radii, spacing, typography } from '@daloa/ui';

export const loginStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.DEFAULT,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing[5],
    paddingBottom: spacing[6],
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing[4],
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.xl,
    backgroundColor: colors.bg.surface,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    marginBottom: spacing[4],
  },
  title: {
    fontSize: 24,
    fontFamily: typography.families.black,
    color: colors.text.DEFAULT,
    marginBottom: spacing[1],
  },
  subtitle: {
    fontSize: 14,
    fontFamily: typography.families.normal,
    color: colors.text.muted,
    lineHeight: 20,
  },
  form: {
    backgroundColor: colors.bg.surface,
    borderRadius: radii['2xl'],
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    padding: spacing[5],
    gap: spacing[3],
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.status.errorLight,
    borderWidth: 1,
    borderColor: '#FEE2E2',
    borderRadius: radii.lg,
    padding: spacing[3],
  },
  errorText: {
    flex: 1,
    color: colors.status.errorDark,
    fontSize: 13,
    fontFamily: typography.families.medium,
  },
  forgotBtn: {
    alignSelf: 'flex-end',
    minHeight: 44,
    justifyContent: 'center',
    marginTop: -spacing[3],
  },
  forgotText: {
    fontSize: 13,
    fontFamily: typography.families.semibold,
    color: colors.primary[700],
  },
  registerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    flexWrap: 'wrap',
  },
  registerBtn: {
    minHeight: 44,
    justifyContent: 'center',
  },
  registerText: {
    fontSize: 13,
    fontFamily: typography.families.normal,
    color: colors.text.muted,
  },
  registerLink: {
    fontSize: 13,
    fontFamily: typography.families.bold,
    color: colors.primary[700],
  },
});
