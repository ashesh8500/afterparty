import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import * as Device from 'expo-device';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AudioSession,
  isTrackReference,
  LiveKitRoom,
  type TrackReferenceOrPlaceholder,
  useLocalParticipant,
  useRoomContext,
  useTracks,
  VideoTrack,
} from '@livekit/react-native';
import { RoomEvent, Track } from 'livekit-client';

import { AppButton } from '@/src/components/ui/app-button';
import { AppText } from '@/src/components/ui/app-text';
import { Avatar } from '@/src/components/ui/avatar';
import { Chip } from '@/src/components/ui/chip';
import { EmptyState } from '@/src/components/ui/empty-state';
import { GlassCard } from '@/src/components/ui/glass-card';
import { LoadingScreen } from '@/src/components/ui/loading-screen';
import { Screen } from '@/src/components/ui/screen';
import { SegmentedControl } from '@/src/components/ui/segmented-control';
import {
  enterRoom,
  knockRoom,
  leaveRoom,
  requestRoomToken,
  respondToKnock,
  sendMessage,
  updateRoomPrivacy,
  useRoomDetails,
} from '@/src/features/rooms/api';
import { sendNotificationEvent } from '@/src/lib/notifications/api';
import { queryClient } from '@/src/lib/query-client';
import { decodeReactionPacket, encodeReactionPacket } from '@/src/lib/livekit/reactions';
import { useSessionStore } from '@/src/store/session-store';
import { useUiStore } from '@/src/store/ui-store';
import { colors, radii, spacing } from '@/src/styles/tokens';
import type { Profile, RoomPrivacy } from '@/src/types/database';

const quickReactions = ['🔥', '😂', '🪩', '🤍', '🙌'];
const privacyIcons: Record<RoomPrivacy, keyof typeof Ionicons.glyphMap> = {
  open: 'lock-open-outline',
  knock: 'hand-left-outline',
  invite_only: 'mail-open-outline',
  locked: 'lock-closed-outline',
};
const roomPrivacyHelpers: Record<RoomPrivacy, string> = {
  open: 'Friends can drop in the second they see you.',
  knock: 'Friends ask first and you can wave them through.',
  invite_only: 'Only invited people can slip through the door.',
  locked: 'Keep the room sealed until you choose otherwise.',
};

type Burst = {
  id: string;
  emoji: string;
  left: number;
};

function FloatingReaction({
  burst,
  onDone,
}: {
  burst: Burst;
  onDone: (id: string) => void;
}) {
  const translateY = useRef(new Animated.Value(24)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.85)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: -120,
        duration: 1450,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 140,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 1310,
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.timing(scale, {
          toValue: 1.12,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 1,
          duration: 1230,
          useNativeDriver: true,
        }),
      ]),
    ]).start(() => onDone(burst.id));
  }, [burst.id, onDone, opacity, scale, translateY]);

  return (
    <Animated.Text
      style={[
        styles.burst,
        {
          left: `${burst.left}%`,
          opacity,
          transform: [{ translateY }, { scale }],
        },
      ]}
    >
      {burst.emoji}
    </Animated.Text>
  );
}

function ReactionLayer({
  bursts,
  onDone,
}: {
  bursts: Burst[];
  onDone: (id: string) => void;
}) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {bursts.map((burst) => (
        <FloatingReaction key={burst.id} burst={burst} onDone={onDone} />
      ))}
    </View>
  );
}

