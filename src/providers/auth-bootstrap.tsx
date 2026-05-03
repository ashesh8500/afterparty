import type { Session } from '@supabase/supabase-js';
import { useEffect } from 'react';

import { queryClient } from '@/src/lib/query-client';
import { supabase } from '@/src/lib/supabase/client';
import { useSessionStore } from '@/src/store/session-store';

async function loadViewerProfile(userId: string) {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

export function AuthBootstrap() {
  const setReady = useSessionStore((state) => state.setReady);
  const setSession = useSessionStore((state) => state.setSession);
  const setProfile = useSessionStore((state) => state.setProfile);
  const setProfileLoading = useSessionStore((state) => state.setProfileLoading);
  const reset = useSessionStore((state) => state.reset);

  useEffect(() => {
    let mounted = true;

    const syncProfile = async (userId?: string) => {
      if (!userId) {
        setProfile(null);
        setProfileLoading(false);
        return;
      }

      setProfileLoading(true);

      try {
        const profile = await loadViewerProfile(userId);
        if (mounted) {
          setProfile(profile);
        }
      } catch (error) {
        if (__DEV__) {
          console.warn('Failed to load profile', error);
        }
        if (mounted) {
          setProfile(null);
        }
      } finally {
        if (mounted) {
          setProfileLoading(false);
        }
      }
    };

    const init = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!mounted) return;

      if (!session) {
        reset();
        return;
      }

      setSession(session);
      await syncProfile(session.user.id);
      if (mounted) {
        setReady(true);
      }
    };

    init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_: string, session: Session | null) => {
      setSession(session);
      queryClient.clear();

      if (!session) {
        reset();
        return;
      }

      void syncProfile(session.user.id).finally(() => {
        setReady(true);
      });
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [reset, setProfile, setProfileLoading, setReady, setSession]);

  return null;
}
