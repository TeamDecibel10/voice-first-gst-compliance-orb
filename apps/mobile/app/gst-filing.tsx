import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { Badge, Button, Card, Chip, Divider, Enter, Header, Icon, Press, Row, Screen, Section, Txt, success } from '@/components/ui';
import { SpeakPill } from '@/components/BoloOrb';
import { colors, radius } from '@/theme';
import { useData } from '@/store/Data';
import { compositionSummary, filingFor, gstSummary, periodsInDb, quarterLabel, quarterOf, quarterShort, quartersInDb } from '@/lib/calc';
import { validateGstin } from '@/lib/gstin';
import { useVoicePrefill } from '@/lib/useVoicePrefill';
import { aiCaps, tts } from '@/lib/ai';
import { playWav } from '@/lib/speak';
import { dateLabel, money, money2, monthLong, monthShort } from '@/lib/format';
import type { Intent } from '@/types';

type RT = 'GSTR-1' | 'GSTR-3B' | 'CMP-08';

export default function GstFiling() {
  const p = useLocalSearchParams<{ type?: string; period?: string; confirm?: string }>();
  const router = useRouter();
  const { db, stats, fileReturn } = useData();
  const isComp = stats.isComposition;
  const periods = useMemo(() => periodsInDb(db).reverse(), [db]);
  const quarters = useMemo(() => quartersInDb(db).reverse(), [db]);
  const initType: RT | null = p.type === 'GSTR-1' || p.type === 'GSTR-3B' || p.type === 'CMP-08' ? p.type : (isComp ? 'CMP-08' : null);
  const [type, setType] = useState<RT | null>(initType);
  const [period, setPeriod] = useState(p.period ?? (initType === 'CMP-08' ? stats.quarterKey : stats.monthKey));
  const [step, setStep] = useState<0 | 1 | 2>(p.type ? 1 : 0);
  const [agree, setAgree] = useState(false);
  const [done, setDone] = useState<null | { arn: string; on: string }>(null);
  const [autoConfirm, setAutoConfirm] = useState(p.confirm === '1');
  const [note, setNote] = useState('');

  const isCmp = type === 'CMP-08';
  const effPeriod = isCmp && !period.includes('-Q') ? stats.quarterKey : !isCmp && period.includes('-Q') ? stats.monthKey : period;
  const periodLabel = isCmp ? quarterLabel(effPeriod) : monthLong(effPeriod);
  const s = gstSummary(db, isCmp ? stats.monthKey : effPeriod);
  const cs = compositionSummary(db, isCmp ? effPeriod : stats.quarterKey);
  const existing = type ? filingFor(db, type, effPeriod) : null;
  const sales = isCmp
    ? db.sales.filter((x) => quarterOf(x.date) === effPeriod)
    : db.sales.filter((x) => x.date.startsWith(effPeriod));

  const checks = useMemo(() => {
    if (isCmp) {
      return [
        { ok: cs.count > 0, label: cs.count ? `${cs.count} outward bills in ${quarterLabel(effPeriod)}` : 'No sales recorded — this would be a NIL CMP-08' },
        { ok: cs.interStateCount === 0, label: cs.interStateCount ? `${cs.interStateCount} inter-state sales found in this quarter (not permitted under Composition)` : 'All outward supplies are intra-state' },
        { ok: true, label: `Flat ${cs.rate}% composition rate applied (ITC ₹0)` },
        { ok: !!db.business.gstin, label: db.business.gstin ? `Filing as ${db.business.gstin}` : 'Link your GSTIN in Profile to file' },
      ];
    }
    const b2b = sales.filter((x) => x.partyGstin);
    const badG = b2b.filter((x) => !validateGstin(x.partyGstin!).valid);
    const noHsn = sales.flatMap((x) => x.lines).filter((l) => !l.hsn || l.hsn === '0000');
    return [
      { ok: sales.length > 0, label: sales.length ? `${sales.length} sales invoices in ${monthLong(effPeriod)}` : 'No sales recorded — this would be a NIL return' },
      { ok: badG.length === 0, label: badG.length ? `${badG.length} B2B invoices have an invalid customer GSTIN` : 'All B2B customer GSTINs are valid' },
      { ok: noHsn.length === 0, label: noHsn.length ? `${noHsn.length} lines are missing an HSN code` : 'HSN codes present on every line' },
      { ok: !!db.business.gstin, label: db.business.gstin ? `Filing as ${db.business.gstin}` : 'Link your GSTIN in Profile to file' },
    ];
  }, [sales, db.business.gstin, effPeriod, isCmp, cs]);
  const blocked = !db.business.gstin;

  const hsn = useMemo(() => {
    const m = new Map<string, { hsn: string; qty: number; taxable: number; tax: number }>();
    for (const t of sales) for (const l of t.lines) { const c = m.get(l.hsn) ?? { hsn: l.hsn, qty: 0, taxable: 0, tax: 0 }; c.qty += l.qty; c.taxable += l.taxable; c.tax += l.cgst + l.sgst + l.igst; m.set(l.hsn, c); }
    return [...m.values()].sort((a, b) => b.taxable - a.taxable);
  }, [sales]);
  const b2b = sales.filter((x) => x.partyGstin);

  const file = () => {
    if (!type) return;
    const rec = fileReturn(type, effPeriod); success(); setDone({ arn: rec.arn!, on: rec.filedOn! });
  };

  useVoicePrefill(['gst_file'], (i: Intent) => {
    const g = i.gst; if (!g) return;
    setNote(`🎙 ${i.reply}`);
    if (g.returnType) { setType(g.returnType); setStep(1); }
    if (g.period) setPeriod(g.period);
    if (g.confirm) { setAutoConfirm(true); }
  });
  // "confirm" spoken on the review step files immediately once declaration is implied.
  React.useEffect(() => { if (autoConfirm && type && step >= 1 && !done && !blocked && !(existing?.status === 'filed')) { setAutoConfirm(false); setAgree(true); file(); } }, [autoConfirm, type, step]);

  const summaryText = type === 'CMP-08'
    ? `CMP-08 for ${periodLabel}: turnover ${money(cs.turnover)}, flat ${cs.rate} percent tax ${money(cs.netPayable)} payable in cash, no ITC.`
    : type === 'GSTR-1'
      ? `GSTR-1 for ${periodLabel}: ${sales.length} invoices, taxable value ${money(s.outward.taxable)}, ${s.outward.b2bCount} business and ${s.outward.b2cCount} consumer invoices.`
      : `GSTR-3B for ${periodLabel}: output tax ${money(s.outputTax)}, input credit ${money(s.itcTotal)}, net payable in cash ${money(s.netPayable)}.`;
  const readAloud = async () => { try { const r = await tts(summaryText); await playWav(r.audio); } catch {} };

  if (done) {
    return (
      <Screen header={<Header title="Return filed" back={false} />}>
        <Animated.View entering={ZoomIn.springify().damping(12)} style={{ alignItems: 'center', gap: 14, paddingTop: 24 }}>
          <View style={{ width: 110, height: 110, borderRadius: 55, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' }}><Icon name="checkmark" size={64} color="#fff" /></View>
          <Txt v="title">{type} filed!</Txt>
          <Txt v="body" color={colors.muted} style={{ textAlign: 'center' }}>{periodLabel} return recorded on {dateLabel(done.on)}.</Txt>
        </Animated.View>
        <Animated.View entering={FadeIn.delay(300)}><Card style={{ gap: 8 }}>
          <Row label="Acknowledgement (ARN)" value={done.arn} bold /><Row label="Return" value={`${type} · ${periodLabel}`} />
          {(type === 'GSTR-3B' || type === 'CMP-08') && <Row label="Tax paid in cash" value={money2(type === 'CMP-08' ? cs.netPayable : s.netPayable)} />}
          <Txt v="tiny" color={colors.muted}>Prototype: this is a simulated filing — nothing is transmitted to the GST portal.</Txt>
        </Card></Animated.View>
        <Button title="Back to GST" onPress={() => router.replace('/(tabs)/gst')} />
      </Screen>
    );
  }

  return (
    <Screen bottomPad={60} header={<Header title="File GST return" subtitle={type ? `${type} · ${periodLabel}` : 'Choose a return'} right={
      <SpeakPill onPress={() => router.push({ pathname: '/voice', params: { ctx: 'form', hint: 'gst filing' } })} />} />}>
      <View style={{ flexDirection: 'row', gap: 6 }}>{['Select', 'Review', 'File'].map((l, i) => (
        <View key={l} style={{ flex: 1, gap: 4 }}><View style={{ height: 5, borderRadius: 3, backgroundColor: i <= step ? colors.green : '#DADCE2' }} /><Txt v="tiny" color={i <= step ? colors.green : colors.faint}>{l}</Txt></View>))}
      </View>
      {note ? <View style={{ backgroundColor: colors.greenSoft, padding: 12, borderRadius: radius.md }}><Txt v="small" color={colors.greenDark}>{note}</Txt></View> : null}

      {step === 0 && (
        <Enter style={{ gap: 14 }}>
          <Txt v="body" color={colors.muted}>{isComp ? 'Say “file CMP-08” or pick your quarter below.' : 'Say “file GSTR-3B for October” or pick below.'}</Txt>
          <Section title="Return" />
          {(isComp ? (['CMP-08'] as const) : (['GSTR-1', 'GSTR-3B'] as const)).map((t) => (
            <Card key={t} onPress={() => { setType(t); setPeriod(t === 'CMP-08' ? stats.quarterKey : stats.monthKey); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 2, borderColor: type === t ? colors.green : 'transparent' }}>
              <Icon name={type === t ? 'radio-button-on' : 'radio-button-off'} size={22} color={type === t ? colors.green : colors.faint} />
              <View style={{ flex: 1 }}><Txt v="h3">{t}</Txt><Txt v="small" color={colors.muted}>{t === 'CMP-08' ? `Composition quarterly statement (${cs.rate}%) · due 18th` : t === 'GSTR-1' ? 'Outward supplies (sales) · due 11th' : 'Summary return & tax payment · due 20th'}</Txt></View>
            </Card>
          ))}
          <Section title="Tax period" />
          {isCmp ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{quarters.slice(0, 6).map((x) => <Chip key={x} label={quarterShort(x)} active={effPeriod === x} onPress={() => setPeriod(x)} />)}</View>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{periods.slice(0, 8).map((x) => <Chip key={x} label={`${monthShort(x)} ${x.slice(2, 4)}`} active={effPeriod === x} onPress={() => setPeriod(x)} />)}</View>
          )}
          <Button title="Review data" disabled={!type} icon="arrow-forward" onPress={() => setStep(1)} />
        </Enter>
      )}

      {step >= 1 && type && (
        <>
          {existing?.status === 'filed' && (
            <Card style={{ backgroundColor: colors.greenSoft, gap: 4 }}><View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Icon name="checkmark-circle" color={colors.green} /><Txt v="h3" color={colors.greenDark}>Already filed on {dateLabel(existing.filedOn!)}</Txt></View><Txt v="small" color={colors.text}>ARN {existing.arn}</Txt></Card>
          )}
          <Enter><Card style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Txt v="h2">{type === 'CMP-08' ? 'CMP-08 summary' : type === 'GSTR-1' ? 'Outward supplies' : 'Tax summary'}</Txt><Badge label={periodLabel} tone="blue" /></View>
            {type === 'CMP-08' ? (
              <>
                <Txt v="label" color={colors.muted}>3. Outward supplies (Composition · {cs.rate}%)</Txt>
                <Row label={`Total turnover · ${cs.count} bills`} value={money2(cs.turnover)} />
                <Row label={`CGST (${cs.rate / 2}%)`} value={money2(cs.cgst)} />
                <Row label={`SGST (${cs.rate / 2}%)`} value={money2(cs.sgst)} />
                <Divider />
                <Row label="Input tax credit (ITC)" value="₹0.00 (Not eligible)" />
                <Row label="Total payable in cash" value={money2(cs.netPayable)} bold color={colors.green} />
              </>
            ) : type === 'GSTR-1' ? (
              <>
                <Row label="B2B invoices (4A)" value={String(s.outward.b2bCount)} /><Row label="B2C invoices (7)" value={String(s.outward.b2cCount)} />
                <Row label="Total taxable value" value={money2(s.outward.taxable)} />
                <Row label="IGST / CGST / SGST" value={`${money(s.outward.igst)} / ${money(s.outward.cgst)} / ${money(s.outward.sgst)}`} />
              </>
            ) : (
              <>
                <Txt v="label" color={colors.muted}>3.1 Outward taxable supplies</Txt>
                <Row label="Taxable value" value={money2(s.outward.taxable)} /><Row label="IGST" value={money2(s.outward.igst)} /><Row label="CGST" value={money2(s.outward.cgst)} /><Row label="SGST" value={money2(s.outward.sgst)} />
                <Divider /><Txt v="label" color={colors.muted}>4 Eligible ITC</Txt>
                <Row label="IGST" value={money2(s.itc.igst)} /><Row label="CGST" value={money2(s.itc.cgst)} /><Row label="SGST" value={money2(s.itc.sgst)} />
                <Divider /><Txt v="label" color={colors.muted}>6.1 Payment of tax (after ITC set-off)</Txt>
                <Row label="Cash: IGST / CGST / SGST" value={`${money(s.cash.igst)} / ${money(s.cash.cgst)} / ${money(s.cash.sgst)}`} />
                <Row label="Total payable in cash" value={money2(s.netPayable)} bold color={colors.green} />
                {s.carryForward > 0 && <Row label="ITC carried forward" value={money2(s.carryForward)} />}
              </>
            )}
            {aiCaps().tts && <Button title="Read summary aloud" icon="volume-high" kind="outline" small onPress={readAloud} />}
          </Card></Enter>

          {type === 'GSTR-1' && (
            <Enter i={1} style={{ gap: 8 }}>
              <Section title={`B2B invoices (${b2b.length})`} />
              <Card style={{ gap: 0, paddingVertical: 4 }}>
                {b2b.slice(0, 8).map((x, i) => <View key={x.id} style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, flexDirection: 'row', gap: 8 }}><View style={{ flex: 1 }}><Txt v="h3" numberOfLines={1}>{x.partyName}</Txt><Txt v="tiny" color={colors.muted}>{x.invoiceNo} · {x.partyGstin}</Txt></View><Txt v="h3">{money(x.total)}</Txt></View>)}
                {!b2b.length && <Txt v="small" color={colors.muted} style={{ padding: 12 }}>No B2B invoices this month.</Txt>}
                {b2b.length > 8 && <Txt v="tiny" color={colors.muted} style={{ padding: 10 }}>+ {b2b.length - 8} more</Txt>}
              </Card>
              <Section title="HSN summary (12)" />
              <Card style={{ gap: 0, paddingVertical: 4 }}>
                {hsn.slice(0, 8).map((h, i) => <View key={h.hsn} style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, flexDirection: 'row' }}><Txt v="h3" style={{ flex: 1 }}>{h.hsn}</Txt><Txt v="small" color={colors.muted} style={{ width: 60 }}>{h.qty} qty</Txt><Txt v="h3" style={{ width: 90, textAlign: 'right' }}>{money(h.taxable)}</Txt></View>)}
              </Card>
            </Enter>
          )}

          <Enter i={2} style={{ gap: 8 }}>
            <Section title="Pre-filing checks" />
            <Card style={{ gap: 10 }}>{checks.map((c) => <View key={c.label} style={{ flexDirection: 'row', gap: 10 }}><Icon name={c.ok ? 'checkmark-circle' : 'warning'} size={18} color={c.ok ? colors.green : colors.orange} /><Txt v="body" style={{ flex: 1 }}>{c.label}</Txt></View>)}</Card>
          </Enter>

          {existing?.status !== 'filed' && (
            <Enter i={3} style={{ gap: 12 }}>
              <Press onPress={() => { setAgree(!agree); setStep(2); }} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                <Icon name={agree ? 'checkbox' : 'square-outline'} size={24} color={agree ? colors.green : colors.faint} />
                <Txt v="small" style={{ flex: 1 }} color={colors.text}>I declare that the information is true and correct to the best of my knowledge. (Or say “confirm and file” to do it by voice.)</Txt>
              </Press>
              <Button title={`File ${type} (simulated)`} icon="send" disabled={!agree || blocked} onPress={file} />
              {blocked && <Txt v="tiny" color={colors.red}>Link a GSTIN to enable filing.</Txt>}
              <Button title="Back" kind="ghost" onPress={() => { setStep(0); setAgree(false); }} />
            </Enter>
          )}
        </>
      )}
    </Screen>
  );
}
