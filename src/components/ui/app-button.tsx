import { Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';

import { AppText } from '@/src/components/ui/app-text';
import { colors, gradients, radii, spacing } from '@/src/styles/tokens';

type Variant = 'brand' | 'secondary' | 'ghost' | 'danger';

type AppButtonProps = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  rightSlot?: React.ReactNode;
};

export function AppButton({
  label,
  onPress,
  variant = 'brand',
  disabled = false,
  rightSlot,
}: AppButtonProps) {
  const handlePress = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  return (
    <Pressable disabled={disabled} onPress={handlePress}>
      {({ pressed }) => (
        <View style={[styles.shell, pressed && !disabled && styles.pressed, disabled && styles.disabled]}>
          {variant === 'brand' ? (
            <LinearGradient colors={[...gradients.brand]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fill}>
              <AppText variant="bodyStrong" style={styles.brandText}>
                {label}
              </AppText>
              {rightSlot}
            </LinearGradient>
          ) : (
            <View
              style={[
                styles.fill,
                variant === 'secondary' && styles.secondary,
                variant === 'ghost' && styles.ghost,
                variant === 'danger' && styles.danger,
              ]}
            >
              <AppText
                variant="bodyStrong"
                style={[
                  styles.defaultText,
                  variant === 'secondary' && styles.secondaryText,
                  variant === 'ghost' && styles.ghostText,
                  variant === 'danger' && styles.dangerText,
                ]}
              >
                {label}
              </AppText>
              {rightSlot}
            </View>
          )}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shell: {
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  fill: {
    minHeight: 56,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  brandText: {
    color: '#1A0F20',
  },
  defaultText: {
    color: colors.text,
  },
  secondary: {
    backgroundColor: colors.cardSoft,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  secondaryText: {
    color: colors.text,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  ghostText: {
    color: colors.text,
  },
  danger: {
    backgroundColor: 'rgba(255,111,124,0.24)',
    borderWidth: 1,
    borderColor: 'rgba(255,111,124,0.48)',
  },
  dangerText: {
    color: colors.text,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  disabled: {
    opacity: 0.42,
  },
});
