import { Redirect, Stack } from 'expo-router';

import { LoadingScreen } from '@/src/components/ui/loading-screen';
import { usePresenceHeartbeat } from '@/src/hooks/use-presence-heartbeat';
import { usePushRegistration } from '@/src/lib/notifications/register';
import { colors } from '@/src/styles/tokens';
import { isProfileComplete, useSessionStore } from '@/src/store/session-store';

export default function AppLayout() {
  const isReady = useSessionStore((state) => state.isReady);
  const session = useSessionStore((state) => state.session);
  const profile = useSessionStore((state) => state.profile);
  const isProfileLoading = useSessionStore((state) => state.isProfileLoading);

  usePresenceHeartbeat();
  usePushRegistration(session?.user.id);

  if (!isReady || isProfileLoading) {
    return <LoadingScreen />;
  }

  if (!session) {
    return <Redirect href="/(auth)/welcome" />;
  }

  if (!isProfileComplete(profile)) {
    return <Redirect href="/(auth)/profile-setup" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        headerTitleStyle: { color: colors.text },
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen
        name="room/create"
        options={{
          headerShown: true,
          title: 'New Room',
          presentation: 'formSheet',
          sheetGrabberVisible: true,
          sheetAllowedDetents: [0.8, 1.0],
        }}
      />
      <Stack.Screen name="room/[roomId]" options={{ presentation: 'fullScreenModal' }} />
    </Stack>
  );
}
