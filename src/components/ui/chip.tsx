import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { AppText } from '@/src/components/ui/app-text';
import { colors, gradients, radii } from '@/src/styles/tokens';

export function Chip({ label, accent = false }: { label: string; accent?: boolean }) {
  if (accent) {
    return (
      <LinearGradient colors={[...gradients.pill]} style={styles.shell}>
        <AppText variant="meta" style={styles.text}>
          {label}
        </AppText>
      </LinearGradient>
    );
  }

  return (
    <View style={styles.shell}>
      <AppText variant="meta" style={styles.text}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  text: {
    color: colors.text,
  },
});
