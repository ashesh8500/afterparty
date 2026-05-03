import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { useEffect } from 'react';

import { env } from '@/src/lib/env';
import { supabase } from '@/src/lib/supabase/client';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowList: true,
  }),
});

export async function registerPushToken(userId: string) {
  if (!Device.isDevice) return null;

  const permissions = await Notifications.getPermissionsAsync();
  let status = permissions.status;

  if (status !== 'granted') {
    const next = await Notifications.requestPermissionsAsync();
    status = next.status;
  }

  if (status !== 'granted') {
    return null;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
    });
  }

  const projectId =
    env.easProjectId ||
    Constants.expoConfig?.extra?.eas?.projectId ||
    Constants.easConfig?.projectId;

  const pushToken = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);

  const { error } = await supabase.from('push_tokens').upsert(
    {
      user_id: userId,
      token: pushToken.data,
      platform: Platform.OS,
      device_name: Device.deviceName ?? null,
      is_active: true,
    },
    {
      onConflict: 'token',
    },
  );

  if (error) throw error;
  return pushToken.data;
}

export function usePushRegistration(userId?: string) {
  useEffect(() => {
    if (!userId) return;
    void registerPushToken(userId).catch((error) => {
      if (__DEV__) {
        console.warn('Push registration failed', error);
      }
    });
  }, [userId]);
}
