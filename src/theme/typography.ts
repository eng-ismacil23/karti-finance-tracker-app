export const fonts = {
  display: 'SpaceGrotesk_700Bold',
  displaySemi: 'SpaceGrotesk_600SemiBold',
  displayMedium: 'SpaceGrotesk_500Medium',
  sans: 'Inter_500Medium',
  sansRegular: 'Inter_400Regular',
  sansSemi: 'Inter_600SemiBold',
  sansBold: 'Inter_700Bold',
} as const;

export const typeScale = {
  heroNumber: { fontFamily: fonts.display, fontSize: 36, lineHeight: 40 },
  dialNumber: { fontFamily: fonts.display, fontSize: 48, lineHeight: 52 },
  amountInput: { fontFamily: fonts.display, fontSize: 52, lineHeight: 56 },
  title: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32 },
  heading: { fontFamily: fonts.display, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 16 },
  micro: { fontFamily: fonts.sansSemi, fontSize: 11, lineHeight: 14 },
} as const;
