import { useDeferredValue, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/src/components/ui/app-text';
import { Avatar } from '@/src/components/ui/avatar';
import { Chip } from '@/src/components/ui/chip';
import { EmptyState } from '@/src/components/ui/empty-state';
import { GlassCard } from '@/src/components/ui/glass-card';
import { LoadingScreen } from '@/src/components/ui/loading-screen';
import { PresencePill } from '@/src/components/ui/presence-pill';
import { Screen } from '@/src/components/ui/screen';
import { TextField } from '@/src/components/ui/text-field';
import {
  usePeopleData,
  usePeopleSearch,
  requestFriend,
  respondToFriendRequest,
  type SearchPerson,
} from '@/src/features/friends/api';
import { useDebouncedValue } from '@/src/hooks/use-debounced-value';
import { queryClient } from '@/src/lib/query-client';
import { useSessionStore } from '@/src/store/session-store';
import { colors, spacing } from '@/src/styles/tokens';

export function PeopleScreen() {
  const session = useSessionStore((state) => state.session);
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const debouncedSearch = useDebouncedValue(deferredSearch, 300);
  const viewerId = session?.user.id;
  const peopleQuery = usePeopleData(viewerId);
  const peopleSearchQuery = usePeopleSearch(viewerId, debouncedSearch);
  const hasActiveSearch = search.trim().length >= 2;
  const settledSearch = debouncedSearch.trim();

  const requestMutation = useMutation({
    mutationFn: (receiverId: string) => requestFriend(receiverId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['people', viewerId] }),
  });

  const acceptMutation = useMutation({
    mutationFn: (requestId: string) => respondToFriendRequest(requestId, true),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['people', viewerId] }),
  });

  if (peopleQuery.isLoading) {
    return <LoadingScreen label="Checking who’s around…" />;
  }

  if (!peopleQuery.data) {
    return <LoadingScreen label="Refreshing your people graph…" />;
  }

  const profileMap = new Map(peopleQuery.data.relatedProfiles.map((profile) => [profile.id, profile]));
  const friendIds = new Set(peopleQuery.data.friends.map((friend) => friend.id));
  const incomingMap = new Map(peopleQuery.data.incomingRequests.map((request) => [request.sender_id, request]));
  const outgoingMap = new Map(peopleQuery.data.outgoingRequests.map((request) => [request.receiver_id, request]));
  const searchResults: SearchPerson[] = (peopleSearchQuery.data ?? []).map((profile) => {
    if (friendIds.has(profile.id)) {
      return { profile, state: 'friend' };
    }
    if (incomingMap.has(profile.id)) {
      return { profile, state: 'incoming_request', requestId: incomingMap.get(profile.id)?.id };
    }
    if (outgoingMap.has(profile.id)) {
      return { profile, state: 'outgoing_request', requestId: outgoingMap.get(profile.id)?.id };
    }
    return { profile, state: 'none' };
  });

  return (
    <Screen scroll>
      <View style={styles.header}>
        <AppText variant="caption" style={{ color: colors.mint }}>
          People
        </AppText>
        <AppText variant="display">Find your people fast.</AppText>
        <AppText variant="body" style={{ color: colors.textMuted }}>
          Search by username, accept requests, and keep your alpha friend graph lightweight.
        </AppText>
      </View>

      <GlassCard>
        <TextField
          autoCapitalize="none"
          label="Search usernames"
          placeholder="Search @friendname"
          value={search}
          onChangeText={setSearch}
          autoCorrect={false}
          hint={
            hasActiveSearch
              ? peopleSearchQuery.isFetching && peopleSearchQuery.isPlaceholderData
                ? 'Updating results…'
                : peopleSearchQuery.isFetching
                  ? 'Searching…'
                  : 'Search runs after a short pause.'
              : 'Type at least 2 characters.'
          }
        />
      </GlassCard>

      {peopleQuery.data.incomingRequests.length ? (
        <View style={styles.section}>
          <AppText variant="section">Pending requests</AppText>
          {peopleQuery.data.incomingRequests.map((request) => {
            const profile =
              profileMap.get(request.sender_id)
              ?? peopleQuery.data.friends.find((friend) => friend.id === request.sender_id);
            return (
              <GlassCard key={request.id}>
                <View style={styles.row}>
                  <View style={styles.person}>
                    <Avatar profile={profile} size={50} />
                    <View style={{ gap: 4 }}>
                      <AppText variant="bodyStrong">{profile?.display_name ?? profile?.username ?? 'Friend'}</AppText>
                      <AppText variant="meta">@{profile?.username}</AppText>
                    </View>
                  </View>
                  <Pressable onPress={() => acceptMutation.mutate(request.id)}>
                    <Chip label={acceptMutation.isPending ? 'Adding…' : 'Accept'} accent />
                  </Pressable>
                </View>
              </GlassCard>
            );
          })}
        </View>
      ) : null}

      {hasActiveSearch ? (
        <View style={styles.section}>
          <AppText variant="section">Search results</AppText>
          {!settledSearch.length || (peopleSearchQuery.isFetching && !peopleSearchQuery.data?.length) ? (
            <GlassCard>
              <AppText variant="body" style={{ color: colors.textMuted }}>
                Searching for @{search.trim()}…
              </AppText>
            </GlassCard>
          ) : searchResults.length ? (
            searchResults.map((result) => (
              <GlassCard key={result.profile.id}>
                <View style={styles.row}>
                  <View style={styles.person}>
                    <Avatar profile={result.profile} size={52} />
                    <View style={{ gap: 4 }}>
                      <AppText variant="bodyStrong">
                        {result.profile.display_name ?? result.profile.username}
                      </AppText>
                      <AppText variant="meta">@{result.profile.username}</AppText>
                    </View>
                  </View>

                  {result.state === 'friend' ? (
                    <PresencePill state={result.profile.presence_status} />
                  ) : result.state === 'incoming_request' ? (
                    <Pressable onPress={() => result.requestId && acceptMutation.mutate(result.requestId)}>
                      <Chip label="Accept" accent />
                    </Pressable>
                  ) : result.state === 'outgoing_request' ? (
                    <Chip label="Pending" />
                  ) : (
                    <Pressable onPress={() => requestMutation.mutate(result.profile.id)}>
                      <Chip label="Add" accent />
                    </Pressable>
                  )}
                </View>
              </GlassCard>
            ))
          ) : (
            <EmptyState
              eyebrow="No matches"
              title="No usernames matched that search."
              body="Try a full username or part of a display name."
            />
          )}
        </View>
      ) : (
        <View style={styles.section}>
          <AppText variant="section">Friends</AppText>
          {peopleQuery.data.friends.length ? (
            peopleQuery.data.friends.map((friend) => (
              <GlassCard key={friend.id}>
                <View style={styles.row}>
                  <View style={styles.person}>
                    <Avatar profile={friend} size={52} />
                    <View style={{ gap: 4 }}>
                      <AppText variant="bodyStrong">{friend.display_name ?? friend.username}</AppText>
                      <AppText variant="body" style={{ color: colors.textMuted }}>
                        {friend.current_room_id ? 'In a room right now' : 'In your orbit'}
                      </AppText>
                    </View>
                  </View>
                  <PresencePill state={friend.presence_status} />
                </View>
              </GlassCard>
            ))
          ) : (
            <EmptyState
              eyebrow="No friends yet"
              title="Search a username to start the graph."
              body="Afterparty stays lightweight in alpha: just search, add, accept, and the hallway gets more useful."
            />
          )}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.md,
    marginTop: spacing.md,
  },
  section: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
});
