import React, { useMemo } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Badge, Button, Card, Divider, Empty, Enter, Header, Icon, Press, Row, Screen, Section, Txt } from '@/components/ui';
import { StockBadge } from '@/components/rows';
import { colors, radius } from '@/theme';
import { useData } from '@/store/Data';
import { dateShort, money, money2 } from '@/lib/format';
import { stockStatus } from '@/lib/calc';

export default function ItemDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { db, adjustStock, removeItem } = useData();
  const item = db.items.find((i) => i.id === id);
  const moves = useMemo(() => {
    if (!item) return [];
    const f = (list: typeof db.sales, kind: 'sale' | 'purchase') => list.flatMap((t) => t.lines.filter((l) => l.itemId === item.id).map((l) => ({ t, l, kind })));
    return [...f(db.sales, 'sale'), ...f(db.purchases, 'purchase')].sort((a, b) => b.t.date.localeCompare(a.t.date) || b.t.id.localeCompare(a.t.id));
  }, [db, item]);
  if (!item) return <Screen header={<Header title="Item" />}><Empty title="Item not found" /></Screen>;

  const sold = moves.filter((m) => m.kind === 'sale').reduce((s, m) => s + m.l.qty, 0);
  const bought = moves.filter((m) => m.kind === 'purchase').reduce((s, m) => s + m.l.qty, 0);
  const margin = item.sellPrice / (1 + item.gstRate / 100) - item.costPrice;
  const st = stockStatus(item);

  return (
    <Screen header={<Header title={item.name} subtitle={`${item.sku} · ${item.category}`} right={<Press onPress={() => router.push({ pathname: '/item/form', params: { id: item.id } })} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}><Icon name="create-outline" size={20} color="#fff" /></Press>} />}>
      <Enter><Card style={{ gap: 14, alignItems: 'center' }}>
        <StockBadge item={item} />
        <Txt v="display" color={st === 'ok' ? colors.ink : st === 'low' ? colors.orange : colors.red} style={{ fontSize: 56, lineHeight: 62 }}>{item.stock}</Txt>
        <Txt v="small" color={colors.muted}>{item.unit} available · reorder at {item.reorderLevel}</Txt>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Press onPress={() => adjustStock(item.id, -1)} style={adjBtn}><Icon name="remove" size={24} /></Press>
          <Txt v="small" color={colors.muted} style={{ width: 90, textAlign: 'center' }}>Quick adjust</Txt>
          <Press onPress={() => adjustStock(item.id, 1)} style={adjBtn}><Icon name="add" size={24} /></Press>
        </View>
        <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
          <Button title="Sell" icon="cart" style={{ flex: 1 }} disabled={item.stock === 0} onPress={() => router.push({ pathname: '/txn/new', params: { type: 'sale', itemId: item.id } })} />
          <Button title="Restock" icon="download" kind="outline" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/txn/new', params: { type: 'purchase', itemId: item.id } })} />
        </View>
      </Card></Enter>

      <Enter i={1}><Card style={{ gap: 10 }}>
        <Row label="Selling price (incl. GST)" value={money2(item.sellPrice)} />
        <Row label="Cost price (excl. GST)" value={money2(item.costPrice)} />
        <Row label="Margin per unit (ex-GST)" value={money2(margin)} color={margin >= 0 ? colors.green : colors.red} />
        <Divider />
        <Row label="GST rate" value={`${item.gstRate}%`} /><Row label="HSN code" value={item.hsn} />
        <Row label="Stock value (at cost)" value={money(item.stock * item.costPrice)} />
        <Row label="Units sold / purchased" value={`${sold} / ${bought}`} />
      </Card></Enter>

      <Enter i={2} style={{ gap: 10 }}>
        <Section title="Stock movement" />
        <Card style={{ paddingVertical: 4 }}>
          {moves.slice(0, 12).map((m, i) => (
            <Press key={m.t.id + i} onPress={() => router.push({ pathname: '/txn/[id]', params: { id: m.t.id, kind: m.kind } })} scale={0.98} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
              <Badge label={m.kind === 'sale' ? 'OUT' : 'IN'} tone={m.kind === 'sale' ? 'orange' : 'green'} />
              <View style={{ flex: 1 }}><Txt v="h3" numberOfLines={1}>{m.t.partyName}</Txt><Txt v="tiny" color={colors.muted}>{dateShort(m.t.date)} · {m.t.invoiceNo}</Txt></View>
              <Txt v="h3" color={m.kind === 'sale' ? colors.orange : colors.green}>{m.kind === 'sale' ? '-' : '+'}{m.l.qty}</Txt>
            </Press>
          ))}
          {!moves.length && <Txt v="small" color={colors.muted} style={{ padding: 14 }}>No movement recorded yet.</Txt>}
        </Card>
      </Enter>
      <Button title="Delete item" kind="danger" icon="trash-outline" onPress={() => { removeItem(item.id); router.back(); }} />
    </Screen>
  );
}
const adjBtn = { width: 46, height: 46, borderRadius: radius.pill, backgroundColor: colors.navySoft, borderWidth: 1, borderColor: colors.border, alignItems: 'center' as const, justifyContent: 'center' as const };
