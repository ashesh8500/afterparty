import { useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { sendOtp, verifyOtp } from '@/src/features/auth/api';
import { AppButton } from '@/src/components/ui/app-button';
import { AppText } from '@/src/components/ui/app-text';
import { GlassCard } from '@/src/components/ui/glass-card';
import { Screen } from '@/src/components/ui/screen';
import { TextField } from '@/src/components/ui/text-field';
import { useUiStore } from '@/src/store/ui-store';
import { colors, spacing } from '@/src/styles/tokens';

export function VerifyScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const storedEmail = useUiStore((state) => state.pendingEmail);
  const email = (params.email ?? storedEmail).toLowerCase();
  const [token, setToken] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const verifyMutation = useMutation({
    mutationFn: () => verifyOtp(email, token.trim()),
    onSuccess: () => {
      router.replace('/');
    },
    onError: (error: Error) => {
      setErrorMessage(error.message);
    },
  });

  const resendMutation = useMutation({
    mutationFn: () => sendOtp(email),
    onError: (error: Error) => {
      setErrorMessage(error.message);
    },
  });

  const canSubmit = useMemo(() => {
    const codeLength = token.trim().length;
    return codeLength >= 6 && codeLength <= 10;
  }, [token]);

  return (
    <Screen keyboardOffset={24} topInset={false}>
      <View style={styles.hero}>
        <AppText variant="caption" style={{ color: colors.coral }}>
          Check your inbox
        </AppText>
        <AppText variant="display">Use the code or tap the secure link.</AppText>
        <AppText variant="body" style={{ color: colors.textMuted }}>
          We sent a one-time sign-in email to {email || 'your email address'}. Enter the full code from the email or tap the link directly.
        </AppText>
      </View>

      <GlassCard>
        <TextField
          autoComplete="one-time-code"
          autoFocus
          keyboardType="number-pad"
          label="Verification code"
          maxLength={10}
          placeholder="75585353"
          value={token}
          onChangeText={(value) => {
            setToken(value.replace(/\D+/g, ''));
            setErrorMessage(null);
          }}
        />
        {errorMessage ? (
          <AppText variant="meta" style={{ color: colors.danger }}>
            {errorMessage}
          </AppText>
        ) : null}
        <AppButton
          label={verifyMutation.isPending ? 'Checking code…' : 'Continue'}
          disabled={!canSubmit || verifyMutation.isPending}
          onPress={() => verifyMutation.mutate()}
        />
        <AppButton
          label={resendMutation.isPending ? 'Resending…' : 'Resend code'}
          variant="ghost"
          disabled={resendMutation.isPending}
          onPress={() => resendMutation.mutate()}
        />
      </GlassCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    flex: 1,
    justifyContent: 'flex-end',
    gap: spacing.md,
  },
});
