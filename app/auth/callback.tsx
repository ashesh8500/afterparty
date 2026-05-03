import { useEffect, useState } from 'react';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/src/components/ui/app-button';
import { AppText } from '@/src/components/ui/app-text';
import { GlassCard } from '@/src/components/ui/glass-card';
import { LoadingScreen } from '@/src/components/ui/loading-screen';
import { Screen } from '@/src/components/ui/screen';
import { exchangeSessionFromUrl } from '@/src/features/auth/deep-link';
import { colors, spacing } from '@/src/styles/tokens';

export default function AuthCallbackScreen() {
  const router = useRouter();
  const url = Linking.useURL();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const completeAuth = async () => {
      const initialUrl = url ?? (await Linking.getInitialURL());

      if (!active) return;

      if (!initialUrl) {
        setErrorMessage('No auth callback was found in the app launch URL.');
        return;
      }

      try {
        const handled = await exchangeSessionFromUrl(initialUrl);

        if (!active) return;

        if (!handled) {
          setErrorMessage('The login link opened, but it did not include a usable session payload.');
          return;
        }

        router.replace('/');
      } catch (error) {
        if (!active) return;

        setErrorMessage(error instanceof Error ? error.message : 'Failed to finish sign-in.');
      }
    };

    void completeAuth();

    return () => {
      active = false;
    };
  }, [router, url]);

  if (!errorMessage) {
    return <LoadingScreen label="Opening your invite…" />;
  }

  return (
    <Screen>
      <View style={styles.hero}>
        <AppText variant="caption" style={{ color: colors.coral }}>
          Auth callback
        </AppText>
        <AppText variant="display">That link didn’t finish the handoff.</AppText>
      </View>

      <GlassCard>
        <AppText variant="body" style={{ color: colors.textMuted }}>
          {errorMessage}
        </AppText>
        <AppButton label="Back to sign in" onPress={() => router.replace('/(auth)/welcome')} />
      </GlassCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    flex: 1,
    justifyContent: 'flex-end',
    gap: spacing.md,
  },
});
