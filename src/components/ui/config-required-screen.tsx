import { StyleSheet, View } from 'react-native';

import { AppText } from '@/src/components/ui/app-text';
import { EmptyState } from '@/src/components/ui/empty-state';
import { Screen } from '@/src/components/ui/screen';
import { missingEnvKeys } from '@/src/lib/env';
import { colors, spacing } from '@/src/styles/tokens';

export function ConfigRequiredScreen() {
  return (
    <Screen>
      <View style={styles.header}>
        <AppText variant="caption" style={{ color: colors.mint }}>
          Afterparty
        </AppText>
        <AppText variant="display">Connect your stack before you party.</AppText>
        <AppText variant="body" style={{ color: colors.textMuted }}>
          This build is real. Add your real Supabase and LiveKit values to `.env`, then fully restart Expo.
        </AppText>
      </View>

      <EmptyState
        eyebrow="Config required"
        title={missingEnvKeys.join('\n')}
        body="Placeholder values still count as unconfigured. See README.md and docs/setup.md for the exact setup path for Supabase, LiveKit Cloud, EAS, and push notifications."
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    marginTop: spacing.xl,
    gap: spacing.md,
  },
});
