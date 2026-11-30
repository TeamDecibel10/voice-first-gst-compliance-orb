import React from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Badge, Button, Card, Divider, Empty, Enter, Header, Icon, Row, Screen, Txt } from '@/components/ui';
import { KIND } from '@/components/rows';
import { colors } from '@/theme';
import { useData } from '@/store/Data';
import { dateLabel, money2 } from '@/lib/format';
import type { Expense, Txn } from '@/types';

export default function TxnDetail() {
  const { id, kind } = useLocalSearchParams<{ id: string; kind: string }>();
  const router = useRouter();
  const { db } = useData();
  const t: Txn | Expense | undefined = kind === 'expense' ? db.expenses.find((x) => x.id === id) : (kind === 'sale' ? db.sales : db.purchases).find((x) => x.id === id);
  if (!t) return <Screen header={<Header title="Transaction" />}><Empty title="Not found" /></Screen>;
  const k = KIND[kind as string];

  if (kind === 'expense') {
    const e = t as Expense;
    return (
      <Screen header={<Header title="Expense" subtitle={dateLabel(e.date)} />}>
        <Enter><Card style={{ gap: 12, alignItems: 'center' }}>
          <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: k.bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={k.icon} size={28} color={k.fg} /></View>
          <Txt v="display">{money2(e.amount)}</Txt><Badge label={e.category} tone="orange" />
        </Card></Enter>
        <Enter i={1}><Card style={{ gap: 10 }}>
          <Row label="Description" value={e.description} /><Row label="Vendor" value={e.vendor || '—'} /><Row label="Paid via" value={e.paymentMode} />
          <Row label="Date" value={dateLabel(e.date)} /><Divider />
          <Row label="GST included (ITC)" value={money2(e.gstAmount)} /><Row label="Net expense" value={money2(e.amount - e.gstAmount)} bold />
        </Card></Enter>
      </Screen>
    );
  }
  const x = t as Txn;
  return (
    <Screen header={<Header title={`${k.label} ${x.invoiceNo}`} subtitle={dateLabel(x.date)} />}>
      <Enter><Card style={{ gap: 10, alignItems: 'center' }}>
        <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: k.bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={k.icon} size={28} color={k.fg} /></View>
        <Txt v="display">{money2(x.total)}</Txt>
        <View style={{ flexDirection: 'row', gap: 8 }}><Badge label={x.status === 'paid' ? 'Paid' : 'Pending'} tone={x.status === 'paid' ? 'green' : 'orange'} /><Badge label={x.paymentMode} tone="gray" /><Badge label={x.interState ? 'IGST' : 'CGST + SGST'} tone="blue" /></View>
      </Card></Enter>
      <Enter i={1}><Card style={{ gap: 10 }}>
        <Txt v="label" color={colors.muted}>{x.type === 'sale' ? 'Billed to' : 'Supplier'}</Txt>
        <Txt v="h2">{x.partyName}</Txt>
        <Txt v="small" color={colors.muted}>{x.partyGstin ? `GSTIN ${x.partyGstin} · ${x.partyGstin && !x.interState ? 'B2B intra-state' : 'B2B inter-state'}` : 'Unregistered (B2C)'}</Txt>
      </Card></Enter>
      <Enter i={2}><Card style={{ gap: 12 }}>
        <Txt v="h2">Items</Txt>
        {x.lines.map((l, i) => (
          <View key={i} style={{ gap: 3 }}>
            {i > 0 && <Divider />}
            <Txt v="h3" style={{ marginTop: i ? 8 : 0 }}>{l.name}</Txt>
            <Row label={`${l.qty} × ${money2(l.rate)} · HSN ${l.hsn}`} value={money2(l.taxable)} />
            <Txt v="small" color={colors.muted}>GST {l.gstRate}%: {l.igst ? `IGST ${money2(l.igst)}` : `CGST ${money2(l.cgst)} + SGST ${money2(l.sgst)}`}</Txt>
          </View>
        ))}
      </Card></Enter>
      <Enter i={3}><Card style={{ gap: 8, backgroundColor: colors.yellowSoft }}>
        <Row label="Taxable value" value={money2(x.taxable)} />
        {x.igst ? <Row label="IGST" value={money2(x.igst)} /> : <><Row label="CGST" value={money2(x.cgst)} /><Row label="SGST" value={money2(x.sgst)} /></>}
        <Divider /><Row label="Invoice total" value={money2(x.total)} bold />
      </Card></Enter>
      <Button title="Done" onPress={() => (router.canGoBack() ? router.back() : router.replace('/transactions'))} kind="dark" />
    </Screen>
  );
}
