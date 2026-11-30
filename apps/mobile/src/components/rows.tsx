import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import type { Expense, Item, Txn } from '@/types';
import { Badge, Icon, Press, Txt, type IconName } from './ui';
import { colors, radius } from '@/theme';
import { dateShort, money, num } from '@/lib/format';
import { stockStatus } from '@/lib/calc';

export const KIND: Record<string, { icon: IconName; bg: string; fg: string; label: string }> = {
  sale: { icon: 'arrow-down-circle', bg: colors.greenSoft, fg: colors.green, label: 'Sale' },
  purchase: { icon: 'arrow-up-circle', bg: colors.blueSoft, fg: colors.blue, label: 'Purchase' },
  expense: { icon: 'wallet', bg: colors.orangeSoft, fg: colors.orange, label: 'Expense' },
};

export function TxnRow({ t, kind }: { t: Txn | Expense; kind: 'sale' | 'purchase' | 'expense' }) {
  const router = useRouter();
  const k = KIND[kind];
  const isExp = kind === 'expense';
  const e = t as Expense; const x = t as Txn;
  const title = isExp ? e.description : x.partyName;
  const sub = isExp ? `${e.category} · ${e.paymentMode}` : `${x.invoiceNo} · ${x.lines.length} item${x.lines.length > 1 ? 's' : ''}`;
  const amount = isExp ? e.amount : x.total;
  return (
    <Press onPress={() => router.push({ pathname: '/txn/[id]', params: { id: t.id, kind } })} scale={0.98}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
      <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: k.bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={k.icon} size={22} color={k.fg} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt v="h3" numberOfLines={1}>{title}</Txt>
        <Txt v="small" color={colors.muted} numberOfLines={1}>{sub}</Txt>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 3 }}>
        <Txt v="h3" color={kind === 'sale' ? colors.green : colors.ink}>{kind === 'sale' ? '+' : '-'}{money(amount)}</Txt>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          {!isExp && x.status === 'pending' && <Badge label="Pending" tone="orange" />}
          <Txt v="tiny" color={colors.faint}>{dateShort(t.date)}</Txt>
        </View>
      </View>
    </Press>
  );
}

export function StockBadge({ item }: { item: Item }) {
  const s = stockStatus(item);
  return <Badge label={s === 'out' ? 'Out of stock' : s === 'low' ? 'Low stock' : 'In stock'} tone={s === 'out' ? 'red' : s === 'low' ? 'orange' : 'green'} />;
}

export function ItemRow({ item }: { item: Item }) {
  const router = useRouter();
  const s = stockStatus(item);
  return (
    <Press onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })} scale={0.98}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
      <View style={{ width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.navySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Txt v="h2" color={colors.navy}>{item.name[0]}</Txt>
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Txt v="h3" numberOfLines={1}>{item.name}</Txt>
        <Txt v="small" color={colors.muted}>{item.category} · GST {item.gstRate}%</Txt>
        <StockBadge item={item} />
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Txt v="h2" color={s === 'ok' ? colors.ink : s === 'low' ? colors.orange : colors.red}>{num(item.stock)}</Txt>
        <Txt v="tiny" color={colors.faint}>{item.unit}</Txt>
        <Txt v="small" color={colors.muted}>{money(item.sellPrice)}</Txt>
      </View>
    </Press>
  );
}
