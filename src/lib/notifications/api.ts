import { supabase } from '@/src/lib/supabase/client';

export type NotificationEventType =
  | 'room_invite'
  | 'room_knock'
  | 'room_knock_accepted'
  | 'friend_activity';

export async function sendNotificationEvent(input: {
  type: NotificationEventType;
  recipientIds: string[];
  roomId?: string;
  actorId?: string;
  title?: string;
  body?: string;
  data?: Record<string, string>;
}) {
  const { data, error } = await supabase.functions.invoke('notify', {
    body: input,
  });

  if (error) throw error;
  return data;
}
