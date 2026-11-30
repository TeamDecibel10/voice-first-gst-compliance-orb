import React, { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Item } from '@/types';
import { Field, Icon, Press, Txt } from './ui';
import { StockBadge } from './rows';
import { colors } from '@/theme';
import { searchItems } from '@/lib/match';
import { money, num } from '@/lib/format';

/** In-screen bottom sheet (no RN Modal so it stays inside the centered web frame). */
export function ItemPicker({ items, onPick, onClose, hideOut }: { items: Item[]; onPick: (i: Item) => void; onClose: () => void; hideOut?: boolean }) {
  const [q, setQ] = useState('');
  const insets = useSafeAreaInsets();
  const list = useMemo(() => { const l = searchItems(q, items); return hideOut ? l.filter((i) => i.stock > 0) : l; }, [q, items, hideOut]);
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 50 }}>
      <Animated.View entering={FadeIn.duration(200)} style={{ ...absFill, backgroundColor: 'rgba(0,0,0,0.45)' }}>
        <Press onPress={onClose} haptic={false} scale={1} style={{ flex: 1 }}><View style={{ flex: 1 }} /></Press>
      </Animated.View>
      <Animated.View entering={SlideInDown.duration(300)} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '82%', backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 16, paddingBottom: insets.bottom + 8 }}>
        <View style={{ paddingHorizontal: 16, gap: 12, paddingBottom: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Txt v="h2">Select item</Txt>
            <Press onPress={onClose} hitSlop={10}><Icon name="close" size={24} /></Press>
          </View>
          <Field value={q} onChangeText={setQ} placeholder="Search items" autoFocus />
        </View>
        <FlatList data={list} keyExtractor={(i) => i.id} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16 }}
          ListEmptyComponent={<Txt v="small" color={colors.muted} style={{ padding: 24, textAlign: 'center' }}>No matching items{hideOut ? ' in stock' : ''}.</Txt>}
          renderItem={({ item }) => (
            <Press onPress={() => onPick(item)} scale={0.98} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <View style={{ flex: 1, gap: 3 }}><Txt v="h3" numberOfLines={1}>{item.name}</Txt><StockBadge item={item} /></View>
              <View style={{ alignItems: 'flex-end' }}><Txt v="h3">{money(item.sellPrice)}</Txt><Txt v="tiny" color={colors.muted}>{num(item.stock)} {item.unit}</Txt></View>
            </Press>
          )} />
      </Animated.View>
    </View>
  );
}
const absFill = { position: 'absolute' as const, left: 0, right: 0, top: 0, bottom: 0 };
