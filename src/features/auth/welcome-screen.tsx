import { useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { sendOtp } from '@/src/features/auth/api';
import { AppButton } from '@/src/components/ui/app-button';
import { AppText } from '@/src/components/ui/app-text';
import { Avatar } from '@/src/components/ui/avatar';
import { GlassCard } from '@/src/components/ui/glass-card';
import { Screen } from '@/src/components/ui/screen';
import { TextField } from '@/src/components/ui/text-field';
import { useUiStore } from '@/src/store/ui-store';
import { colors, spacing } from '@/src/styles/tokens';

const teaserProfiles = [
  { id: '1', display_name: 'Ava', username: 'ava', avatar_url: null },
  { id: '2', display_name: 'Jay', username: 'jay', avatar_url: null },
  { id: '3', display_name: 'Noor', username: 'noor', avatar_url: null },
];

export function WelcomeScreen() {
  const router = useRouter();
  const pendingEmail = useUiStore((state) => state.pendingEmail);
  const setPendingEmail = useUiStore((state) => state.setPendingEmail);
  const [email, setEmail] = useState(pendingEmail);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: sendOtp,
    onSuccess: () => {
      setPendingEmail(email.trim().toLowerCase());
      router.push({
        pathname: '/(auth)/verify',
        params: { email: email.trim().toLowerCase() },
      });
    },
    onError: (error: Error) => {
      setErrorMessage(error.message);
    },
  });

  const emailIsValid = useMemo(() => /\S+@\S+\.\S+/.test(email.trim()), [email]);

  return (
    <Screen scroll keyboardOffset={32}>
      <View style={styles.hero}>
        <AppText variant="caption" style={{ color: colors.mint }}>
          Afterparty alpha
        </AppText>
        <AppText variant="display">Drop in like your friends are already there.</AppText>
        <AppText variant="body" style={styles.subcopy}>
          Warm late-night rooms, quick invites, live presence, and real video built for hanging out instead of meeting.
        </AppText>
      </View>

      <View style={styles.avatarRow}>
        {teaserProfiles.map((profile, index) => (
          <Avatar key={profile.id} profile={profile} size={60} style={{ marginLeft: index === 0 ? 0 : -12 }} />
        ))}
      </View>

      <GlassCard>
        <AppText variant="section">Claim your invite</AppText>
        <AppText variant="body" style={styles.helper}>
          Email OTP keeps the alpha fast. No password, no dead-end onboarding.
        </AppText>
        <TextField
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          label="Email"
          placeholder="you@afterparty.app"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            setErrorMessage(null);
          }}
        />
        {errorMessage ? (
          <AppText variant="meta" style={{ color: colors.danger }}>
            {errorMessage}
          </AppText>
        ) : null}
        <AppButton
          label={mutation.isPending ? 'Sending code…' : 'Send login code'}
          disabled={!emailIsValid || mutation.isPending}
          onPress={() => mutation.mutate(email.trim().toLowerCase())}
        />
      </GlassCard>

      <GlassCard>
        <AppText variant="section">What is live in this build</AppText>
        <AppText variant="body" style={styles.helper}>
          Supabase auth and data, LiveKit rooms, in-room chat, reactions, invites, knocks, presence, and push registration.
        </AppText>
      </GlassCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    marginTop: spacing.xl,
    gap: spacing.md,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  subcopy: {
    color: colors.textMuted,
    maxWidth: 320,
  },
  helper: {
    color: colors.textMuted,
  },
});
