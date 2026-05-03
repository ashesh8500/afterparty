import { useMemo } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppButton } from '@/src/components/ui/app-button';
import { AppText } from '@/src/components/ui/app-text';
import { Avatar } from '@/src/components/ui/avatar';
import { Chip } from '@/src/components/ui/chip';
import { EmptyState } from '@/src/components/ui/empty-state';
import { GlassCard } from '@/src/components/ui/glass-card';
import { LoadingScreen } from '@/src/components/ui/loading-screen';
import { PresencePill } from '@/src/components/ui/presence-pill';
import { Screen } from '@/src/components/ui/screen';
import { useHallwayData } from '@/src/features/home/api';
import { respondToFriendRequest } from '@/src/features/friends/api';
import { knockRoom, respondToKnock } from '@/src/features/rooms/api';
import { sendNotificationEvent } from '@/src/lib/notifications/api';
import { queryClient } from '@/src/lib/query-client';
import { useSessionStore } from '@/src/store/session-store';
import { privacyLabels, roomOccupancyLabel } from '@/src/utils/format';
import { colors, radii, spacing } from '@/src/styles/tokens';

export function HallwayScreen() {
  const router = useRouter();
  const session = useSessionStore((state) => state.session);
  const profile = useSessionStore((state) => state.profile);
  const viewerId = session?.user.id;
  const hallwayQuery = useHallwayData(viewerId);

  const knockMutation = useMutation({
    mutationFn: async (input: { roomId: string; hostId?: string | null }) => {
      await knockRoom(input.roomId);
      if (input.hostId && viewerId && profile?.notification_preferences.knocks) {
        await sendNotificationEvent({
          type: 'room_knock',
          recipientIds: [input.hostId],
          roomId: input.roomId,
          actorId: viewerId,
        });
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['hallway', viewerId] }),
  });

  const acceptKnockMutation = useMutation({
    mutationFn: async (input: { knockId: string; requesterId: string; roomId: string }) => {
      await respondToKnock(input.knockId, true);
      await sendNotificationEvent({
        type: 'room_knock_accepted',
        recipientIds: [input.requesterId],
        actorId: viewerId ?? undefined,
        roomId: input.roomId,
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['hallway', viewerId] }),
  });

  const acceptFriendMutation = useMutation({
    mutationFn: (requestId: string) => respondToFriendRequest(requestId, true),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['hallway', viewerId] }),
  });

  const roomCards = hallwayQuery.data?.rooms ?? [];
  const onlineFriends = hallwayQuery.data?.onlineFriends ?? [];

  const emptyState = useMemo(
    () => !roomCards.length && !onlineFriends.length && !(hallwayQuery.data?.friendRequests.length ?? 0),
    [hallwayQuery.data?.friendRequests.length, onlineFriends.length, roomCards.length],
  );

  if (hallwayQuery.isLoading) {
    return <LoadingScreen label="Lighting up the hallway…" />;
  }

  if (!hallwayQuery.data || !viewerId || !profile) {
    return <LoadingScreen label="Reconnecting your party pass…" />;
  }

  return (
    <Screen scroll>
      <View style={styles.hero}>
        <View style={styles.heroHeader}>
          <View style={{ gap: 8, flex: 1 }}>
            <AppText variant="caption" style={{ color: colors.mint }}>
              Tonight around you
            </AppText>
            <AppText variant="display">Who’s hanging out right now?</AppText>
            <AppText variant="body" style={styles.heroCopy}>
              Open the hallway, see who’s around, and start a room before the vibe cools off.
            </AppText>
          </View>
          <Avatar profile={profile} size={58} />
        </View>

        <View style={styles.heroFooter}>
          <PresencePill state={profile.presence_status} />
          <AppButton label="Start a room" onPress={() => router.push('/(app)/room/create')} />
        </View>
      </View>

      {hallwayQuery.data.invites.length ? (
        <View style={styles.section}>
          <AppText variant="section">Invites waiting on you</AppText>
          {hallwayQuery.data.invites.map(({ invite, room, sender }) => (
            <GlassCard key={invite.id}>
              <View style={styles.inlineRow}>
                <View style={{ flex: 1, gap: 6 }}>
                  <AppText variant="bodyStrong">{room?.name ?? 'Private room'}</AppText>
                  <AppText variant="body" style={styles.secondaryText}>
                    {sender?.display_name ?? sender?.username ?? 'A friend'} wants you in.
                  </AppText>
                </View>
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/(app)/room/[roomId]',
                      params: { roomId: invite.room_id },
                    })
                  }
                >
                  <Chip label="Join" accent />
                </Pressable>
              </View>
            </GlassCard>
          ))}
        </View>
      ) : null}

      {hallwayQuery.data.friendRequests.length ? (
        <View style={styles.section}>
          <AppText variant="section">New friend requests</AppText>
          {hallwayQuery.data.friendRequests.map(({ request, sender }) => (
            <GlassCard key={request.id}>
              <View style={styles.inlineRow}>
                <View style={styles.personRow}>
                  <Avatar profile={sender} size={48} />
                  <View style={{ gap: 2 }}>
                    <AppText variant="bodyStrong">{sender?.display_name ?? sender?.username}</AppText>
                    <AppText variant="meta">@{sender?.username}</AppText>
                  </View>
                </View>
                <Pressable onPress={() => acceptFriendMutation.mutate(request.id)}>
                  <Chip label={acceptFriendMutation.isPending ? 'Adding…' : 'Accept'} accent />
                </Pressable>
              </View>
            </GlassCard>
          ))}
        </View>
      ) : null}

      {hallwayQuery.data.knocks.length ? (
        <View style={styles.section}>
          <AppText variant="section">Knocks on your rooms</AppText>
          {hallwayQuery.data.knocks.map(({ knock, requester, room }) => (
            <GlassCard key={knock.id}>
              <View style={[styles.inlineRow, { alignItems: 'flex-start' }]}>
                <View style={{ flex: 1, gap: 6 }}>
                  <AppText variant="bodyStrong">{requester?.display_name ?? requester?.username} is knocking</AppText>
                  <AppText variant="body" style={styles.secondaryText}>
                    Room: {room?.name ?? 'Current room'}
                  </AppText>
                </View>
                <Pressable
                  onPress={() =>
                    acceptKnockMutation.mutate({
                      knockId: knock.id,
                      requesterId: knock.requester_id,
                      roomId: knock.room_id,
                    })
                  }
                >
                  <Chip label={acceptKnockMutation.isPending ? 'Opening…' : 'Let in'} accent />
                </Pressable>
              </View>
            </GlassCard>
          ))}
        </View>
      ) : null}

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <AppText variant="section">Active rooms</AppText>
          <Chip label={`${roomCards.length} live`} />
        </View>

        {roomCards.length ? (
          roomCards.map(({ room, host, participants, occupancy, inviteStatus, knockStatus }) => {
            const actionLabel =
              room.host_id === viewerId
                ? 'Resume'
                : room.privacy === 'open' || inviteStatus === 'pending' || knockStatus === 'accepted'
                  ? 'Join'
                  : room.privacy === 'knock' && knockStatus === 'pending'
                    ? 'Waiting'
                    : room.privacy === 'knock'
                      ? 'Knock'
                      : 'Join';

            const disabled = actionLabel === 'Waiting';

            return (
              <GlassCard key={room.id}>
                <View style={styles.roomHeader}>
                  <View style={styles.personRow}>
                    <Avatar profile={host} size={50} />
                    <View style={{ flex: 1, gap: 4 }}>
                      <AppText variant="bodyStrong">{room.name}</AppText>
                      <AppText variant="body" style={styles.secondaryText}>
                        {roomOccupancyLabel(
                          room,
                          participants.map((participant) => participant.display_name ?? participant.username ?? 'Friend'),
                          occupancy,
                        )}
                      </AppText>
                    </View>
                  </View>
                  <Chip label={privacyLabels[room.privacy]} accent={room.privacy !== 'locked'} />
                </View>

                <View style={styles.participantStack}>
                  {participants.slice(0, 4).map((participant) => (
                    <Avatar
                      key={participant.id}
                      profile={participant}
                      size={36}
                      style={{ marginLeft: participant.id === participants[0]?.id ? 0 : -12 }}
                    />
                  ))}
                </View>

                <AppButton
                  label={actionLabel}
                  variant={actionLabel === 'Knock' ? 'secondary' : 'brand'}
                  disabled={disabled}
                  onPress={() => {
                    if (actionLabel === 'Knock') {
                      knockMutation.mutate({
                        roomId: room.id,
                        hostId: host?.id,
                      });
                      return;
                    }

                    router.push({
                      pathname: '/(app)/room/[roomId]',
                      params: { roomId: room.id },
                    });
                  }}
                />
              </GlassCard>
            );
          })
        ) : (
          <EmptyState
            eyebrow="Quiet hallway"
            title="Nobody’s in a room yet."
            body="Start an open room and be the first face people see when they open the app."
          />
        )}
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <AppText variant="section">Online friends</AppText>
          <Chip label={`${onlineFriends.length} around`} />
        </View>

        {onlineFriends.length ? (
          onlineFriends.map((friend) => (
            <GlassCard key={friend.id}>
              <View style={styles.inlineRow}>
                <View style={styles.personRow}>
                  <Avatar profile={friend} size={52} />
                  <View style={{ gap: 4 }}>
                    <AppText variant="bodyStrong">{friend.display_name ?? friend.username}</AppText>
                    <AppText variant="body" style={styles.secondaryText}>
                      {friend.current_room_id ? 'Already in a room' : 'Floating in the hallway'}
                    </AppText>
                  </View>
                </View>
                <PresencePill state={friend.presence_status} />
              </View>
            </GlassCard>
          ))
        ) : (
          <EmptyState
            eyebrow="No live friends"
            title="When your friends show up, this becomes the room radar."
            body="Add a few people in the People tab, then watch the hallway wake up with presence and live rooms."
          />
        )}
      </View>

      {emptyState ? (
        <EmptyState
          eyebrow="Fresh alpha"
          title="Your hallway is ready for the first wave."
          body="Add friends, start a room, or invite someone in. The app handles the real backend and video path from there."
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    marginTop: spacing.md,
    gap: spacing.lg,
  },
  heroHeader: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
  },
  heroCopy: {
    color: colors.textMuted,
    maxWidth: 320,
  },
  heroFooter: {
    gap: spacing.md,
  },
  section: {
    gap: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  roomHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  participantStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  secondaryText: {
    color: colors.textMuted,
  },
});
