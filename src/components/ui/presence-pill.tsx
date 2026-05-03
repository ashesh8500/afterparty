import { StyleSheet, View } from 'react-native';

import { AppText } from '@/src/components/ui/app-text';
import { colors, radii } from '@/src/styles/tokens';
import type { PresenceStatus } from '@/src/types/database';

const labels: Record<PresenceStatus, string> = {
  online: 'Online',
  in_room: 'In room',
  offline: 'Offline',
  invisible: 'Invisible',
};

const swatches: Record<PresenceStatus, string> = {
  online: colors.presenceOnline,
  in_room: colors.tangerine,
  offline: colors.presenceOffline,
  invisible: colors.textSoft,
};

export function PresencePill({ state }: { state: PresenceStatus }) {
  return (
    <View style={styles.row}>
      <View style={[styles.dot, { backgroundColor: swatches[state] }]} />
      <AppText variant="meta">{labels[state]}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
});
