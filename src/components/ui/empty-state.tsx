import { StyleSheet, View } from 'react-native';

import { AppText } from '@/src/components/ui/app-text';
import { GlassCard } from '@/src/components/ui/glass-card';
import { colors, spacing } from '@/src/styles/tokens';

export function EmptyState({
  eyebrow,
  title,
  body,
}: {
  eyebrow?: string;
  title: string;
  body: string;
}) {
  return (
    <GlassCard style={styles.card}>
      {eyebrow ? (
        <AppText variant="caption" style={{ color: colors.mint }}>
          {eyebrow}
        </AppText>
      ) : null}
      <AppText variant="title">{title}</AppText>
      <AppText variant="body" style={{ color: colors.textMuted }}>
        {body}
      </AppText>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: spacing.sm,
  },
});
