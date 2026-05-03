import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

import { env } from '@/src/lib/env';
import type { Database } from '@/src/types/database';

const fallbackUrl = env.supabaseUrl || 'https://placeholder.supabase.co';
const fallbackKey = env.supabaseAnonKey || 'placeholder-anon-key';

export const supabase = createClient<Database>(fallbackUrl, fallbackKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
}) as any;
