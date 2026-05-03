import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';

import { AppText } from '@/src/components/ui/app-text';
import { colors, radii } from '@/src/styles/tokens';
import { getInitials } from '@/src/utils/format';
import type { Profile } from '@/src/types/database';

type AvatarProps = {
  profile?: Pick<Profile, 'avatar_url' | 'display_name' | 'username'> | null;
  size?: number;
  style?: ViewStyle;
};

export function Avatar({ profile, size = 52, style }: AvatarProps) {
  return (
    <View
      style={[
        styles.shell,
        {
          width: size,
          height: size,
          borderRadius: Math.min(size / 2, radii.md),
        },
        style,
      ]}
    >
      {profile?.avatar_url ? (
        <Image source={profile.avatar_url} style={styles.image} contentFit="cover" />
      ) : (
        <AppText variant="bodyStrong" style={styles.initials}>
          {getInitials(profile)}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cardSoft,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  initials: {
    color: colors.textMuted,
  },
});
