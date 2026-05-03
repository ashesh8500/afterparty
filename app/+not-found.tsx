import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/src/components/ui/app-button';
import { AppText } from '@/src/components/ui/app-text';
import { Screen } from '@/src/components/ui/screen';
import { spacing } from '@/src/styles/tokens';

export default function NotFoundScreen() {
  return (
    <Screen>
      <View style={styles.wrapper}>
        <AppText variant="display">This room evaporated.</AppText>
        <AppText variant="body">
          The route you opened does not exist in this build. Jump back to the hallway.
        </AppText>
        <Link href="/" asChild>
          <AppButton label="Back to hallway" onPress={() => {}} />
        </Link>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.md,
  },
});
