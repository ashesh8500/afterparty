import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { supabase } from '@/src/lib/supabase/client';
import { useRealtimeInvalidate } from '@/src/hooks/use-realtime-invalidate';
import type { FriendRequest, Friendship, Profile } from '@/src/types/database';

export type SearchPerson = {
  profile: Profile;
  state: 'friend' | 'incoming_request' | 'outgoing_request' | 'none';
  requestId?: string;
};

export type PeopleData = {
  friends: Profile[];
  incomingRequests: FriendRequest[];
  outgoingRequests: FriendRequest[];
  relatedProfiles: Profile[];
};

function friendIdFromEdge(edge: Friendship, viewerId: string) {
  return edge.user_one_id === viewerId ? edge.user_two_id : edge.user_one_id;
}

export async function requestFriend(receiverId: string) {
  const { data, error } = await supabase.rpc('request_friend', {
    p_receiver_id: receiverId,
  });

  if (error) throw error;
  return data;
}

export async function respondToFriendRequest(requestId: string, accept: boolean) {
  const { data, error } = await supabase.rpc('respond_to_friend_request', {
    p_request_id: requestId,
    p_accept: accept,
  });

  if (error) throw error;
  return data;
}

export async function fetchPeopleData(viewerId: string): Promise<PeopleData> {
  const [
    { data: friendshipsData, error: friendshipError },
    { data: incomingRequestsData, error: incomingError },
    { data: outgoingRequestsData, error: outgoingError },
  ] = await Promise.all([
    supabase.from('friendships').select('*').or(`user_one_id.eq.${viewerId},user_two_id.eq.${viewerId}`),
    supabase
      .from('friend_requests')
      .select('*')
      .eq('receiver_id', viewerId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false }),
    supabase
      .from('friend_requests')
      .select('*')
      .eq('sender_id', viewerId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false }),
  ]);

  if (friendshipError) throw friendshipError;
  if (incomingError) throw incomingError;
  if (outgoingError) throw outgoingError;

  const friendships = (friendshipsData ?? []) as Friendship[];
  const incomingRequests = (incomingRequestsData ?? []) as FriendRequest[];
  const outgoingRequests = (outgoingRequestsData ?? []) as FriendRequest[];

  const friendIds = friendships.map((edge) => friendIdFromEdge(edge, viewerId));
  const referencedIds = new Set<string>([
    ...friendIds,
    ...incomingRequests.map((request) => request.sender_id),
    ...outgoingRequests.map((request) => request.receiver_id),
  ]);

  const { data: linkedProfilesData, error: profileError } = referencedIds.size
    ? await supabase.from('profiles').select('*').in('id', Array.from(referencedIds))
    : { data: [] as Profile[], error: null };

  if (profileError) throw profileError;

  const linkedProfiles = (linkedProfilesData ?? []) as Profile[];
  const profileMap = new Map(linkedProfiles.map((profile) => [profile.id, profile]));

  return {
    friends: friendIds
      .map((id) => profileMap.get(id))
      .filter((profile): profile is Profile => Boolean(profile)),
    incomingRequests,
    outgoingRequests,
    relatedProfiles: linkedProfiles,
  };
}

export async function searchPeople(viewerId: string, search: string): Promise<Profile[]> {
  const normalizedSearch = search.trim();

  if (normalizedSearch.length < 2) {
    return [];
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .neq('id', viewerId)
    .or(`username.ilike.%${normalizedSearch.toLowerCase()}%,display_name.ilike.%${normalizedSearch}%`)
    .limit(12);

  if (error) throw error;

  return (data ?? []) as Profile[];
}

export function usePeopleData(viewerId?: string) {
  useRealtimeInvalidate(
    `people-${viewerId ?? 'guest'}`,
    ['people', viewerId],
    ['profiles', 'friend_requests', 'friendships'],
    Boolean(viewerId),
  );

  return useQuery({
    queryKey: ['people', viewerId, 'graph'],
    queryFn: () => fetchPeopleData(viewerId as string),
    enabled: Boolean(viewerId),
  });
}

export function usePeopleSearch(viewerId?: string, search = '') {
  const normalizedSearch = search.trim().toLowerCase();

  return useQuery({
    queryKey: ['people', viewerId, 'search', normalizedSearch],
    queryFn: () => searchPeople(viewerId as string, normalizedSearch),
    enabled: Boolean(viewerId) && normalizedSearch.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
}
