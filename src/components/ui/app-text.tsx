import { Text, type TextProps } from 'react-native';

import { colors, typography } from '@/src/styles/tokens';

type Variant = 'display' | 'title' | 'section' | 'body' | 'bodyStrong' | 'meta' | 'caption';

const variantStyles: Record<Variant, TextProps['style']> = {
  display: {
    fontSize: 34,
    lineHeight: 40,
    fontFamily: typography.display,
    color: colors.text,
    letterSpacing: -1.1,
  },
  title: {
    fontSize: 24,
    lineHeight: 30,
    fontFamily: typography.heading,
    color: colors.text,
    letterSpacing: -0.7,
  },
  section: {
    fontSize: 18,
    lineHeight: 24,
    fontFamily: typography.heading,
    color: colors.text,
    letterSpacing: -0.3,
  },
  body: {
    fontSize: 16,
    lineHeight: 22,
    fontFamily: typography.body,
    color: colors.text,
  },
  bodyStrong: {
    fontSize: 16,
    lineHeight: 22,
    fontFamily: typography.bodyStrong,
    color: colors.text,
  },
  meta: {
    fontSize: 14,
    lineHeight: 18,
    fontFamily: typography.bodySemibold,
    color: colors.textMuted,
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: typography.bodySemibold,
    color: colors.textSoft,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
};

type AppTextProps = TextProps & {
  variant?: Variant;
};

export function AppText({ variant = 'body', style, ...props }: AppTextProps) {
  return <Text style={[variantStyles[variant], style]} {...props} />;
}
