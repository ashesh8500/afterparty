import type { ExpoConfig } from 'expo/config';

const easProjectIdFallback = 'cfc3bff9-9072-4def-8963-671288333c56';
const ownerFallback = 'ashesh8500';

function readConfigValue(value: string | undefined, fallback?: string) {
  if (!value || value.startsWith('your-')) {
    return fallback;
  }

  return value;
}

const projectId = readConfigValue(process.env.EXPO_PUBLIC_EAS_PROJECT_ID, easProjectIdFallback);
const owner = readConfigValue(process.env.EXPO_PUBLIC_EXPO_OWNER, ownerFallback);

const config: ExpoConfig = {
  name: 'Afterparty',
  slug: 'afterparty',
  owner,
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'afterparty',
  icon: './assets/images/icon.png',
  userInterfaceStyle: 'dark',
  splash: {
    image: './assets/images/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#090611',
  },
  ios: {
    supportsTablet: false,
    bundleIdentifier: process.env.EXPO_PUBLIC_IOS_BUNDLE_IDENTIFIER ?? 'com.afterparty.alpha',
    infoPlist: {
      NSCameraUsageDescription: 'Afterparty uses your camera so you can drop into video rooms with friends.',
      NSMicrophoneUsageDescription: 'Afterparty uses your microphone so you can talk in rooms.',
      NSPhotoLibraryUsageDescription: 'Afterparty uses your photos so you can choose a profile picture.',
      UIBackgroundModes: ['remote-notification'],
    },
  },
  android: {
    package: process.env.EXPO_PUBLIC_ANDROID_PACKAGE ?? 'com.afterparty.alpha',
    permissions: [
      'android.permission.ACCESS_NETWORK_STATE',
      'android.permission.BLUETOOTH',
      'android.permission.CAMERA',
      'android.permission.INTERNET',
      'android.permission.MODIFY_AUDIO_SETTINGS',
      'android.permission.POST_NOTIFICATIONS',
      'android.permission.RECORD_AUDIO',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.WAKE_LOCK',
    ],
    adaptiveIcon: {
      backgroundColor: '#090611',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    bundler: 'metro',
    output: 'static',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-dev-client',
    'expo-notifications',
    '@livekit/react-native-expo-plugin',
    '@config-plugins/react-native-webrtc',
    [
      'expo-image-picker',
      {
        photosPermission: 'Allow Afterparty to choose a profile photo for your account.',
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    eas: {
      projectId,
    },
  },
};

export default config;
