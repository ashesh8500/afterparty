import { useQuery } from '@tanstack/react-query';

import { useRealtimeInvalidate } from '@/src/hooks/use-realtime-invalidate';
import { supabase } from '@/src/lib/supabase/client';
import type {
  Message,
  Profile,
  Room,
  RoomInvite,
  RoomKnock,
  RoomMember,
  RoomPrivacy,
} from '@/src/types/database';

export type RoomMessage = Message & {
  sender: Profile | null;
};

export type RoomParticipant = RoomMember & {
  profile: Profile | null;
};

export type RoomDetails = {
  room: Room;
  host: Profile | null;
  access:
    | {
        room_id: string;
        room_name: string;
        privacy: RoomPrivacy;
        host_id: string;
        can_view: boolean;
        can_join: boolean;
        can_manage: boolean;
        occupancy: number;
        invite_status: RoomInvite['status'] | null;
        knock_status: RoomKnock['status'] | null;
      }
    | null;
  participants: RoomParticipant[];
  messages: RoomMessage[];
  knocks: (RoomKnock & { requester: Profile | null })[];
};

async function fetchProfilesByIds(ids: string[]) {
  if (!ids.length) return [];
  const { data, error } = await supabase.from('profiles').select('*').in('id', ids);
  if (error) throw error;
  return (data ?? []) as Profile[];
}

export async function createRoom(input: {
  name: string;
  privacy: RoomPrivacy;
  invitedUserIds?: string[];
}) {
  const { data, error } = await supabase.rpc('create_room', {
    p_name: input.name,
    p_privacy: input.privacy,
    p_invited_user_ids: input.invitedUserIds ?? [],
  });

  if (error) throw error;
  return data;
}

export async function enterRoom(roomId: string) {
  const { data, error } = await supabase.rpc('enter_room', {
    p_room_id: roomId,
  });

  if (error) throw error;
  return data;
}

export async function leaveRoom(roomId: string) {
  const { data, error } = await supabase.rpc('leave_room', {
    p_room_id: roomId,
  });

  if (error) throw error;
  return data;
}

export async function knockRoom(roomId: string) {
  const { data, error } = await supabase.rpc('knock_room', {
    p_room_id: roomId,
  });

  if (error) throw error;
  return data;
}

export async function respondToKnock(knockId: string, accept: boolean) {
  const { data, error } = await supabase.rpc('respond_to_knock', {
    p_knock_id: knockId,
    p_accept: accept,
  });

  if (error) throw error;
  return data;
}

export async function sendRoomInvites(roomId: string, recipientIds: string[]) {
  const { data, error } = await supabase.rpc('send_room_invites', {
    p_room_id: roomId,
    p_recipient_ids: recipientIds,
  });

  if (error) throw error;
  return data;
}

export async function respondToInvite(inviteId: string, accept: boolean) {
  const { data, error } = await supabase.rpc('respond_to_invite', {
    p_invite_id: inviteId,
    p_accept: accept,
  });

  if (error) throw error;
  return data;
}

