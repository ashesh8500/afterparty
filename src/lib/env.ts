const requiredKeys = [
  'EXPO_PUBLIC_SUPABASE_URL',
  'EXPO_PUBLIC_SUPABASE_ANON_KEY',
  'EXPO_PUBLIC_LIVEKIT_URL',
] as const;

function isConfiguredValue(value: string | undefined) {
  if (!value) return false;

  return !value.startsWith('your-') && !value.includes('placeholder');
}

export const env = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  livekitUrl: process.env.EXPO_PUBLIC_LIVEKIT_URL ?? '',
  easProjectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID ?? '',
};

export const missingEnvKeys = requiredKeys.filter((key) => !isConfiguredValue(process.env[key]));
export const isEnvConfigured = missingEnvKeys.length === 0;
