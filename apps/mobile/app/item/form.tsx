import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Chip, Enter, Field, Header, Icon, Press, Screen, Txt, success } from '@/components/ui';
import { SpeakPill } from '@/components/BoloOrb';
import { colors, radius } from '@/theme';
import { useData } from '@/store/Data';
import { useVoicePrefill } from '@/lib/useVoicePrefill';
import type { Intent } from '@/types';

const RATES = [0, 5, 18, 28, 40];

export default function ItemForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { db, saveItem } = useData();
  const ex = db.items.find((i) => i.id === id);
  const [name, setName] = useState(ex?.name ?? '');
  const [category, setCategory] = useState(ex?.category ?? '');
  const [hsn, setHsn] = useState(ex?.hsn ?? '');
  const [gst, setGst] = useState(ex?.gstRate ?? 18);
  const [unit, setUnit] = useState(ex?.unit ?? 'pcs');
  const [cost, setCost] = useState(ex ? String(ex.costPrice) : '');
  const [sell, setSell] = useState(ex ? String(ex.sellPrice) : '');
  const [stock, setStock] = useState(ex ? String(ex.stock) : '');
  const [reorder, setReorder] = useState(ex ? String(ex.reorderLevel) : '5');
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const cats = Array.from(new Set(db.items.map((i) => i.category))).sort();

  useVoicePrefill(['add_item'], (i: Intent) => {
    const it = i.item; if (!it) return;
    setNote(`🎙 ${i.reply}`);
    if (it.name) setName(it.name); if (it.category) setCategory(it.category); if (it.hsn) setHsn(it.hsn);
    if (it.gstRate != null) setGst(it.gstRate); if (it.unit) setUnit(it.unit);
    if (it.costPrice != null) setCost(String(it.costPrice)); if (it.sellPrice != null) setSell(String(it.sellPrice)); if (it.stock != null) setStock(String(it.stock));
  });

  const num = (s: string) => (s === '' ? NaN : Number(s));
  const save = () => {
    if (!name.trim()) return setErr('Item name is required');
    if (!Number.isFinite(num(sell)) || num(sell) < 0) return setErr('Enter a valid selling price');
    if (!Number.isFinite(num(stock)) || num(stock) < 0) return setErr('Enter the current stock quantity');
    if (hsn && !/^\d{4,8}$/.test(hsn)) return setErr('HSN must be 4–8 digits');
    const it = saveItem({ id: ex?.id, name: name.trim(), category: category.trim() || 'General', hsn: hsn || '0000', gstRate: gst, unit: unit.trim() || 'pcs',
      costPrice: Number.isFinite(num(cost)) ? num(cost) : 0, sellPrice: num(sell), stock: num(stock), reorderLevel: Number.isFinite(num(reorder)) ? num(reorder) : 0, supplierId: ex?.supplierId });
    success();
    router.canGoBack() ? router.back() : router.replace('/inventory');
    if (!ex) setTimeout(() => router.push({ pathname: '/item/[id]', params: { id: it.id } }), 50);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Screen bottomPad={40} header={<Header title={ex ? 'Edit item' : 'Add item'} subtitle="Speak the details or fill the form" right={
        <SpeakPill onPress={() => router.push({ pathname: '/voice', params: { ctx: 'form', hint: 'item' } })} />} />}>
        {note ? <View style={{ backgroundColor: colors.greenSoft, padding: 12, borderRadius: radius.md }}><Txt v="small" color={colors.greenDark}>{note}</Txt></View> : null}
        <Enter style={{ gap: 14 }}>
          <Field label="Item name" value={name} onChangeText={setName} placeholder="e.g. Anker 20W Fast Charger" />
          <View style={{ gap: 8 }}>
            <Field label="Category" value={category} onChangeText={setCategory} placeholder="e.g. Mobile Accessories" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{cats.slice(0, 8).map((c) => <Chip key={c} label={c} active={category === c} onPress={() => setCategory(c)} />)}</View>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Field style={{ flex: 1.4 }} label="HSN code" value={hsn} onChangeText={(t) => setHsn(t.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={8} placeholder="85183000" />
            <Field style={{ flex: 1 }} label="Unit" value={unit} onChangeText={setUnit} placeholder="pcs" />
          </View>
          <View style={{ gap: 8 }}><Txt v="small" color={colors.muted} style={{ fontWeight: '700' }}>GST rate</Txt>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{RATES.map((r) => <Chip key={r} label={`${r}%`} active={gst === r} onPress={() => setGst(r)} />)}</View></View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Field style={{ flex: 1 }} label="Cost (excl. GST)" prefix="₹" value={cost} onChangeText={(t) => setCost(t.replace(/[^\d.]/g, ''))} keyboardType="decimal-pad" />
            <Field style={{ flex: 1 }} label="Selling (incl. GST)" prefix="₹" value={sell} onChangeText={(t) => setSell(t.replace(/[^\d.]/g, ''))} keyboardType="decimal-pad" />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Field style={{ flex: 1 }} label={ex ? 'Stock on hand' : 'Opening stock'} value={stock} onChangeText={(t) => setStock(t.replace(/\D/g, ''))} keyboardType="number-pad" />
            <Field style={{ flex: 1 }} label="Reorder level" value={reorder} onChangeText={(t) => setReorder(t.replace(/\D/g, ''))} keyboardType="number-pad" />
          </View>
        </Enter>
        {err ? <View style={{ flexDirection: 'row', gap: 8, backgroundColor: colors.redSoft, padding: 12, borderRadius: radius.md }}><Icon name="alert-circle" size={18} color={colors.red} /><Txt v="small" color={colors.red} style={{ flex: 1, fontWeight: '700' }}>{err}</Txt></View> : null}
        <Button title={ex ? 'Save changes' : 'Add to inventory'} icon="checkmark-circle" onPress={save} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