function RoomDockAction({
  icon,
  onPress,
  badge,
  active = true,
  destructive = false,
  accessibilityLabel,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  badge?: number;
  active?: boolean;
  destructive?: boolean;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.dockIconButton,
        !active && styles.dockIconButtonMuted,
        destructive && styles.dockIconButtonDestructive,
      ]}
      onPress={onPress}
    >
      <Ionicons
        name={icon}
        color={destructive ? colors.bg : active ? colors.text : colors.textMuted}
        size={20}
      />
      {badge ? (
        <View style={styles.dockBadge}>
          <AppText variant="caption" style={styles.dockBadgeText}>
            {badge > 9 ? '9+' : String(badge)}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

function ParticipantTile({
  item,
  profilesById,
  hostId,
  style,
  hero = false,
}: {
  item: TrackReferenceOrPlaceholder;
  profilesById: Map<string, Profile>;
  hostId: string;
  style?: object;
  hero?: boolean;
}) {
  const identity = item.participant.identity;
  const profile = profilesById.get(identity);
  const isHost = identity === hostId;
  const isLocal = item.participant.isLocal;

  return (
    <View style={[styles.tileShell, hero && styles.tileShellHero, style]}>
      {isTrackReference(item) ? (
        <VideoTrack trackRef={item} style={styles.videoTrack} />
      ) : (
        <LinearGradient
          colors={['rgba(255,123,139,0.34)', 'rgba(102,227,208,0.08)']}
          style={styles.placeholderTile}
        >
          <Avatar profile={profile} size={hero ? 88 : 72} />
          <View style={styles.placeholderCopy}>
            <AppText variant={hero ? 'section' : 'bodyStrong'}>
              {profile?.display_name ?? profile?.username ?? 'Friend'}
            </AppText>
            <AppText variant="meta">Camera off, still hanging out.</AppText>
          </View>
        </LinearGradient>
      )}

      <LinearGradient colors={['transparent', 'rgba(9, 6, 17, 0.82)']} style={styles.tileFade} />
      <View style={styles.tileMeta}>
        <View style={styles.tileIdentity}>
          <Avatar profile={profile} size={hero ? 42 : 34} />
          <View style={styles.tileIdentityCopy}>
            <AppText variant="bodyStrong" numberOfLines={1}>
              {profile?.display_name ?? profile?.username ?? 'Friend'}
            </AppText>
            <View style={styles.tileBadgeRow}>
              {isLocal ? (
                <View style={styles.tileBadge}>
                  <AppText variant="caption" style={styles.tileBadgeText}>
                    You
                  </AppText>
                </View>
              ) : null}
              {isHost ? (
                <View style={[styles.tileBadge, styles.tileBadgeAccent]}>
                  <AppText variant="caption" style={styles.tileBadgeText}>
                    Host
                  </AppText>
                </View>
              ) : null}
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

function RoomInner({
  profilesById,
  hostId,
  roomName,
  privacy,
  participantCount,
  messageCount,
  canManage,
  pendingKnocks,
  onLeave,
  onOpenPeople,
  onOpenChat,
  onOpenDoor,
  onAcceptKnock,
  onSendReaction,
  bursts,
  onBurstDone,
}: {
  profilesById: Map<string, Profile>;
  hostId: string;
  roomName: string;
  privacy: RoomPrivacy;
  participantCount: number;
  messageCount: number;
  canManage: boolean;
  pendingKnocks: { id: string; requesterId: string; requesterName: string }[];
  onLeave: () => void;
  onOpenPeople: () => void;
  onOpenChat: () => void;
  onOpenDoor: () => void;
  onAcceptKnock: (input: { knockId: string; requesterId: string }) => void;
  onSendReaction: (emoji: string) => void;
  bursts: Burst[];
  onBurstDone: (id: string) => void;
}) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { localParticipant, isCameraEnabled, isMicrophoneEnabled } = useLocalParticipant();
  const room = useRoomContext();
  const tracks = useTracks([{ source: Track.Source.Camera, withPlaceholder: true }]);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [chromeVisible, setChromeVisible] = useState(true);
  const [reactionsVisible, setReactionsVisible] = useState(false);
  const hideChromeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const total = tracks.length || Math.max(participantCount, 1);
  const columns = total <= 1 ? 1 : 2;
  const tileWidth = (width - spacing.md * 2 - spacing.md * (columns - 1)) / columns;
  const tileHeight = total === 2 ? tileWidth * 1.28 : tileWidth * 1.12;
  const leadKnock = pendingKnocks[0];
  const roomPrivacyIcon = privacyIcons[privacy];

  const clearChromeHide = () => {
    if (hideChromeTimeoutRef.current) {
      clearTimeout(hideChromeTimeoutRef.current);
      hideChromeTimeoutRef.current = null;
    }
  };

  const scheduleChromeHide = (delay = 2600) => {
    clearChromeHide();
    hideChromeTimeoutRef.current = setTimeout(() => {
      setChromeVisible(false);
      setReactionsVisible(false);
    }, delay);
  };

  const revealChrome = (delay = 2600) => {
    setChromeVisible(true);
    scheduleChromeHide(delay);
  };

  const toggleMic = async () => {
    revealChrome();
    await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
  };

  const toggleCamera = async () => {
    revealChrome();
    await localParticipant.setCameraEnabled(!isCameraEnabled);
  };

  const switchCamera = async () => {
    const publication = localParticipant.getTrackPublication(Track.Source.Camera);
    const track = publication?.track as { restartTrack?: (options?: Record<string, unknown>) => Promise<void> } | undefined;
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    if (track?.restartTrack) {
      revealChrome();
      await track.restartTrack({ facingMode: nextFacing });
      setFacingMode(nextFacing);
    }
  };

  useEffect(() => {
    revealChrome(3600);

    return () => {
      clearChromeHide();
    };
  }, []);

  useEffect(() => {
    const onData = (payload: Uint8Array) => {
      const packet = decodeReactionPacket(payload);
      if (packet) {
        void onSendReaction(packet.emoji);
      }
    };

    room.on(RoomEvent.DataReceived, onData);
    return () => {
      room.off(RoomEvent.DataReceived, onData);
    };
  }, [onSendReaction, room]);

  const publishReaction = async (emoji: string) => {
    await onSendReaction(emoji);

    try {
      await room.localParticipant.publishData(encodeReactionPacket(emoji), { reliable: false });
    } catch (error) {
      if (__DEV__) {
        console.warn('Failed to publish reaction', error);
      }
    }
  };

  const toggleChrome = () => {
    setChromeVisible((current) => {
      const next = !current;
      if (next) {
        scheduleChromeHide();
      } else {
        clearChromeHide();
        setReactionsVisible(false);
      }
      return next;
    });
  };

  const toggleReactions = () => {
    setReactionsVisible((current) => {
      const next = !current;
      setChromeVisible(true);
      scheduleChromeHide(next ? 4200 : 2600);
      return next;
    });
  };

  const handleReactionPress = async (emoji: string) => {
    await publishReaction(emoji);
    setReactionsVisible(false);
    revealChrome(1200);
  };

  return (
    <View
      style={[
        styles.roomRoot,
        {
          paddingTop: insets.top + spacing.xs,
          paddingBottom: Math.max(insets.bottom, spacing.xs),
        },
      ]}
    >
      <View style={styles.stage}>
        {total === 1 && tracks[0] ? (
          <ParticipantTile
            item={tracks[0]}
            profilesById={profilesById}
            hostId={hostId}
            hero
            style={styles.heroTile}
          />
        ) : (
          <FlatList
            data={tracks}
            key={columns}
            numColumns={columns}
            style={styles.stageList}
            scrollEnabled={false}
            contentContainerStyle={styles.grid}
            columnWrapperStyle={columns > 1 ? styles.gridRow : undefined}
            keyExtractor={(item) => `${item.participant.identity}-${item.source}`}
            renderItem={({ item }) => (
              <ParticipantTile
                item={item}
                profilesById={profilesById}
                hostId={hostId}
                style={{ height: tileHeight }}
              />
            )}
            ListEmptyComponent={
              <View style={styles.emptyStage}>
                <GlassCard style={styles.emptyStageCard}>
                  <ActivityIndicator color={colors.mint} />
                  <AppText variant="section">Setting the room.</AppText>
                  <AppText variant="body" style={{ color: colors.textMuted }}>
                    Your camera feed will land here in a moment.
                  </AppText>
                </GlassCard>
              </View>
            }
          />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={chromeVisible ? 'Hide room controls' : 'Show room controls'}
          style={StyleSheet.absoluteFill}
          onPress={toggleChrome}
        />
        <ReactionLayer bursts={bursts} onDone={onBurstDone} />

        {chromeVisible ? (
          <View pointerEvents="box-none" style={styles.stageChrome}>
            <View style={styles.stageTopChrome}>
              <View style={styles.stageTopRow}>
                <View style={styles.stageTopPrimary}>
                  <View style={styles.roomCapsule}>
                    <View style={styles.roomCapsuleIcon}>
                      <Ionicons name={roomPrivacyIcon} color={colors.text} size={16} />
                    </View>
                    <View style={styles.roomCapsuleCopy}>
                      <AppText variant="bodyStrong" numberOfLines={1}>
                        {roomName}
                      </AppText>
                      <View style={styles.roomCapsuleMeta}>
                        <Ionicons name="people-outline" color={colors.textMuted} size={13} />
                        <AppText variant="caption" style={styles.roomCapsuleMetaText}>
                          {participantCount}
                        </AppText>
                        <Ionicons name={roomPrivacyIcon} color={colors.textMuted} size={13} />
                      </View>
                    </View>
                  </View>

                  <RoomDockAction
                    icon="close"
                    onPress={onLeave}
                    accessibilityLabel="Leave room"
                    destructive
                  />
                </View>

                <View style={styles.stageTopActions}>
                  <RoomDockAction
                    icon="people-outline"
                    badge={participantCount}
                    onPress={() => {
                      revealChrome();
                      onOpenPeople();
                    }}
                    accessibilityLabel="Open people list"
                  />
                  <RoomDockAction
                    icon="chatbubble-ellipses-outline"
                    badge={messageCount || undefined}
                    onPress={() => {
                      revealChrome();
                      onOpenChat();
                    }}
                    accessibilityLabel="Open room chat"
                  />
                  {canManage ? (
                    <RoomDockAction
                      icon={roomPrivacyIcon}
                      onPress={() => {
                        revealChrome();
                        onOpenDoor();
                      }}
                      accessibilityLabel="Open door settings"
                    />
                  ) : null}
                </View>
              </View>

              {canManage && leadKnock ? (
                <Pressable
                  style={styles.knockPill}
                  onPress={() => {
                    revealChrome(1200);
                    onAcceptKnock({
                      knockId: leadKnock.id,
                      requesterId: leadKnock.requesterId,
                    });
                  }}
                >
                  <Ionicons name="hand-left-outline" color={colors.bg} size={16} />
                  <AppText variant="meta" style={styles.knockPillText} numberOfLines={1}>
                    {leadKnock.requesterName}
                    {pendingKnocks.length > 1 ? ` +${pendingKnocks.length - 1}` : ''}
                  </AppText>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.stageBottomChrome}>
              {reactionsVisible ? (
                <View style={styles.reactionPopup}>
                  {quickReactions.map((emoji) => (
                    <Pressable
                      key={emoji}
                      style={styles.reactionPopupButton}
                      onPress={() => void handleReactionPress(emoji)}
                    >
                      <AppText variant="bodyStrong">{emoji}</AppText>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              <View style={styles.controlDock}>
                <View style={styles.controlDockRow}>
                  <RoomDockAction
                    icon={isMicrophoneEnabled ? 'mic' : 'mic-off'}
                    onPress={() => void toggleMic()}
                    active={isMicrophoneEnabled}
                    accessibilityLabel={isMicrophoneEnabled ? 'Mute microphone' : 'Unmute microphone'}
                  />
                  <RoomDockAction
                    icon={isCameraEnabled ? 'videocam' : 'videocam-off'}
                    onPress={() => void toggleCamera()}
                    active={isCameraEnabled}
                    accessibilityLabel={isCameraEnabled ? 'Turn camera off' : 'Turn camera on'}
                  />
                  {isCameraEnabled ? (
                    <RoomDockAction
                      icon="camera-reverse-outline"
                      onPress={() => void switchCamera()}
                      accessibilityLabel="Switch camera"
                    />
                  ) : null}
                  <RoomDockAction
                    icon={reactionsVisible ? 'sparkles' : 'sparkles-outline'}
                    onPress={toggleReactions}
                    active={reactionsVisible}
                    accessibilityLabel="Open reactions"
                  />
                </View>
              </View>
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

export function RoomScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ roomId: string }>();
  const roomId = params.roomId;
  const session = useSessionStore((state) => state.session);
  const setActiveRoomId = useUiStore((state) => state.setActiveRoomId);
  const roomQuery = useRoomDetails(roomId);
  const [tokenData, setTokenData] = useState<Awaited<ReturnType<typeof requestRoomToken>> | null>(null);
  const [startupError, setStartupError] = useState<string | null>(null);
  const [chatVisible, setChatVisible] = useState(false);
  const [peopleVisible, setPeopleVisible] = useState(false);
  const [doorVisible, setDoorVisible] = useState(false);
  const [messageBody, setMessageBody] = useState('');
  const [bursts, setBursts] = useState<Burst[]>([]);

  const knockMutation = useMutation({
    mutationFn: () => knockRoom(roomId),
    onSuccess: async () => {
      if (roomQuery.data?.host?.id && session?.user.id) {
        await sendNotificationEvent({
          type: 'room_knock',
          recipientIds: [roomQuery.data.host.id],
          actorId: session.user.id,
          roomId,
        });
      }
      void queryClient.invalidateQueries({ queryKey: ['room', roomId] });
    },
  });

  const acceptKnockMutation = useMutation({
    mutationFn: async (input: { knockId: string; requesterId: string }) => {
      await respondToKnock(input.knockId, true);
      await sendNotificationEvent({
        type: 'room_knock_accepted',
        recipientIds: [input.requesterId],
        actorId: session?.user.id,
        roomId,
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['room', roomId] }),
  });

  const privacyMutation = useMutation({
    mutationFn: (privacy: RoomPrivacy) => updateRoomPrivacy(roomId, privacy),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['room', roomId] });
      await queryClient.invalidateQueries({ queryKey: ['hallway', session?.user.id] });
    },
  });

  const messageMutation = useMutation({
    mutationFn: () => sendMessage(roomId, session?.user.id ?? '', messageBody),
    onSuccess: () => {
      setMessageBody('');
      void queryClient.invalidateQueries({ queryKey: ['room', roomId] });
    },
  });

  useEffect(() => {
    if (!roomId || !roomQuery.data?.access?.can_join || !session?.user.id) return;

    let alive = true;
    let didEnterRoom = false;

    const start = async () => {
      setStartupError(null);
      await AudioSession.startAudioSession();
      const token = await requestRoomToken(roomId, session?.access_token);
      await enterRoom(roomId);
      didEnterRoom = true;
      if (alive) {
        setActiveRoomId(roomId);
        setTokenData(token);
      }
    };

    void start().catch(async (error) => {
      if (__DEV__) {
        console.warn('Room startup failed', error);
      }

       if (alive) {
        setStartupError(error instanceof Error ? error.message : 'Room startup failed.');
        setTokenData(null);
      }

      setActiveRoomId(null);
      await AudioSession.stopAudioSession().catch(() => {});
      if (didEnterRoom) {
        await leaveRoom(roomId).catch(() => {});
      }
    });

    return () => {
      alive = false;
      setStartupError(null);
      setTokenData(null);
      setActiveRoomId(null);
      void AudioSession.stopAudioSession();
      if (didEnterRoom) {
        void leaveRoom(roomId).catch(() => {});
      }
    };
  }, [roomId, roomQuery.data?.access?.can_join, session?.user.id, setActiveRoomId]);

  const profilesById = useMemo(
    () =>
      new Map(
        (roomQuery.data?.participants ?? [])
          .map((participant) => participant.profile)
          .filter((person): person is Profile => Boolean(person))
          .concat((roomQuery.data?.host ? [roomQuery.data.host] : []) as Profile[])
          .map((person) => [person.id, person]),
      ),
    [roomQuery.data?.host, roomQuery.data?.participants],
  );

  const emitReaction = async (emoji: string) => {
    const burst = {
      id: `${Date.now()}-${Math.random()}`,
      emoji,
      left: 15 + Math.random() * 70,
    };
    setBursts((current) => [...current, burst]);
  };

  const handleReactionSend = async (emoji: string) => {
    await emitReaction(emoji);
  };

  const handleBurstDone = (id: string) => {
    setBursts((current) => current.filter((burst) => burst.id !== id));
  };

  const handleLeave = async () => {
    await leaveRoom(roomId);
    setActiveRoomId(null);
    router.replace('/(app)/(tabs)');
  };

  if (roomQuery.isLoading) {
    return <LoadingScreen label="Opening the room…" />;
  }

  if (!roomQuery.data) {
    return (
      <Screen>
        <EmptyState
          eyebrow="Room error"
          title="This room could not be loaded."
          body="Try backing out and rejoining from the hallway."
        />
      </Screen>
    );
  }

  const { room, host, access, messages, participants, knocks } = roomQuery.data;

  if (!access?.can_view) {
    return (
      <Screen>
        <EmptyState
          eyebrow="No access"
          title="This room isn’t visible to you."
          body="The host may have locked it down or removed the invite."
        />
      </Screen>
    );
  }

  if (!access.can_join) {
    const waiting = access.knock_status === 'pending';
    return (
      <Screen>
        <GlassCard>
          <AppText variant="title">{room.name}</AppText>
          <AppText variant="body" style={{ color: colors.textMuted }}>
            {waiting
              ? 'Your knock is in. Leave this screen open or head back to the hallway while the host decides.'
              : room.privacy === 'knock'
                ? 'This room is knock-to-join. Ask to come in and the host can let you through.'
                : 'This room is currently closed to new people.'}
          </AppText>
          {room.privacy === 'knock' && !waiting ? (
            <AppButton
              label={knockMutation.isPending ? 'Knocking…' : 'Knock'}
              onPress={() => knockMutation.mutate()}
            />
          ) : null}
          <AppButton label="Back to hallway" variant="ghost" onPress={() => router.replace('/(app)/(tabs)')} />
        </GlassCard>
      </Screen>
    );
  }

  if (startupError) {
    return (
      <Screen>
        <GlassCard>
          <AppText variant="title">{room.name}</AppText>
          <AppText variant="body" style={{ color: colors.textMuted }}>
            {startupError}
          </AppText>
          <AppButton label="Back to hallway" variant="ghost" onPress={() => router.replace('/(app)/(tabs)')} />
        </GlassCard>
      </Screen>
    );
  }

  if (!tokenData) {
    return <LoadingScreen label="Connecting your video… " />;
  }

  return (
    <View style={styles.roomScreen}>
      <LiveKitRoom
        serverUrl={tokenData.url}
        token={tokenData.token}
        connect
        audio
        video={{
          facingMode: 'user',
          frameRate: 30,
          resolution: {
            width: 960,
            height: 540,
          },
        }}
        options={{
          adaptiveStream: { pixelDensity: 'screen' },
          dynacast: Device.isDevice,
          videoCaptureDefaults: {
            facingMode: 'user',
            frameRate: 30,
            resolution: {
              width: 960,
              height: 540,
            },
          },
          publishDefaults: {
            simulcast: Device.isDevice,
          },
        }}
      >
        <RoomInner
          hostId={room.host_id}
          roomName={room.name}
          privacy={room.privacy}
          participantCount={participants.length}
          messageCount={messages.length}
          canManage={Boolean(access.can_manage)}
          pendingKnocks={knocks.map((knock) => ({
            id: knock.id,
            requesterId: knock.requester_id,
            requesterName: knock.requester?.display_name ?? knock.requester?.username ?? 'Someone',
          }))}
          profilesById={profilesById}
          onLeave={handleLeave}
          onOpenPeople={() => setPeopleVisible(true)}
          onOpenChat={() => setChatVisible(true)}
          onOpenDoor={() => setDoorVisible(true)}
          onAcceptKnock={(input) => acceptKnockMutation.mutate(input)}
          onSendReaction={handleReactionSend}
          bursts={bursts}
          onBurstDone={handleBurstDone}
        />
      </LiveKitRoom>

      <Modal visible={chatVisible} animationType="slide" presentationStyle="pageSheet">
        <Screen scroll keyboardOffset={24}>
          <View style={styles.sheetHeader}>
            <View style={styles.sheetTitleBlock}>
              <AppText variant="title">Room chat</AppText>
              <AppText variant="meta">Keep the side talk light and easy to skim.</AppText>
            </View>
            <Pressable onPress={() => setChatVisible(false)} style={styles.iconButton}>
              <Ionicons name="close" color={colors.text} size={22} />
            </Pressable>
          </View>
          {messages.length ? (
            messages.map((message) => (
              <GlassCard key={message.id}>
                <AppText variant="bodyStrong">{message.sender?.display_name ?? message.sender?.username}</AppText>
                <AppText variant="body">{message.body}</AppText>
              </GlassCard>
            ))
          ) : (
            <EmptyState
              eyebrow="No messages yet"
              title="The room chat is quiet."
              body="Drop a line so the room has something to scroll back to."
            />
          )}
          <GlassCard>
            <TextInput
              value={messageBody}
              onChangeText={setMessageBody}
              placeholder="Message the room"
              placeholderTextColor={colors.textSoft}
              style={styles.chatInput}
            />
            <AppButton
              label={messageMutation.isPending ? 'Sending…' : 'Send'}
              disabled={!messageBody.trim() || messageMutation.isPending}
              onPress={() => messageMutation.mutate()}
            />
          </GlassCard>
        </Screen>
      </Modal>

      <Modal visible={peopleVisible} animationType="slide" presentationStyle="pageSheet">
        <Screen scroll>
          <View style={styles.sheetHeader}>
            <View style={styles.sheetTitleBlock}>
              <AppText variant="title">People here</AppText>
              <AppText variant="meta">{participants.length} in the room right now.</AppText>
            </View>
            <Pressable onPress={() => setPeopleVisible(false)} style={styles.iconButton}>
              <Ionicons name="close" color={colors.text} size={22} />
            </Pressable>
          </View>

          {participants.map((participant) => (
            <GlassCard key={participant.id}>
              <View style={styles.row}>
                <View style={styles.personRow}>
                  <Avatar profile={participant.profile} size={52} />
                  <View>
                    <AppText variant="bodyStrong">
                      {participant.profile?.display_name ?? participant.profile?.username ?? 'Friend'}
                    </AppText>
                    <AppText variant="meta">{participant.role}</AppText>
                  </View>
                </View>
                {participant.user_id === room.host_id ? <Chip label="Host" accent /> : null}
              </View>
            </GlassCard>
          ))}
        </Screen>
      </Modal>

      <Modal visible={doorVisible} animationType="slide" presentationStyle="pageSheet">
        <Screen scroll>
          <View style={styles.sheetHeader}>
            <View style={styles.sheetTitleBlock}>
              <AppText variant="title">Door settings</AppText>
              <AppText variant="meta">Shape how easy it is for people to drift into the room.</AppText>
            </View>
            <Pressable onPress={() => setDoorVisible(false)} style={styles.iconButton}>
              <Ionicons name="close" color={colors.text} size={22} />
            </Pressable>
          </View>

          <GlassCard>
            <AppText variant="section">Room access</AppText>
            <SegmentedControl
              items={[
                { value: 'open', label: 'Open' },
                { value: 'knock', label: 'Knock' },
                { value: 'invite_only', label: 'Invite' },
                { value: 'locked', label: 'Locked' },
              ]}
              value={room.privacy}
              onChange={(value) => privacyMutation.mutate(value)}
            />
            <AppText variant="body" style={{ color: colors.textMuted }}>
              {roomPrivacyHelpers[room.privacy]}
            </AppText>
          </GlassCard>

          {knocks.length ? (
            <GlassCard>
              <AppText variant="section">Waiting outside</AppText>
              {knocks.map((knock) => (
                <View key={knock.id} style={styles.sheetListRow}>
                  <View style={styles.personRow}>
                    <Avatar profile={knock.requester} size={48} />
                    <View style={styles.sheetCopy}>
                      <AppText variant="bodyStrong">
                        {knock.requester?.display_name ?? knock.requester?.username ?? 'Friend'}
                      </AppText>
                      <AppText variant="meta">Tap once to bring them in.</AppText>
                    </View>
                  </View>
                  <Pressable
                    style={styles.acceptPill}
                    onPress={() =>
                      acceptKnockMutation.mutate({
                        knockId: knock.id,
                        requesterId: knock.requester_id,
                      })
                    }
                  >
                    <AppText variant="meta" style={{ color: colors.bg }}>
                      Let in
                    </AppText>
                  </Pressable>
                </View>
              ))}
            </GlassCard>
          ) : null}
        </Screen>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  roomScreen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  roomRoot: {
    flex: 1,
    paddingHorizontal: spacing.sm,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  stage: {
    flex: 1,
    minHeight: 0,
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: 'rgba(11, 7, 19, 0.98)',
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  stageList: {
    flex: 1,
  },
  grid: {
    flexGrow: 1,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  gridRow: {
    gap: spacing.sm,
  },
  heroTile: {
    flex: 1,
    margin: spacing.sm,
  },
  tileShell: {
    flex: 1,
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: colors.cardSoft,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    minHeight: 220,
  },
  tileShellHero: {
    minHeight: 420,
  },
  placeholderTile: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  placeholderCopy: {
    alignItems: 'center',
    gap: 4,
  },
  videoTrack: {
    width: '100%',
    height: '100%',
  },
  tileFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 132,
  },
  tileMeta: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 14,
  },
  tileIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  tileIdentityCopy: {
    flex: 1,
    gap: 4,
  },
  tileBadgeRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  tileBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  tileBadgeAccent: {
    backgroundColor: 'rgba(102,227,208,0.18)',
    borderColor: 'rgba(102,227,208,0.28)',
  },
  tileBadgeText: {
    color: colors.text,
    letterSpacing: 0.4,
  },
  emptyStage: {
    flex: 1,
    minHeight: 320,
    justifyContent: 'center',
  },
  emptyStageCard: {
    alignItems: 'center',
  },
  stageChrome: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
    padding: spacing.sm,
  },
  stageTopChrome: {
    gap: 10,
  },
  stageTopRow: {
    gap: spacing.sm,
  },
  stageTopPrimary: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  roomCapsule: {
    flex: 1,
    minHeight: 56,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 22,
    backgroundColor: 'rgba(9, 6, 17, 0.58)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  roomCapsuleIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  roomCapsuleCopy: {
    flexShrink: 1,
    gap: 4,
  },
  roomCapsuleMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  roomCapsuleMetaText: {
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  stageTopActions: {
    flexDirection: 'row',
    alignSelf: 'flex-end',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  knockPill: {
    alignSelf: 'flex-start',
    maxWidth: '74%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.mint,
  },
  knockPillText: {
    color: colors.bg,
  },
  stageBottomChrome: {
    alignItems: 'center',
    gap: 10,
  },
  reactionPopup: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(9, 6, 17, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  reactionPopupButton: {
    width: 48,
    height: 48,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  controlDock: {
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 28,
    backgroundColor: 'rgba(9, 6, 17, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  controlDockRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dockIconButton: {
    position: 'relative',
    width: 52,
    height: 52,
    borderRadius: radii.pill,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  dockIconButtonMuted: {
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  dockIconButtonDestructive: {
    backgroundColor: colors.coral,
    borderColor: colors.coral,
  },
  dockBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    backgroundColor: colors.coral,
  },
  dockBadgeText: {
    color: colors.bg,
    letterSpacing: 0.4,
  },
  acceptPill: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: radii.pill,
    backgroundColor: colors.mint,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  sheetTitleBlock: {
    flex: 1,
    gap: 4,
  },
  chatInput: {
    minHeight: 56,
    borderRadius: radii.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: spacing.md,
    color: colors.text,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  sheetListRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  sheetCopy: {
    flex: 1,
    gap: 4,
  },
  burst: {
    position: 'absolute',
    bottom: 160,
    fontSize: 36,
  },
});
