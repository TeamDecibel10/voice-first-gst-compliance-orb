import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Chip, Empty, Enter, Field, Icon, Press, Txt } from '@/components/ui';
import { BoloMiniOrb } from '@/components/BoloOrb';
import { ItemRow } from '@/components/rows';
import { colors, radius } from '@/theme';
import { useData } from '@/store/Data';
import { searchItems } from '@/lib/match';
import { semanticRank, aiCaps } from '@/lib/ai';
import { compact } from '@/lib/format';
import { stockStatus } from '@/lib/calc';
import type { Item } from '@/types';

export default function Inventory() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { db, stats } = useData();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [filter, setFilter] = useState<'all' | 'low'>('all');
  const [semantic, setSemantic] = useState<Item[] | null>(null);

  const cats = useMemo(() => ['All', ...Array.from(new Set(db.items.map((i) => i.category))).sort()], [db.items]);
  const base = useMemo(() => {
    let l = q.trim() ? searchItems(q, db.items) : [...db.items].sort((a, b) => a.name.localeCompare(b.name));
    if (cat !== 'All') l = l.filter((i) => i.category === cat);
    if (filter === 'low') l = l.filter((i) => stockStatus(i) !== 'ok');
    return l;
  }, [q, cat, filter, db.items]);

  // Semantic fallback when text search finds nothing and an embedding model is configured.
  useEffect(() => {
    setSemantic(null);
    if (q.trim().length < 3 || base.length || !aiCaps().embed) return;
    const t = setTimeout(async () => {
      const order = await semanticRank(q, db.items.map((i) => `${i.name} ${i.category}`));
      if (order) setSemantic(order.slice(0, 5).map((i) => db.items[i]));
    }, 500);
    return () => clearTimeout(t);
  }, [q, base.length, db.items]);

  const list = base.length ? base : semantic ?? [];
  const attention = stats.lowStock.length + stats.outOfStock.length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ backgroundColor: colors.navy, paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 14, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <View style={{ flex: 1, minWidth: 0 }}><Txt v="title" color="#fff" numberOfLines={1}>Inventory</Txt><Txt v="small" color={colors.slate} numberOfLines={1}>{db.items.length} products · {compact(stats.stockValue)} at cost</Txt></View>
          <Button title="Add item" icon="add" kind="primary" small onPress={() => router.push('/item/form')} />
        </View>
        <Field value={q} onChangeText={setQ} placeholder="Search name, category, SKU or HSN" returnKeyType="search"
          suffix={q ? <Press onPress={() => setQ('')} hitSlop={10}><Icon name="close-circle" size={20} color={colors.faint} /></Press> : <Press onPress={() => router.push('/voice')} hitSlop={10}><BoloMiniOrb size={28} /></Press>} />
      </View>
      <FlatList
        data={list}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 150, paddingTop: 12 }}
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 6 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Chip label="All items" active={filter === 'all'} onPress={() => setFilter('all')} />
              <Chip label={`Needs restock (${attention})`} icon="alert-circle" active={filter === 'low'} onPress={() => setFilter('low')} />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }} style={{ marginHorizontal: -16 }}>
              {cats.map((c) => <Chip key={c} label={c} active={cat === c} onPress={() => setCat(c)} />)}
            </ScrollView>
            {!base.length && semantic?.length ? <Txt v="small" color={colors.green} style={{ fontWeight: '700' }}>✨ Closest matches (AI semantic search)</Txt> : null}
          </View>
        }
        renderItem={({ item, index }) => (
          <Enter i={index}><View style={{ backgroundColor: '#fff', paddingHorizontal: 12, borderRadius: radius.lg, marginTop: 8 }}><ItemRow item={item} /></View></Enter>
        )}
        ListEmptyComponent={<Empty icon="search" title="No items found" hint="Try another search, or add this item to your inventory." />}
      />
    </View>
  );
}
