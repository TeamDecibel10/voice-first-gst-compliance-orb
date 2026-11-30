import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, Chip, Divider, Enter, Field, Header, Icon, Press, Row, Screen, Segmented, Txt, success } from '@/components/ui';
import { SpeakPill } from '@/components/BoloOrb';
import { ItemPicker } from '@/components/ItemPicker';
import { colors, radius } from '@/theme';
import { useData } from '@/store/Data';
import { useVoicePrefill } from '@/lib/useVoicePrefill';
import { buildLine, totalsOf } from '@/lib/calc';
import { validateGstin } from '@/lib/gstin';
import { findItem } from '@/lib/match';
import { money, money2, r2 } from '@/lib/format';
import { aiCaps, readBill } from '@/lib/ai';
import type { Intent, Item } from '@/types';

type Type = 'sale' | 'purchase' | 'expense';
interface Line { itemId: string; qty: string; rate: string }
const MODES = ['Cash', 'UPI', 'Card', 'Bank Transfer', 'Credit'];
const CATS = ['Rent', 'Salaries', 'Electricity', 'Internet', 'Marketing', 'Transport', 'Repairs & Maintenance', 'Miscellaneous'];

export default function NewTxn() {
  const params = useLocalSearchParams<{ type?: string; itemId?: string }>();
  const router = useRouter();
  const { db, today, addTxn, addExpense } = useData();
  const [type, setType] = useState<Type>((['sale', 'purchase', 'expense'].includes(params.type ?? '') ? params.type : 'sale') as Type);
  const [party, setParty] = useState('');
  const [gstin, setGstin] = useState('');
  const [date, setDate] = useState(today);
  const [lines, setLines] = useState<Line[]>(() => {
    const it = db.items.find((i) => i.id === params.itemId);
    return it ? [{ itemId: it.id, qty: '1', rate: String(params.type === 'purchase' ? it.costPrice : it.sellPrice) }] : [];
  });
  const [mode, setMode] = useState('UPI');
  const [pending, setPending] = useState(false);
  const [picker, setPicker] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [voiceNote, setVoiceNote] = useState('');
  const [scanning, setScanning] = useState(false);
  // expense
  const [cat, setCat] = useState('Miscellaneous');
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [gstRate, setGstRate] = useState(0);
  const [vendor, setVendor] = useState('');

  const defaultRate = (it: Item, t: Type) => String(t === 'purchase' ? it.costPrice : it.sellPrice);

  useVoicePrefill(['add_sale', 'add_purchase', 'add_expense'], (i: Intent) => {
    setErr('');
    setVoiceNote(`🎙 ${i.reply}`);
    if (i.intent === 'add_expense' && i.expense) {
      setType('expense'); setCat(CATS.includes(i.expense.category) ? i.expense.category : 'Miscellaneous');
      setDesc(i.expense.description || ''); setAmount(i.expense.amount ? String(i.expense.amount) : ''); setVendor(i.expense.vendor ?? '');
      if (i.paymentMode) setMode(i.paymentMode);
      return;
    }
    const t: Type = i.intent === 'add_purchase' ? 'purchase' : 'sale';
    setType(t);
    if (i.party) setParty(i.party);
    if (i.paymentMode) setMode(i.paymentMode);
    const next: Line[] = [];
    for (const l of i.lines ?? []) {
      const it = findItem(l.item, db.items);
      if (it) next.push({ itemId: it.id, qty: String(l.qty || 1), rate: l.rate ? String(l.rate) : defaultRate(it, t) });
    }
    if (next.length) setLines(next);
  });

  const picked = lines.map((l) => db.items.find((i) => i.id === l.itemId));
  const validG = gstin ? validateGstin(gstin) : null;
  const businessCode = db.business.stateCode || '29';
  const knownParty = db.parties.find((p) => p.name.toLowerCase() === party.trim().toLowerCase());
  const effGstin = validG?.valid ? gstin.trim().toUpperCase() : knownParty?.gstin ?? '';
  const interState = effGstin ? effGstin.slice(0, 2) !== businessCode : false;

  const isCompSale = db.business.gstScheme === 'composition' && type === 'sale';
  const calc = useMemo(() => {
    const built = lines.map((l, i) => {
      const it = picked[i]; const qty = Number(l.qty) || 0; const rate = Number(l.rate) || 0;
      if (!it) return null;
      if (isCompSale) return buildLine({ ...it, gstRate: 0 }, qty, rate, false);
      const r = type === 'sale' ? r2(rate / (1 + it.gstRate / 100)) : rate;
      return buildLine(it, qty, r, interState);
    }).filter(Boolean) as ReturnType<typeof buildLine>[];
    return totalsOf(built);
  }, [lines, interState, type, db.items, isCompSale]);

  const suggestions = party.length >= 1 && !knownParty ? db.parties.filter((p) => p.type === (type === 'sale' ? 'customer' : 'supplier') && p.name.toLowerCase().includes(party.toLowerCase())).slice(0, 4) : [];
  const expAmount = Number(amount) || 0;
  const expGst = r2(expAmount - expAmount / (1 + gstRate / 100));

  const save = () => {
    setErr('');
    try {
      if (type === 'expense') {
        if (!expAmount) throw new Error('Enter the expense amount');
        const e = addExpense({ date, category: cat, description: desc.trim() || cat, amount: expAmount, gstAmount: expGst, paymentMode: mode, vendor: vendor.trim() || undefined });
        success(); router.replace({ pathname: '/txn/[id]', params: { id: e.id, kind: 'expense' } });
        return;
      }
      if (gstin && !validG?.valid) throw new Error(`GSTIN: ${validG?.error}`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Date must be YYYY-MM-DD');
      const ls = lines.map((l) => ({ itemId: l.itemId, qty: Number(l.qty), rate: Number(l.rate) }));
      if (!ls.length) throw new Error('Add at least one item');
      if (ls.some((l) => !l.qty || l.qty <= 0 || !Number.isFinite(l.rate) || l.rate < 0)) throw new Error('Check quantity and rate on every line');
      const t = addTxn({ type, date, partyName: party, partyGstin: effGstin || undefined, interState, lines: ls, paymentMode: mode, status: pending ? 'pending' : 'paid' });
      success(); router.replace({ pathname: '/txn/[id]', params: { id: t.id, kind: type } });
    } catch (e: any) { setErr(e.message); }
  };

  const scan = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, base64: true });
      if (r.canceled) return;
      const a = r.assets[0];
      const b64 = a.base64 ?? (await FileSystem.readAsStringAsync(a.uri, { encoding: FileSystem.EncodingType.Base64 }));
      setScanning(true);
      const bill = await readBill(b64, a.mimeType ?? 'image/jpeg');
      if (bill.supplier) setParty(bill.supplier); if (bill.gstin) setGstin(bill.gstin); if (bill.date) setDate(bill.date);
      const next: Line[] = [];
      for (const l of bill.lines ?? []) { const it = findItem(l.item, db.items); if (it) next.push({ itemId: it.id, qty: String(l.qty), rate: String(l.rate) }); }
      if (next.length) setLines(next);
      setVoiceNote(`📷 Bill read: ${next.length} of ${(bill.lines ?? []).length} lines matched your inventory. Please review.`);
    } catch (e: any) { setErr(e.message || 'Could not read the bill'); } finally { setScanning(false); }
  };

  const title = type === 'sale' ? 'New sale' : type === 'purchase' ? 'New purchase' : 'New expense';
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Screen header={<Header title={title} subtitle="Speak it or type it — review, then save" right={
        <SpeakPill onPress={() => router.push({ pathname: '/voice', params: { ctx: 'form', hint: type } })} />} />} bottomPad={130}>
        <Segmented value={type} onChange={(t) => { setType(t); setErr(''); setLines([]); }} options={[{ label: 'Sale', value: 'sale' }, { label: 'Purchase', value: 'purchase' }, { label: 'Expense', value: 'expense' }]} />
        {voiceNote ? <Enter><View style={{ backgroundColor: colors.greenSoft, padding: 12, borderRadius: 12 }}><Txt v="small" color={colors.greenDark}>{voiceNote}</Txt></View></Enter> : null}
        {isCompSale && (
          <View style={{ backgroundColor: colors.blueSoft, padding: 12, borderRadius: radius.md, flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Icon name="information-circle" size={18} color={colors.blue} />
            <Txt v="small" color={colors.blue} style={{ flex: 1, fontWeight: '600' }}>Composition mode: issued as a Bill of Supply (0% GST charged to customer; intra-state only).</Txt>
          </View>
        )}

        {type === 'expense' ? (
          <Enter style={{ gap: 14 }}>
            <View style={{ gap: 8 }}><Txt v="small" color={colors.muted} style={{ fontWeight: '700' }}>Category</Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{CATS.map((c) => <Chip key={c} label={c} active={cat === c} onPress={() => setCat(c)} />)}</View></View>
            <Field label="Amount paid (incl. GST)" prefix="₹" value={amount} onChangeText={(t) => setAmount(t.replace(/[^\d.]/g, ''))} keyboardType="decimal-pad" placeholder="0" />
            <View style={{ gap: 8 }}><Txt v="small" color={colors.muted} style={{ fontWeight: '700' }}>GST included in bill</Txt>
              <View style={{ flexDirection: 'row', gap: 8 }}>{[0, 5, 18, 28].map((g) => <Chip key={g} label={g ? `${g}%` : 'None'} active={gstRate === g} onPress={() => setGstRate(g)} />)}</View>
              {gstRate > 0 && <Txt v="tiny" color={colors.muted}>GST {money2(expGst)} will be counted as input tax credit.</Txt>}</View>
            <Field label="Description" value={desc} onChangeText={setDesc} placeholder="e.g. Shop rent for December" />
            <Field label="Vendor (optional)" value={vendor} onChangeText={setVendor} placeholder="Paid to" />
          </Enter>
        ) : (
          <>
            <Enter style={{ gap: 14 }}>
              <Field label={type === 'sale' ? 'Customer' : 'Supplier'} value={party} onChangeText={setParty} placeholder={type === 'sale' ? 'Walk-in customer' : 'Supplier name'} />
              {suggestions.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{suggestions.map((p) => <Chip key={p.id} label={p.name} onPress={() => { setParty(p.name); setGstin(p.gstin ?? ''); }} />)}</View>}
              <Field label="Party GSTIN (optional)" value={gstin} onChangeText={(t) => setGstin(t.toUpperCase())} maxLength={15} autoCapitalize="characters" placeholder="Required for B2B invoices"
                error={gstin.length === 15 && !validG?.valid ? validG?.error : undefined} />
              {effGstin ? <Txt v="tiny" color={colors.muted}>{!gstin ? `Using saved GSTIN ${effGstin}. ` : ''}{interState ? 'Inter-state supply → IGST' : 'Intra-state supply → CGST + SGST'}</Txt> : null}
              <Field label="Date" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
            </Enter>

            <Enter i={1} style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Txt v="h2">Items</Txt>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {type === 'purchase' && aiCaps().vision && <Button title="Scan bill" icon="camera" kind="outline" small loading={scanning} onPress={scan} />}
                  <Button title="Add" icon="add" kind="dark" small onPress={() => setPicker(lines.length)} />
                </View>
              </View>
              {lines.length === 0 && <Card style={{ alignItems: 'center', gap: 6, padding: 24 }}><Icon name="cube-outline" size={30} color={colors.faint} /><Txt v="small" color={colors.muted} style={{ textAlign: 'center' }}>No items yet. Tap Add, or tap Speak and say{'\n'}“{type === 'sale' ? 'sold 2 boAt Airdopes on UPI' : 'bought 10 USB-C cables from Chandni'}”.</Txt></Card>}
              {lines.map((l, i) => {
                const it = picked[i]; if (!it) return null;
                const ln = buildLine(it, Number(l.qty) || 0, type === 'sale' ? r2((Number(l.rate) || 0) / (1 + it.gstRate / 100)) : Number(l.rate) || 0, interState);
                return (
                  <Card key={i} style={{ gap: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Press onPress={() => setPicker(i)} style={{ flex: 1 }}><Txt v="h3" numberOfLines={2}>{it.name}</Txt><Txt v="tiny" color={colors.muted}>{type === 'sale' ? `In stock: ${it.stock}` : `Current stock: ${it.stock}`} · GST {it.gstRate}%</Txt></Press>
                      <Press onPress={() => setLines(lines.filter((_, k) => k !== i))} hitSlop={10}><Icon name="trash-outline" size={20} color={colors.red} /></Press>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <Field style={{ flex: 1 }} label="Qty" value={l.qty} keyboardType="number-pad" onChangeText={(t) => setLines(lines.map((x, k) => (k === i ? { ...x, qty: t.replace(/\D/g, '') } : x)))} />
                      <Field style={{ flex: 1.6 }} label={type === 'sale' ? 'Price (incl. GST)' : 'Rate (excl. GST)'} prefix="₹" value={l.rate} keyboardType="decimal-pad" onChangeText={(t) => setLines(lines.map((x, k) => (k === i ? { ...x, rate: t.replace(/[^\d.]/g, '') } : x)))} />
                    </View>
                    <Txt v="small" color={colors.muted} style={{ textAlign: 'right' }}>Line total {money2(r2(ln.taxable + ln.cgst + ln.sgst + ln.igst))}</Txt>
                  </Card>
                );
              })}
            </Enter>

            <Enter i={2} style={{ gap: 14 }}>
              <View style={{ gap: 8 }}><Txt v="small" color={colors.muted} style={{ fontWeight: '700' }}>Payment</Txt>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{MODES.map((m) => <Chip key={m} label={m} active={mode === m} onPress={() => { setMode(m); setPending(m === 'Credit'); }} />)}</View></View>
              <Press onPress={() => setPending(!pending)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Icon name={pending ? 'checkbox' : 'square-outline'} size={24} color={pending ? colors.green : colors.faint} />
                <Txt v="body" style={{ fontWeight: '600' }}>{type === 'sale' ? 'Payment pending (receivable)' : 'Payment pending (payable)'}</Txt>
              </Press>
            </Enter>

            <Card style={{ gap: 8, backgroundColor: colors.yellowSoft }}>
              <Row label="Taxable value" value={money2(calc.taxable)} />
              {interState ? <Row label="IGST" value={money2(calc.igst)} /> : <><Row label="CGST" value={money2(calc.cgst)} /><Row label="SGST" value={money2(calc.sgst)} /></>}
              <Divider /><Row label="Total" value={money2(calc.total)} bold />
            </Card>
          </>
        )}

        {err ? <View style={{ flexDirection: 'row', gap: 8, backgroundColor: colors.redSoft, padding: 12, borderRadius: radius.md }}><Icon name="alert-circle" size={18} color={colors.red} /><Txt v="small" color={colors.red} style={{ flex: 1, fontWeight: '700' }}>{err}</Txt></View> : null}
        <Button title={type === 'expense' ? `Save expense ${expAmount ? money(expAmount) : ''}` : `Confirm ${type} ${calc.total ? money(calc.total) : ''}`} icon="checkmark-circle" onPress={save} />
      </Screen>
      {picker !== null && (
        <ItemPicker items={db.items} hideOut={type === 'sale'} onClose={() => setPicker(null)} onPick={(it) => {
          const idx = picker; setPicker(null);
          setLines((ls) => (idx < ls.length ? ls.map((x, k) => (k === idx ? { ...x, itemId: it.id, rate: defaultRate(it, type) } : x)) : [...ls, { itemId: it.id, qty: '1', rate: defaultRate(it, type) }]));
        }} />
      )}
    </KeyboardAvoidingView>
  );
}
