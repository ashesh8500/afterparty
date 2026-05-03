import { Redirect } from 'expo-router';

import { ConfigRequiredScreen } from '@/src/components/ui/config-required-screen';
import { LoadingScreen } from '@/src/components/ui/loading-screen';
import { isEnvConfigured } from '@/src/lib/env';
import { isProfileComplete, useSessionStore } from '@/src/store/session-store';

export default function Index() {
  const isReady = useSessionStore((state) => state.isReady);
  const session = useSessionStore((state) => state.session);
  const profile = useSessionStore((state) => state.profile);
  const isProfileLoading = useSessionStore((state) => state.isProfileLoading);

  if (!isEnvConfigured) {
    return <ConfigRequiredScreen />;
  }

  if (!isReady || isProfileLoading) {
    return <LoadingScreen />;
  }

  if (!session) {
    return <Redirect href="/(auth)/welcome" />;
  }

  if (!isProfileComplete(profile)) {
    return <Redirect href="/(auth)/profile-setup" />;
  }

  return <Redirect href="/(app)/(tabs)" />;
}
