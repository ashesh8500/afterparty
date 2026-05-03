import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { colors, gradients } from '@/src/styles/tokens';

export function AmbientBackdrop() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={[...gradients.ambient]} style={StyleSheet.absoluteFill} />
      <View style={[styles.orb, styles.orbTop]} />
      <View style={[styles.orb, styles.orbBottom]} />
    </View>
  );
}

const styles = StyleSheet.create({
  orb: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: colors.coral,
    opacity: 0.15,
  },
  orbTop: {
    width: 220,
    height: 220,
    top: 64,
    right: -32,
  },
  orbBottom: {
    width: 180,
    height: 180,
    bottom: 140,
    left: -32,
    backgroundColor: colors.mint,
  },
});
