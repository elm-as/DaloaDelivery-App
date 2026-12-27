export const typography = {
  // Figtree : plus étroite et plus douce qu'Inter. Quatre graisses, pas plus :
  // quand tout est très gras, plus rien ne ressort.
  families: {
    normal: 'Figtree_400Regular',
    medium: 'Figtree_500Medium',
    semibold: 'Figtree_600SemiBold',
    bold: 'Figtree_600SemiBold',
    extrabold: 'Figtree_700Bold',
    black: 'Figtree_700Bold',
  },
  sizes: {
    xs: 12,
    sm: 15,
    base: 16,
    lg: 18,
    xl: 20,
    '2xl': 22,
    '3xl': 28,
    '4xl': 34,
  },
  weights: {
    normal: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    extrabold: '800' as const,
    black: '900' as const,
  },
  lineHeights: {
    xs: 16,
    sm: 20,
    base: 22,
    lg: 24,
    xl: 28,
    '2xl': 28,
    '3xl': 34,
    '4xl': 42,
  },
};

export type TypographyWeight = keyof typeof typography.weights;

export const fontFamilyForWeight = (weight: TypographyWeight = 'normal') =>
  typography.families[weight];
