import { useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppButton } from '@/src/components/ui/app-button';
import { AppText } from '@/src/components/ui/app-text';
import { Avatar } from '@/src/components/ui/avatar';
import { Chip } from '@/src/components/ui/chip';
import { GlassCard } from '@/src/components/ui/glass-card';
import { Screen } from '@/src/components/ui/screen';
import { SegmentedControl } from '@/src/components/ui/segmented-control';
import { TextField } from '@/src/components/ui/text-field';
import { useHallwayData } from '@/src/features/home/api';
import { createRoom } from '@/src/features/rooms/api';
import { sendNotificationEvent } from '@/src/lib/notifications/api';
import { queryClient } from '@/src/lib/query-client';
import { useSessionStore } from '@/src/store/session-store';
import { useUiStore } from '@/src/store/ui-store';
import { colors, spacing } from '@/src/styles/tokens';
import { getRoomNameSuggestion } from '@/src/utils/random';
import type { RoomPrivacy } from '@/src/types/database';

const privacyOptions: { value: RoomPrivacy; label: string; helper: string }[] = [
  { value: 'open', label: 'Open', helper: 'Friends can drop straight in.' },
  { value: 'knock', label: 'Knock', helper: 'Friends ask first, you approve.' },
  { value: 'invite_only', label: 'Invite only', helper: 'Only invited people can enter.' },
  { value: 'locked', label: 'Locked', helper: 'Nobody joins unless you let them in.' },
];

export function CreateRoomScreen() {
  const router = useRouter();
  const session = useSessionStore((state) => state.session);
  const profile = useSessionStore((state) => state.profile);
  const setActiveRoomId = useUiStore((state) => state.setActiveRoomId);
  const hallwayQuery = useHallwayData(session?.user.id);
  const [name, setName] = useState(getRoomNameSuggestion());
  const [privacy, setPrivacy] = useState<RoomPrivacy>('open');
  const [selectedFriendIds, setSelectedFriendIds] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const helper = useMemo(
    () => privacyOptions.find((option) => option.value === privacy)?.helper ?? '',
    [privacy],
  );

  const mutation = useMutation({
    mutationFn: async () => {
      const roomId = await createRoom({
        name: name.trim() || getRoomNameSuggestion(),
        privacy,
        invitedUserIds: selectedFriendIds,
      });

      if (selectedFriendIds.length) {
        void sendNotificationEvent({
          type: 'room_invite',
          recipientIds: selectedFriendIds,
          actorId: session?.user.id,
          roomId,
        }).catch((error) => {
          if (__DEV__) {
            console.warn('Room created, but invite notifications failed', error);
          }
        });
      } else if ((privacy === 'open' || privacy === 'knock') && hallwayQuery.data?.friends.length) {
        const recipients = hallwayQuery.data.friends
          .filter((friend) => friend.notification_preferences.friendActivity)
          .map((friend) => friend.id);

        if (recipients.length) {
          void sendNotificationEvent({
            type: 'friend_activity',
            recipientIds: recipients,
            actorId: session?.user.id,
            roomId,
          }).catch((error) => {
            if (__DEV__) {
              console.warn('Room created, but friend activity notifications failed', error);
            }
          });
        }
      }

      return roomId;
    },
    onSuccess: (roomId) => {
      setErrorMessage(null);
      setActiveRoomId(roomId);
      void queryClient.invalidateQueries({ queryKey: ['hallway', session?.user.id] });
      router.replace({
        pathname: '/(app)/room/[roomId]',
        params: { roomId },
      });
    },
    onError: (error: Error) => {
      setErrorMessage(error.message);
    },
  });

  return (
    <Screen scroll topInset={false} contentContainerStyle={styles.contentContainer}>
      <View style={styles.contentStack} collapsable={false}>
        <View style={styles.header}>
          <AppText variant="caption" style={{ color: colors.coral }}>
            New room
          </AppText>
          <AppText variant="display">Spin up a room in one tap.</AppText>
          <AppText variant="body" style={{ color: colors.textMuted }}>
            Pick the vibe, set the door policy, invite a few people if you want, then jump in immediately.
          </AppText>
        </View>

        <GlassCard>
          <TextField label="Room name" value={name} onChangeText={setName} placeholder="Late Check-In" />
          <Pressable onPress={() => setName(getRoomNameSuggestion())}>
            <AppText variant="meta" style={{ color: colors.mint }}>
              Shuffle a fresh room name
            </AppText>
          </Pressable>
        </GlassCard>

        <GlassCard>
          <AppText variant="section">Door policy</AppText>
          <SegmentedControl
            items={privacyOptions.map((option) => ({ value: option.value, label: option.label }))}
            value={privacy}
            onChange={setPrivacy}
          />
          <AppText variant="body" style={{ color: colors.textMuted }}>
            {helper}
          </AppText>
        </GlassCard>

        <GlassCard>
          <AppText variant="section">Invite people now</AppText>
          <AppText variant="body" style={{ color: colors.textMuted }}>
            Optional. Invites trigger push notifications on real devices once Expo push is set up.
          </AppText>
          <View style={styles.friendList}>
            {(hallwayQuery.data?.friends ?? []).map((friend) => {
              const selected = selectedFriendIds.includes(friend.id);
              return (
                <Pressable
                  key={friend.id}
                  style={[styles.friendCard, selected && styles.friendCardSelected]}
                  onPress={() =>
                    setSelectedFriendIds((current) =>
                      current.includes(friend.id)
                        ? current.filter((id) => id !== friend.id)
                        : [...current, friend.id],
                    )
                  }
                >
                  <Avatar profile={friend} size={42} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="bodyStrong">{friend.display_name ?? friend.username}</AppText>
                    <AppText variant="meta">@{friend.username}</AppText>
                  </View>
                  <Chip label={selected ? 'Added' : 'Invite'} accent={selected} />
                </Pressable>
              );
            })}
          </View>
        </GlassCard>

        <GlassCard>
          <AppText variant="body" style={{ color: colors.textMuted }}>
            Host: {profile?.display_name ?? profile?.username}
          </AppText>
          {errorMessage ? (
            <AppText variant="meta" style={styles.errorText}>
              {errorMessage}
            </AppText>
          ) : null}
          <AppButton
            label={mutation.isPending ? 'Opening room…' : 'Create room and join'}
            disabled={mutation.isPending}
            onPress={() => mutation.mutate()}
          />
        </GlassCard>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  contentContainer: {
    paddingBottom: spacing.xxl * 2,
  },
  contentStack: {
    gap: spacing.lg,
  },
  header: {
    gap: spacing.md,
    marginTop: spacing.md,
  },
  errorText: {
    color: colors.danger,
  },
  friendList: {
    gap: spacing.sm,
  },
  friendCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 10,
  },
  friendCardSelected: {
    opacity: 1,
  },
});
