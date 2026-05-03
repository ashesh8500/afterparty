import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';

import type { Profile } from '@/src/types/database';

type SessionState = {
  isReady: boolean;
  isProfileLoading: boolean;
  session: Session | null;
  profile: Profile | null;
  setReady: (value: boolean) => void;
  setSession: (session: Session | null) => void;
  setProfileLoading: (value: boolean) => void;
  setProfile: (profile: Profile | null) => void;
  reset: () => void;
};

export const useSessionStore = create<SessionState>((set) => ({
  isReady: false,
  isProfileLoading: false,
  session: null,
  profile: null,
  setReady: (value) => set({ isReady: value }),
  setSession: (session) => set({ session }),
  setProfileLoading: (value) => set({ isProfileLoading: value }),
  setProfile: (profile) => set({ profile }),
  reset: () =>
    set({
      isReady: true,
      isProfileLoading: false,
      session: null,
      profile: null,
    }),
}));

export function isProfileComplete(profile: Profile | null) {
  return Boolean(profile?.username && profile?.display_name);
}
