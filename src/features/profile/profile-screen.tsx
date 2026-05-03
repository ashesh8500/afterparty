import { useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { StyleSheet, Switch, View } from 'react-native';

import { AppButton } from '@/src/components/ui/app-button';
import { AppText } from '@/src/components/ui/app-text';
import { Avatar } from '@/src/components/ui/avatar';
import { GlassCard } from '@/src/components/ui/glass-card';
import { Screen } from '@/src/components/ui/screen';
import { SegmentedControl } from '@/src/components/ui/segmented-control';
import { TextField } from '@/src/components/ui/text-field';
import { signOut } from '@/src/features/auth/api';
import {
  saveProfile,
  updateNotificationPreferences,
  updateVisibilityMode,
} from '@/src/features/profile/api';
import { useSessionStore } from '@/src/store/session-store';
import { colors, spacing } from '@/src/styles/tokens';

export function ProfileScreen() {
  const session = useSessionStore((state) => state.session);
  const profile = useSessionStore((state) => state.profile);
  const setProfile = useSessionStore((state) => state.setProfile);
  const safeProfile = profile;

  if (!safeProfile) {
    return null;
  }

  const [displayName, setDisplayName] = useState(safeProfile.display_name ?? '');
  const [username, setUsername] = useState(safeProfile.username ?? '');
  const [vibe, setVibe] = useState(safeProfile.vibe ?? '');
  const [avatarUri, setAvatarUri] = useState(safeProfile.avatar_url ?? null);
  const [avatarBase64, setAvatarBase64] = useState<string | null>(null);
  const [avatarExtension, setAvatarExtension] = useState('jpg');

  const profileMutation = useMutation({
    mutationFn: async () => {
      if (!session?.user.id) throw new Error('Missing authenticated user.');
      return saveProfile({
        userId: session.user.id,
        displayName,
        username,
        vibe,
        avatarBase64,
        avatarExtension,
      });
    },
    onSuccess: (data) => setProfile(data),
  });

  const visibilityMutation = useMutation({
    mutationFn: (value: 'visible' | 'invisible') => {
      if (!session?.user.id) throw new Error('Missing authenticated user.');
      return updateVisibilityMode(session.user.id, value);
    },
    onSuccess: (data) => setProfile(data),
  });

  const notificationsMutation = useMutation({
    mutationFn: (next: typeof profile.notification_preferences) => {
      if (!session?.user.id) throw new Error('Missing authenticated user.');
      return updateNotificationPreferences(session.user.id, next);
    },
    onSuccess: (data) => setProfile(data),
  });

  const signOutMutation = useMutation({
    mutationFn: signOut,
  });

  const notificationPreferences = useMemo(
    () =>
      safeProfile.notification_preferences ?? {
        invites: true,
        knocks: true,
        friendActivity: true,
      },
    [safeProfile.notification_preferences],
  );

  const pickAvatar = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.72,
      base64: true,
    });

    if (result.canceled) return;

    const asset = result.assets[0];
    setAvatarUri(asset.uri);
    setAvatarBase64(asset.base64 ?? null);
    setAvatarExtension(asset.mimeType?.includes('png') ? 'png' : 'jpg');
  };

  return (
    <Screen scroll>
      <View style={styles.header}>
        <AppText variant="caption" style={{ color: colors.tangerine }}>
          Your profile
        </AppText>
        <AppText variant="display">Tune the room around you.</AppText>
        <AppText variant="body" style={styles.subcopy}>
          Keep this page clean and obvious: who you are, how visible you are, and what alerts reach you.
        </AppText>
      </View>

      <GlassCard style={styles.heroCard}>
        <View style={styles.identityRow}>
          <Avatar
            profile={{
              display_name: displayName || safeProfile.display_name,
              username: username || safeProfile.username,
              avatar_url: avatarUri,
            }}
            size={96}
          />
          <View style={styles.identityMeta}>
            <AppText variant="section">{displayName || safeProfile.display_name || 'Your profile'}</AppText>
            <AppText variant="meta">@{username || safeProfile.username}</AppText>
            <AppButton label="Change photo" variant="ghost" onPress={pickAvatar} />
          </View>
        </View>

        <TextField label="Display name" value={displayName} onChangeText={setDisplayName} />
        <TextField autoCapitalize="none" label="Username" value={username} onChangeText={setUsername} />
        <TextField
          label="Vibe"
          value={vibe}
          onChangeText={setVibe}
          multiline
          style={{ minHeight: 88, paddingTop: 16 }}
        />

        <AppButton
          label={profileMutation.isPending ? 'Saving…' : 'Save profile'}
          disabled={profileMutation.isPending}
          onPress={() => profileMutation.mutate()}
        />
      </GlassCard>

      <GlassCard>
        <View style={styles.sectionHeader}>
          <AppText variant="section">Presence</AppText>
          <AppText variant="meta">Choose whether friends see you hanging around the hallway.</AppText>
        </View>
        <SegmentedControl
          items={[
            { value: 'visible', label: 'Visible' },
            { value: 'invisible', label: 'Invisible' },
          ]}
          value={safeProfile.visibility_mode}
          onChange={(value) => visibilityMutation.mutate(value)}
        />
      </GlassCard>

      <GlassCard>
        <View style={styles.sectionHeader}>
          <AppText variant="section">Notifications</AppText>
          <AppText variant="meta">Keep the social signals you want. Mute the rest.</AppText>
        </View>
        {(
          [
            ['invites', 'Room invites'],
            ['knocks', 'Knocks and accepts'],
            ['friendActivity', 'Friend activity'],
          ] as const
        ).map(([key, label], index) => (
          <View key={key} style={[styles.preferenceRow, index > 0 && styles.preferenceRowBorder]}>
            <View style={{ flex: 1, gap: 4 }}>
              <AppText variant="bodyStrong">{label}</AppText>
              <AppText variant="meta">Real push registration is wired through Expo and Supabase.</AppText>
            </View>
            <Switch
              value={notificationPreferences[key]}
              onValueChange={(value) =>
                notificationsMutation.mutate({
                  ...notificationPreferences,
                  [key]: value,
                })
              }
              thumbColor={colors.text}
              trackColor={{ false: colors.bgMuted, true: colors.mint }}
            />
          </View>
        ))}
      </GlassCard>

      <GlassCard style={styles.sessionCard}>
        <View style={styles.sectionHeader}>
          <AppText variant="section">Session</AppText>
          <AppText variant="meta">Sign out on this device without changing your account.</AppText>
        </View>
        <AppButton
          label={signOutMutation.isPending ? 'Signing out…' : 'Log out'}
          variant="danger"
          disabled={signOutMutation.isPending}
          onPress={() => signOutMutation.mutate()}
        />
      </GlassCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.md,
    marginTop: spacing.md,
  },
  subcopy: {
    color: colors.textMuted,
    maxWidth: 320,
  },
  heroCard: {
    gap: spacing.md,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  identityMeta: {
    flex: 1,
    gap: spacing.sm,
  },
  sectionHeader: {
    gap: 4,
  },
  preferenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 72,
    paddingVertical: spacing.sm,
  },
  preferenceRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.cardBorder,
  },
  sessionCard: {
    marginBottom: spacing.md,
  },
});