export async function updateRoomPrivacy(roomId: string, privacy: RoomPrivacy) {
  const { data, error } = await supabase
    .from('rooms')
    .update({ privacy, last_activity_at: new Date().toISOString() })
    .eq('id', roomId)
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

export async function sendMessage(roomId: string, senderId: string, body: string) {
  const { data, error } = await supabase
    .from('messages')
    .insert({
      room_id: roomId,
      sender_id: senderId,
      body: body.trim(),
      kind: 'text',
    })
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

export async function fetchRoomDetails(roomId: string): Promise<RoomDetails> {
  const [
    { data: roomData, error: roomError },
    { data: accessRowsData, error: accessError },
    { data: membersData, error: memberError },
    { data: messagesData, error: messageError },
    { data: knocksData, error: knockError },
  ] = await Promise.all([
    supabase.from('rooms').select('*').eq('id', roomId).single(),
    supabase.rpc('room_access_snapshot', { p_room_id: roomId }),
    supabase
      .from('room_members')
      .select('*')
      .eq('room_id', roomId)
      .is('left_at', null)
      .order('joined_at', { ascending: true }),
    supabase.from('messages').select('*').eq('room_id', roomId).order('created_at', { ascending: true }).limit(80),
    supabase.from('room_knocks').select('*').eq('room_id', roomId).eq('status', 'pending'),
  ]);

  if (roomError) throw roomError;
  if (accessError) throw accessError;
  if (memberError) throw memberError;
  if (messageError) throw messageError;
  if (knockError) throw knockError;

  const room = roomData as Room;
  const accessRows = (accessRowsData ?? []) as NonNullable<RoomDetails['access']>[];
  const members = (membersData ?? []) as RoomMember[];
  const messages = (messagesData ?? []) as Message[];
  const knocks = (knocksData ?? []) as RoomKnock[];

  const referencedIds = new Set<string>([
    room.host_id,
    ...members.map((member) => member.user_id),
    ...messages.map((message) => message.sender_id),
    ...knocks.map((knock) => knock.requester_id),
  ]);
  const profiles = await fetchProfilesByIds(Array.from(referencedIds));
  const profilesById = new Map(profiles.map((profile) => [profile.id, profile]));

  return {
    room,
    host: profilesById.get(room.host_id) ?? null,
    access: accessRows?.[0] ?? null,
    participants: members.map((member) => ({
      ...member,
      profile: profilesById.get(member.user_id) ?? null,
    })),
    messages: messages.map((message) => ({
      ...message,
      sender: profilesById.get(message.sender_id) ?? null,
    })),
    knocks: knocks.map((knock) => ({
      ...knock,
      requester: profilesById.get(knock.requester_id) ?? null,
    })),
  };
}

export async function requestRoomToken(roomId: string, accessToken?: string) {
  const { data, error } = await supabase.functions.invoke('livekit-token', {
    headers: accessToken
      ? {
          Authorization: `Bearer ${accessToken}`,
        }
      : undefined,
    body: {
      roomId,
    },
  });

  if (error) {
    if (error.name === 'FunctionsHttpError' && error.context instanceof Response) {
      const response = error.context;
      let payload: unknown = null;

      try {
        const contentType = response.headers.get('content-type') ?? '';
        payload = contentType.includes('application/json')
          ? await response.clone().json()
          : await response.clone().text();
      } catch {
        payload = null;
      }

      if (__DEV__) {
        console.warn('livekit-token response failed', {
          status: response.status,
          requestId: response.headers.get('sb-request-id'),
          payload,
        });
      }

      if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
        const record = payload as { error?: string; message?: string; reason?: string; code?: number };

        if (record.reason === 'knock_pending') {
          throw new Error('The host still needs to accept your knock before video can start.');
        }

        if (record.reason === 'room_locked') {
          throw new Error('This room is closed right now. Head back to the hallway and try again later.');
        }

        if (record.error === 'Server configuration is incomplete.') {
          throw new Error('The LiveKit token service is incomplete. Re-run backend setup and redeploy the Edge Functions.');
        }

        if (typeof record.error === 'string' && record.error.trim().length) {
          throw new Error(record.error);
        }

        if (typeof record.message === 'string' && record.message.trim().length) {
          throw new Error(record.message);
        }
      }

      if (typeof payload === 'string' && payload.trim().length) {
        throw new Error(payload.trim());
      }

      if (response.status === 401) {
        throw new Error('Your session is not reaching the room token service. Reload the app and sign in again.');
      }

      throw new Error(`Room token request failed (${response.status}).`);
    }

    throw error;
  }
  return data as {
    token: string;
    url: string;
    room: {
      id: string;
      name: string;
      privacy: RoomPrivacy;
    };
  };
}

export function useRoomDetails(roomId?: string) {
  useRealtimeInvalidate(
    `room-${roomId ?? 'unknown'}`,
    ['room', roomId],
    ['rooms', 'room_members', 'messages', 'room_knocks', 'room_invites', 'profiles'],
    Boolean(roomId),
  );

  return useQuery({
    queryKey: ['room', roomId],
    queryFn: () => fetchRoomDetails(roomId as string),
    enabled: Boolean(roomId),
  });
}
