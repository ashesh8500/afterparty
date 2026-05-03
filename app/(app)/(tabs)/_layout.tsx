import Ionicons from '@expo/vector-icons/Ionicons';
import { Icon, Label, NativeTabs, VectorIcon } from 'expo-router/unstable-native-tabs';
import { Platform } from 'react-native';

import { colors, typography } from '@/src/styles/tokens';

export default function TabsLayout() {
  return (
    <NativeTabs
      tintColor={colors.mint}
      iconColor={{ default: colors.textSoft, selected: colors.mint }}
      labelStyle={{
        default: {
          color: colors.textSoft,
          fontFamily: typography.bodySemibold,
          fontSize: 12,
          fontWeight: '600',
        },
        selected: {
          color: colors.mint,
          fontFamily: typography.bodyStrong,
          fontSize: 12,
          fontWeight: '700',
        },
      }}
      blurEffect="systemChromeMaterialDark"
      backgroundColor={Platform.OS === 'ios' ? null : colors.bgElevated}
      minimizeBehavior="onScrollDown"
    >
      <NativeTabs.Trigger name="index">
        <Icon
          sf={{ default: 'sparkles', selected: 'sparkles' }}
          androidSrc={<VectorIcon family={Ionicons} name="sparkles" />}
        />
        <Label>Hallway</Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="people" role="contacts">
        <Icon
          sf={{ default: 'person.2', selected: 'person.2.fill' }}
          androidSrc={<VectorIcon family={Ionicons} name="people" />}
        />
        <Label>People</Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="profile">
        <Icon
          sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }}
          androidSrc={<VectorIcon family={Ionicons} name="person-circle" />}
        />
        <Label>Profile</Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
