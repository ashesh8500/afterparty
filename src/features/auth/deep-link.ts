import type { EmailOtpType } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';

import { supabase } from '@/src/lib/supabase/client';

const authCallbackPath = 'auth/callback';
const supportedOtpTypes = new Set<EmailOtpType>([
  'signup',
  'magiclink',
  'recovery',
  'invite',
  'email_change',
  'email',
]);

function mergeAuthParams(url: string) {
  const [base, hash = ''] = url.split('#');
  const search = base.includes('?') ? base.slice(base.indexOf('?') + 1) : '';
  const params = new URLSearchParams(search);
  const hashParams = new URLSearchParams(hash);

  for (const [key, value] of hashParams.entries()) {
    if (!params.has(key)) {
      params.set(key, value);
    }
  }

  return params;
}

export function getAuthRedirectUrl() {
  return Linking.createURL(authCallbackPath);
}

export async function exchangeSessionFromUrl(url: string) {
  const params = mergeAuthParams(url);
  const code = params.get('code');
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  const tokenHash = params.get('token_hash');
  const type = params.get('type');

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      throw error;
    }

    return true;
  }

  if (accessToken && refreshToken) {
    const { error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });

    if (error) {
      throw error;
    }

    return true;
  }

  if (tokenHash && type && supportedOtpTypes.has(type as EmailOtpType)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: type as EmailOtpType,
    });

    if (error) {
      throw error;
    }

    return true;
  }

  return false;
}
