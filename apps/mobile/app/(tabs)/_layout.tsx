import React from 'react';
import { View } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, Press, Txt, type IconName } from '@/components/ui';
import { BoloMiniOrb } from '@/components/BoloOrb';
import { colors, shadow } from '@/theme';
import { useData } from '@/store/Data';

const TABS: Record<string, { label: string; icon: IconName; active: IconName }> = {
  home: { label: 'Home', icon: 'home-outline', active: 'home' },
  inventory: { label: 'Stock', icon: 'cube-outline', active: 'cube' },
  transactions: { label: 'Txns', icon: 'receipt-outline', active: 'receipt' },
  gst: { label: 'GST', icon: 'document-text-outline', active: 'document-text' },
  reminders: { label: 'Reminders', icon: 'notifications-outline', active: 'notifications' },
};

function TabItem({ name, focused, onPress, badge }: { name: string; focused: boolean; onPress: () => void; badge?: number }) {
  const t = TABS[name];
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: withSpring(focused ? -1 : 0, { damping: 14 }) }, { scale: withSpring(focused ? 1.06 : 1) }] }));
  const pill = useAnimatedStyle(() => ({ width: withSpring(focused ? 50 : 0, { damping: 16 }), opacity: withSpring(focused ? 1 : 0) }));
  return (
    <Press onPress={onPress} scale={0.92} style={{ flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', paddingVertical: 6, gap: 3 }}>
      <Animated.View style={st} pointerEvents="none">
        <View style={{ width: 54, height: 30, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={[{ position: 'absolute', height: 28, borderRadius: 14, backgroundColor: colors.navy }, pill]} />
          <Icon name={focused ? t.active : t.icon} size={21} color={focused ? '#fff' : colors.muted} />
          {badge ? (
            <View style={{ position: 'absolute', top: 0, right: 8, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}>
              <Txt v="tiny" color="#fff" style={{ fontSize: 9, lineHeight: 11 }}>{badge}</Txt>
            </View>
          ) : null}
        </View>
      </Animated.View>
      <Txt v="tiny" color={focused ? colors.ink : colors.muted} numberOfLines={1} style={{ fontWeight: focused ? '800' : '600' }}>{t.label}</Txt>
    </Press>
  );
}

function TabBar({ state, emitter, navigateToTab, navigation }: any) {
  const insets = useSafeAreaInsets();
  const { db, today } = useData();
  const dueSoon = db.reminders.filter((r) => !r.done && r.dueDate <= new Date(Date.parse(today) + 3 * 86400000).toISOString().slice(0, 10)).length;
  const bottomPad = Math.max(insets.bottom, 6);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', paddingTop: 4, paddingBottom: bottomPad, paddingHorizontal: 4, borderTopWidth: 1, borderTopColor: colors.border }}>
      {state.routes.map((r: any, i: number) => (
        <TabItem key={r.key} name={r.name} focused={state.index === i} badge={r.name === 'reminders' ? dueSoon : undefined}
          onPress={() => {
            const focused = state.index === i;
            const e = (emitter ?? navigation)?.emit?.({ type: 'tabPress', target: r.key, canPreventDefault: true });
            if (!focused && !e?.defaultPrevented) {
              if (navigateToTab) navigateToTab(r.key);
              else navigation?.navigate?.(r.name);
            }
          }} />
      ))}
    </View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const bottomPad = Math.max(insets.bottom, 6);
  return (
    <View style={{ flex: 1 }}>
      <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false }}>
        <Tabs.Screen name="home" />
        <Tabs.Screen name="inventory" />
        <Tabs.Screen name="transactions" />
        <Tabs.Screen name="gst" />
        <Tabs.Screen name="reminders" />
      </Tabs>
      <View style={{ position: 'absolute', right: 16, bottom: 72 + bottomPad, zIndex: 20, elevation: 6 }} pointerEvents="box-none">
        <Press onPress={() => router.push('/voice')} scale={0.9} testID="voice-fab"
          style={{ width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' }}>
          <BoloMiniOrb size={60} pulse />
        </Press>
      </View>
    </View>
  );
}
