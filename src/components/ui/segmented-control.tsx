import SegmentedControlNative from '@react-native-segmented-control/segmented-control';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/src/components/ui/app-text';
import { colors, radii, typography } from '@/src/styles/tokens';

type Item<T extends string> = {
  value: T;
  label: string;
};

type SegmentedControlProps<T extends string> = {
  items: Item<T>[];
  value: T;
  onChange: (value: T) => void;
};

export function SegmentedControl<T extends string>({
  items,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  if (Platform.OS === 'ios') {
    const selectedIndex = Math.max(
      0,
      items.findIndex((item) => item.value === value),
    );

    return (
      <SegmentedControlNative
        values={items.map((item) => item.label)}
        selectedIndex={selectedIndex}
        onChange={(event) => {
          const next = items[event.nativeEvent.selectedSegmentIndex];
          if (next) {
            onChange(next.value);
          }
        }}
        tintColor={colors.mint}
        backgroundColor={colors.card}
        style={styles.native}
        fontStyle={{ color: colors.textMuted, fontFamily: typography.bodySemibold }}
        activeFontStyle={{ color: colors.bg, fontFamily: typography.bodyStrong }}
      />
    );
  }

  return (
    <View style={styles.shell}>
      {items.map((item) => {
        const active = item.value === value;
        return (
          <Pressable key={item.value} style={[styles.item, active && styles.active]} onPress={() => onChange(item.value)}>
            <AppText variant="meta" style={{ color: active ? colors.bg : colors.textMuted }}>
              {item.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  native: {
    height: 36,
  },
  shell: {
    flexDirection: 'row',
    gap: 8,
    padding: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 42,
    borderRadius: radii.pill,
  },
  active: {
    backgroundColor: colors.mint,
  },
});
