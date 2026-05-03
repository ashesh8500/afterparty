import { useEffect } from 'react';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';

import { supabase } from '@/src/lib/supabase/client';

type TableName =
  | 'profiles'
  | 'friend_requests'
  | 'friendships'
  | 'rooms'
  | 'room_members'
  | 'room_invites'
  | 'room_knocks'
  | 'messages'
  | 'notification_events'
  | 'push_tokens';

export function useRealtimeInvalidate(
  channelName: string,
  queryKey: QueryKey,
  tables: TableName[],
  enabled = true,
) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;

    const channel = supabase.channel(channelName);

    tables.forEach((table) => {
      channel.on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey });
        },
      );
    });

    channel.subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [channelName, enabled, queryClient, queryKey, tables]);
}
