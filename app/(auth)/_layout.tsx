import { Redirect, Stack } from 'expo-router';

import { LoadingScreen } from '@/src/components/ui/loading-screen';
import { colors } from '@/src/styles/tokens';
import { isProfileComplete, useSessionStore } from '@/src/store/session-store';

export default function AuthLayout() {
  const isReady = useSessionStore((state) => state.isReady);
  const session = useSessionStore((state) => state.session);
  const profile = useSessionStore((state) => state.profile);
  const isProfileLoading = useSessionStore((state) => state.isProfileLoading);

  if (!isReady || isProfileLoading) {
    return <LoadingScreen />;
  }

  if (session && isProfileComplete(profile)) {
    return <Redirect href="/(app)/(tabs)" />;
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        headerTitleStyle: { color: colors.text },
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="welcome" options={{ headerShown: false }} />
      <Stack.Screen name="verify" options={{ title: 'Verify', headerShown: true }} />
      <Stack.Screen name="profile-setup" options={{ title: 'Profile', headerShown: true }} />
    </Stack>
  );
}
