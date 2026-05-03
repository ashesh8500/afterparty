export const colors = {
  bg: '#090611',
  bgElevated: '#120B1A',
  bgMuted: '#1B1127',
  card: '#1E1526',
  cardSoft: '#231A2D',
  cardBorder: 'rgba(255,255,255,0.08)',
  text: '#F7F1F8',
  textMuted: '#B7AABD',
  textSoft: '#8F8397',
  coral: '#FF7B8B',
  tangerine: '#FFB26B',
  mint: '#66E3D0',
  success: '#6EE7B7',
  danger: '#FF6F7C',
  warning: '#F8C96E',
  presenceOnline: '#66E3D0',
  presenceOffline: '#6D6178',
  overlay: 'rgba(8, 5, 14, 0.72)',
  shadow: 'rgba(0, 0, 0, 0.24)',
  glass: 'rgba(255,255,255,0.09)',
};

export const gradients = {
  brand: ['#FF7B8B', '#FFB26B', '#66E3D0'],
  ambient: ['#140B1A', '#1B1025', '#090611'],
  roomGlow: ['rgba(255,123,139,0.34)', 'rgba(102,227,208,0.08)'],
  pill: ['rgba(255,255,255,0.18)', 'rgba(255,255,255,0.06)'],
} as const;

export const spacing = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 20,
  xl: 28,
  xxl: 36,
} as const;

export const radii = {
  xs: 10,
  sm: 14,
  md: 20,
  lg: 28,
  pill: 999,
} as const;

export const shadows = {
  glow: {
    shadowColor: '#000000',
    shadowOpacity: 0.3,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  soft: {
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
};

export const typography = {
  display: 'Sora_700Bold',
  heading: 'Sora_600SemiBold',
  body: 'Manrope_500Medium',
  bodyStrong: 'Manrope_700Bold',
  bodySemibold: 'Manrope_600SemiBold',
} as const;
