import React, { useMemo, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Chip, Empty, Field, Icon, Press, Segmented, Txt } from '@/components/ui';
import { BoloMiniOrb } from '@/components/BoloOrb';
import { TxnRow, KIND } from '@/components/rows';
import { colors, radius } from '@/theme';
import { useData } from '@/store/Data';
import { compact, dateLabel, monthShort, money } from '@/lib/format';
import type { Expense, Txn } from '@/types';

type Kind = 'all' | 'sale' | 'purchase' | 'expense';
type Row = { t: Txn | Expense; kind: 'sale' | 'purchase' | 'expense' };

export default function Transactions() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { db } = useData();
  const [kind, setKind] = useState<Kind>('all');
  const [month, setMonth] = useState('all');
  const [q, setQ] = useState('');

  const months = useMemo(() => {
    const s = new Set<string>(); [...db.sales, ...db.purchases, ...db.expenses].forEach((t) => s.add(t.date.slice(0, 7)));
    return [...s].sort().reverse();
  }, [db]);

  const rows = useMemo<Row[]>(() => {
    const all: Row[] = [
      ...(kind === 'all' || kind === 'sale' ? db.sales.map((t) => ({ t, kind: 'sale' as const })) : []),
      ...(kind === 'all' || kind === 'purchase' ? db.purchases.map((t) => ({ t, kind: 'purchase' as const })) : []),
      ...(kind === 'all' || kind === 'expense' ? db.expenses.map((t) => ({ t, kind: 'expense' as const })) : []),
    ];
    const ql = q.trim().toLowerCase();
    return all.filter((r) => (month === 'all' || r.t.date.startsWith(month)) && (!ql || JSON.stringify([
      (r.t as any).partyName, (r.t as any).invoiceNo, (r.t as any).description, (r.t as any).category, (r.t as any).vendor, ((r.t as Txn).lines ?? []).map((l) => l.name)]).toLowerCase().includes(ql)))
      .sort((a, b) => b.t.date.localeCompare(a.t.date) || b.t.id.localeCompare(a.t.id));
  }, [db, kind, month, q]);

  const totals = useMemo(() => {
    const s = (k: Row['kind']) => rows.filter((r) => r.kind === k).reduce((a, r) => a + ((r.t as Txn).total ?? (r.t as Expense).amount), 0);
    return { sale: s('sale'), purchase: s('purchase'), expense: s('expense') };
  }, [rows]);

  const data = useMemo(() => {
    const out: ({ h: string } | Row)[] = [];
    let last = '';
    for (const r of rows.slice(0, 400)) { if (r.t.date !== last) { out.push({ h: r.t.date }); last = r.t.date; } out.push(r); }
    return out;
  }, [rows]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ backgroundColor: colors.navy, paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 14, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View><Txt v="title" color="#fff">Transactions</Txt><Txt v="small" color={colors.slate}>Sales, purchases & expenses</Txt></View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['sale', 'purchase', 'expense'] as const).map((k) => (
            <Press key={k} onPress={() => router.push({ pathname: '/txn/new', params: { type: k } })} style={{ flex: 1, height: 40, borderRadius: radius.md, backgroundColor: colors.navyMid, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <Icon name="add" size={16} color={colors.greenBright} /><Txt v="small" color="#fff" style={{ fontWeight: '800' }}>{KIND[k].label}</Txt>
            </Press>
          ))}
        </View>
      </View>
      <FlatList
        data={data}
        keyExtractor={(r: any) => ('h' in r ? `h${r.h}` : r.t.id)}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 150, paddingTop: 12 }}
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 8 }}>
            <Segmented value={kind} onChange={setKind} options={[{ label: 'All', value: 'all' }, { label: 'Sales', value: 'sale' }, { label: 'Purchases', value: 'purchase' }, { label: 'Expenses', value: 'expense' }]} />
            <Field value={q} onChangeText={setQ} placeholder="Search party, invoice, item…" suffix={<Press onPress={() => router.push('/voice')} hitSlop={10}><BoloMiniOrb size={28} /></Press>} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }} style={{ marginHorizontal: -16 }}>
              {['all', ...months].map((m) => <Chip key={m} label={m === 'all' ? 'All time' : `${monthShort(m)} ${m.slice(2, 4)}`} active={month === m} onPress={() => setMonth(m)} />)}
            </ScrollView>
            <Card style={{ flexDirection: 'row', gap: 8, padding: 12 }}>
              <Tot label="Sales" v={totals.sale} c={colors.green} /><Tot label="Purchases" v={totals.purchase} c={colors.blue} /><Tot label="Expenses" v={totals.expense} c={colors.orange} />
            </Card>
            <Txt v="tiny" color={colors.faint}>{rows.length} records{rows.length > 400 ? ' (showing latest 400)' : ''} · amounts incl. GST</Txt>
          </View>
        }
        renderItem={({ item }) => 'h' in item
          ? <Txt v="label" color={colors.muted} style={{ marginTop: 12, marginBottom: 4 }}>{dateLabel(item.h)}</Txt>
          : <View style={{ backgroundColor: '#fff', paddingHorizontal: 12, borderRadius: radius.md, marginBottom: 2 }}><TxnRow t={item.t} kind={item.kind} /></View>}
        ListEmptyComponent={<Empty icon="receipt-outline" title="Nothing here yet" hint="Record a sale, purchase or expense by voice or form." />}
      />
    </View>
  );
}
const Tot = ({ label, v, c }: { label: string; v: number; c: string }) => (<View style={{ flex: 1 }}><Txt v="tiny" color={colors.muted}>{label}</Txt><Txt v="h3" color={c} numberOfLines={1}>{compact(v)}</Txt></View>);
