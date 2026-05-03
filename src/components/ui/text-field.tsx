import { forwardRef } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { AppText } from '@/src/components/ui/app-text';
import { colors, radii, spacing, typography } from '@/src/styles/tokens';

type TextFieldProps = TextInputProps & {
  label?: string;
  hint?: string;
};

export const TextField = forwardRef<TextInput, TextFieldProps>(function TextField(
  { label, hint, style, ...props },
  ref,
) {
  return (
    <View style={styles.wrapper}>
      {label ? <AppText variant="meta">{label}</AppText> : null}
      <TextInput
        ref={ref}
        placeholderTextColor={colors.textSoft}
        style={[styles.input, style]}
        {...props}
      />
      {hint ? <AppText variant="meta">{hint}</AppText> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    gap: 8,
  },
  input: {
    minHeight: 56,
    borderRadius: radii.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: spacing.md,
    color: colors.text,
    fontFamily: typography.body,
    fontSize: 16,
  },
});
