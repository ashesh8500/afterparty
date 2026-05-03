import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/src/components/ui/app-text';
import { Screen } from '@/src/components/ui/screen';
import { colors, spacing } from '@/src/styles/tokens';

export function LoadingScreen({ label = 'Spinning up the hallway…' }: { label?: string }) {
  return (
    <Screen>
      <View style={styles.center}>
        <ActivityIndicator color={colors.mint} size="large" />
        <AppText variant="meta">{label}</AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
});
