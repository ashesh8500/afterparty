import { useQuery } from '@tanstack/react-query';

import { useRealtimeInvalidate } from '@/src/hooks/use-realtime-invalidate';
import { supabase } from '@/src/lib/supabase/client';
import type {
  FriendRequest,
  Profile,
  Room,
  RoomInvite,
  RoomKnock,
  RoomMember,
  Friendship,
} from '@/src/types/database';

export type HallwayRoom = {
  room: Room;
  host: Profile | null;
  participants: Profile[];
  occupancy: number;
  inviteStatus: RoomInvite['status'] | null;
  knockStatus: RoomKnock['status'] | null;
};

export type HallwayInvite = {
  invite: RoomInvite;
  sender: Profile | null;
  room: Room | null;
};

export type HallwayKnock = {
  knock: RoomKnock;
  requester: Profile | null;
  room: Room | null;
};

export type HallwayFriendRequest = {
  request: FriendRequest;
  sender: Profile | null;
};

export type HallwayData = {
  friends: Profile[];
  onlineFriends: Profile[];
  rooms: HallwayRoom[];
  invites: HallwayInvite[];
  knocks: HallwayKnock[];
  friendRequests: HallwayFriendRequest[];
};

function friendIdFromEdge(edge: Friendship, viewerId: string) {
  return edge.user_one_id === viewerId ? edge.user_two_id : edge.user_one_id;
}

function visiblePresence(profile: Profile, viewerId: string) {
  if (profile.id !== viewerId && profile.visibility_mode === 'invisible') {
    return 'offline';
  }
  return profile.presence_status;
}

async function fetchProfilesByIds(ids: string[]) {
  if (!ids.length) return [];
  const { data, error } = await supabase.from('profiles').select('*').in('id', ids);
  if (error) throw error;
  return (data ?? []) as Profile[];
}

export async function fetchHallwayData(viewerId: string): Promise<HallwayData> {
  const [
    { data: friendshipsData, error: friendshipError },
    { data: friendRequestsData, error: requestError },
    { data: roomsData, error: roomError },
    { data: invitesData, error: inviteError },
    { data: knocksForMeData, error: knockError },
  ] = await Promise.all([
    supabase.from('friendships').select('*').or(`user_one_id.eq.${viewerId},user_two_id.eq.${viewerId}`),
    supabase
      .from('friend_requests')
      .select('*')
      .eq('receiver_id', viewerId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false }),
    supabase
      .from('rooms')
      .select('*')
      .eq('status', 'active')
      .is('ended_at', null)
      .order('last_activity_at', { ascending: false }),
    supabase
      .from('room_invites')
      .select('*')
      .eq('recipient_id', viewerId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false }),
    supabase.from('room_knocks').select('*').eq('status', 'pending').order('created_at', { ascending: false }),
  ]);

  if (friendshipError) throw friendshipError;
  if (requestError) throw requestError;
  if (roomError) throw roomError;
  if (inviteError) throw inviteError;
  if (knockError) throw knockError;

  const friendships = (friendshipsData ?? []) as Friendship[];
  const friendRequests = (friendRequestsData ?? []) as FriendRequest[];
  const rooms = (roomsData ?? []) as Room[];
  const invites = (invitesData ?? []) as RoomInvite[];
  const knocksForMe = (knocksForMeData ?? []) as RoomKnock[];

  const roomIds = rooms.map((room) => room.id);
  const { data: roomMembersData, error: memberError } = roomIds.length
    ? await supabase
        .from('room_members')
        .select('*')
        .in('room_id', roomIds)
        .is('left_at', null)
        .order('joined_at', { ascending: true })
    : { data: [] as RoomMember[], error: null };

  if (memberError) throw memberError;

  const roomMembers = (roomMembersData ?? []) as RoomMember[];
  const friendIds = friendships.map((edge) => friendIdFromEdge(edge, viewerId));
  const referencedProfileIds = new Set<string>([
    ...friendIds,
    ...friendRequests.map((request) => request.sender_id),
    ...rooms.map((room) => room.host_id),
    ...roomMembers.map((member) => member.user_id),
    ...invites.map((invite) => invite.sender_id),
    ...knocksForMe.map((knock) => knock.requester_id),
  ]);

  const profiles = await fetchProfilesByIds(Array.from(referencedProfileIds));
  const profilesById = new Map(profiles.map((profile) => [profile.id, profile]));
  const roomsById = new Map(rooms.map((room) => [room.id, room]));
  const invitesByRoomId = new Map(invites.map((invite) => [invite.room_id, invite]));
  const knocksByRoomId = new Map(
    knocksForMe
      .filter((knock) => knock.requester_id === viewerId || roomsById.has(knock.room_id))
      .map((knock) => [knock.room_id, knock]),
  );

  const friendProfiles = friendIds
    .map((id) => profilesById.get(id))
    .filter((profile): profile is Profile => Boolean(profile))
    .sort((left, right) => {
      const leftOnline = visiblePresence(left, viewerId) === 'offline' ? 1 : 0;
      const rightOnline = visiblePresence(right, viewerId) === 'offline' ? 1 : 0;
      return leftOnline - rightOnline;
    });

  const hallwayRooms: HallwayRoom[] = rooms.map((room) => {
    const participants = roomMembers
      .filter((member) => member.room_id === room.id)
      .map((member) => profilesById.get(member.user_id))
      .filter((profile): profile is Profile => Boolean(profile));

    return {
      room,
      host: profilesById.get(room.host_id) ?? null,
      participants,
      occupancy: participants.length,
      inviteStatus: invitesByRoomId.get(room.id)?.status ?? null,
      knockStatus: knocksByRoomId.get(room.id)?.status ?? null,
    };
  });

  return {
    friends: friendProfiles,
    onlineFriends: friendProfiles.filter((profile) => visiblePresence(profile, viewerId) !== 'offline'),
    rooms: hallwayRooms,
    invites: invites.map((invite) => ({
      invite,
      sender: profilesById.get(invite.sender_id) ?? null,
      room: roomsById.get(invite.room_id) ?? null,
    })),
    knocks: knocksForMe
      .filter((knock) => roomsById.has(knock.room_id) && knock.requester_id !== viewerId)
      .map((knock) => ({
        knock,
        requester: profilesById.get(knock.requester_id) ?? null,
        room: roomsById.get(knock.room_id) ?? null,
      })),
    friendRequests: friendRequests.map((request) => ({
      request,
      sender: profilesById.get(request.sender_id) ?? null,
    })),
  };
}

export function useHallwayData(viewerId?: string) {
  useRealtimeInvalidate(
    `hallway-${viewerId ?? 'guest'}`,
    ['hallway', viewerId],
    ['profiles', 'friend_requests', 'friendships', 'rooms', 'room_members', 'room_invites', 'room_knocks'],
    Boolean(viewerId),
  );

  return useQuery({
    queryKey: ['hallway', viewerId],
    queryFn: () => fetchHallwayData(viewerId as string),
    enabled: Boolean(viewerId),
  });
}
