import { useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppButton } from '@/src/components/ui/app-button';
import { AppText } from '@/src/components/ui/app-text';
import { Avatar } from '@/src/components/ui/avatar';
import { GlassCard } from '@/src/components/ui/glass-card';
import { Screen } from '@/src/components/ui/screen';
import { TextField } from '@/src/components/ui/text-field';
import { saveProfile } from '@/src/features/profile/api';
import { useSessionStore } from '@/src/store/session-store';
import { colors, spacing } from '@/src/styles/tokens';

export function ProfileSetupScreen() {
  const router = useRouter();
  const session = useSessionStore((state) => state.session);
  const profile = useSessionStore((state) => state.profile);
  const setProfile = useSessionStore((state) => state.setProfile);
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [vibe, setVibe] = useState(profile?.vibe ?? '');
  const [avatarUri, setAvatarUri] = useState<string | null>(profile?.avatar_url ?? null);
  const [avatarBase64, setAvatarBase64] = useState<string | null>(null);
  const [avatarExtension, setAvatarExtension] = useState('jpg');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mutation = useMutation({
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
    onSuccess: (data) => {
      setProfile(data);
      router.replace('/(app)/(tabs)');
    },
    onError: (error: Error) => {
      setErrorMessage(error.message.includes('profiles_username_key') ? 'That username is already taken.' : error.message);
    },
  });

  const canSubmit = useMemo(
    () => displayName.trim().length >= 2 && username.trim().length >= 3,
    [displayName, username],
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
    <Screen scroll keyboardOffset={28} topInset={false}>
      <View style={styles.hero}>
        <AppText variant="caption" style={{ color: colors.mint }}>
          One minute setup
        </AppText>
        <AppText variant="display">Make your profile feel like someone your friends will tap.</AppText>
        <AppText variant="body" style={{ color: colors.textMuted }}>
          Pick the name they know, reserve a username, add a photo, and you are in.
        </AppText>
      </View>

      <GlassCard>
        <View style={styles.avatarSection}>
          <Avatar
            profile={{
              display_name: displayName || profile?.display_name || 'You',
              username: username || profile?.username || 'you',
              avatar_url: avatarUri,
            }}
            size={88}
          />
          <Pressable onPress={pickAvatar}>
            <AppText variant="meta" style={{ color: colors.mint }}>
              Choose profile photo
            </AppText>
          </Pressable>
        </View>

        <TextField label="Display name" placeholder="Ava Lane" value={displayName} onChangeText={setDisplayName} />
        <TextField
          autoCapitalize="none"
          label="Username"
          placeholder="avalane"
          value={username}
          onChangeText={(value) => {
            setUsername(value.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase());
          }}
          hint="Only letters, numbers, and underscores."
        />
        <TextField
          label="Vibe"
          placeholder="Late-night yaps, rooftop gossip, and music links."
          value={vibe}
          onChangeText={setVibe}
          multiline
          style={{ minHeight: 88, paddingTop: 16 }}
        />

        {errorMessage ? (
          <AppText variant="meta" style={{ color: colors.danger }}>
            {errorMessage}
          </AppText>
        ) : null}

        <AppButton
          label={mutation.isPending ? 'Saving your profile…' : 'Enter Afterparty'}
          disabled={!canSubmit || mutation.isPending}
          onPress={() => mutation.mutate()}
        />
      </GlassCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    marginTop: spacing.lg,
    gap: spacing.md,
  },
  avatarSection: {
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
});
