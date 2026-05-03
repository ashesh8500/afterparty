import { AppState } from 'react-native';
import { useEffect } from 'react';

import { isEnvConfigured } from '@/src/lib/env';
import { supabase } from '@/src/lib/supabase/client';
import { useSessionStore } from '@/src/store/session-store';
import { useUiStore } from '@/src/store/ui-store';

export function usePresenceHeartbeat() {
  const session = useSessionStore((state) => state.session);
  const profile = useSessionStore((state) => state.profile);
  const activeRoomId = useUiStore((state) => state.activeRoomId);

  useEffect(() => {
    if (!session?.user || !profile || !isEnvConfigured) return;

    const sendPresence = async (state?: 'offline' | 'online' | 'in_room' | 'invisible') => {
      const presenceState =
        state ??
        (profile.visibility_mode === 'invisible' ? 'invisible' : activeRoomId ? 'in_room' : 'online');

      await supabase.rpc('record_presence', {
        p_state: presenceState,
        p_room_id: presenceState === 'in_room' ? activeRoomId : null,
      });
    };

    void sendPresence();
    const interval = setInterval(() => {
      void sendPresence();
    }, 60_000);

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void sendPresence();
        return;
      }

      if (nextState === 'background' || nextState === 'inactive') {
        void sendPresence(profile.visibility_mode === 'invisible' ? 'invisible' : 'offline');
      }
    });

    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, [activeRoomId, profile, session?.user]);
}
