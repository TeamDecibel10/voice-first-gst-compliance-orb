import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge, Button, Card, Chip, Divider, Enter, Icon, Press, Row, Screen, Section, Txt } from '@/components/ui';
import { BoloMiniOrb } from '@/components/BoloOrb';
import { colors, radius } from '@/theme';
import { useData } from '@/store/Data';
import { compositionSummary, filingFor, gstSummary, periodsInDb, quarterLabel, quarterShort, quartersInDb } from '@/lib/calc';
import { dateLabel, money, money2, monthLong, monthShort, relativeDay } from '@/lib/format';
import { localInterpret } from '@/lib/localIntent';

const FAQS = ['What is GSTR-3B?', 'What is ITC?', 'What are the filing due dates?', 'What is composition scheme?', 'CGST SGST IGST difference', 'What is HSN code?'];

export default function Gst() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { db, stats, today } = useData();
  const isComp = stats.isComposition;
  const periods = useMemo(() => periodsInDb(db).reverse(), [db]);
  const quarters = useMemo(() => quartersInDb(db).reverse(), [db]);
  const [p, setP] = useState(stats.monthKey);
  const [q, setQ] = useState(stats.quarterKey);
  const [faq, setFaq] = useState<{ q: string; a: string } | null>(null);

  const s = gstSummary(db, p);
  const cs = compositionSummary(db, q);
  const returns = isComp
    ? [filingFor(db, 'CMP-08', q)]
    : (['GSTR-1', 'GSTR-3B'] as const).map((t) => filingFor(db, t, p));
  const history = [...db.gstFilings]
    .filter((f) => f.status === 'filed' && (isComp ? f.type === 'CMP-08' : f.type !== 'CMP-08'))
    .sort((a, b) => (b.filedOn ?? '').localeCompare(a.filedOn ?? ''))
    .slice(0, 6);

  return (
    <Screen pad={false} bottomPad={150} header={
      <View style={{ backgroundColor: colors.navy, paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 14, gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <Txt v="title" color="#fff">GST</Txt>
          <Press onPress={() => router.push('/profile')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 12, height: 32, borderRadius: 16 }}>
            <Icon name="swap-horizontal" size={14} color={colors.greenBright} />
            <Txt v="tiny" color="#fff">{isComp ? `Composition (${stats.compositionRate}%)` : 'Regular (Monthly)'}</Txt>
          </Press>
        </View>
        <Txt v="small" color={colors.slate} numberOfLines={1}>GSTIN {db.business.gstin || 'not linked'} · {db.business.state || '—'} · Tap pill to switch scheme</Txt>
      </View>}>
      <View style={{ padding: 16, gap: 16 }}>
        {isComp ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {quarters.slice(0, 6).map((x) => <Chip key={x} label={quarterShort(x)} active={q === x} onPress={() => setQ(x)} />)}
          </View>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {periods.slice(0, 6).map((x) => <Chip key={x} label={`${monthShort(x)} ${x.slice(2, 4)}`} active={p === x} onPress={() => setP(x)} />)}
          </View>
        )}

        <Enter>
          {isComp ? (
            <Card style={{ gap: 12, backgroundColor: colors.green, borderColor: colors.green }}>
              <Txt v="small" color="rgba(255,255,255,0.85)">{quarterLabel(q)} · CMP-08 tax ({cs.rate}% flat)</Txt>
              <Txt v="display" color="#fff">{money(cs.netPayable)}</Txt>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1, minWidth: 0, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 12, padding: 10 }}><Txt v="tiny" color="rgba(255,255,255,0.78)" numberOfLines={1}>Turnover</Txt><Txt v="h3" color="#fff" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{money(cs.turnover)}</Txt></View>
                <View style={{ flex: 1, minWidth: 0, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 12, padding: 10 }}><Txt v="tiny" color="rgba(255,255,255,0.78)" numberOfLines={1}>ITC</Txt><Txt v="h3" color="#fff" numberOfLines={1}>₹0 (N/A)</Txt></View>
                <View style={{ flex: 1, minWidth: 0, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 12, padding: 10 }}><Txt v="tiny" color="rgba(255,255,255,0.78)" numberOfLines={1}>Bills</Txt><Txt v="h3" color="#fff" numberOfLines={1}>{cs.count}</Txt></View>
              </View>
            </Card>
          ) : (
            <Card style={{ gap: 12, backgroundColor: colors.green, borderColor: colors.green }}>
              <Txt v="small" color="rgba(255,255,255,0.85)">{monthLong(p)} · net GST to pay in cash</Txt>
              <Txt v="display" color="#fff">{money(s.netPayable)}</Txt>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1, minWidth: 0, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 12, padding: 10 }}><Txt v="tiny" color="rgba(255,255,255,0.78)" numberOfLines={1}>Output tax</Txt><Txt v="h3" color="#fff" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{money(s.outputTax)}</Txt></View>
                <View style={{ flex: 1, minWidth: 0, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 12, padding: 10 }}><Txt v="tiny" color="rgba(255,255,255,0.78)" numberOfLines={1}>ITC avail.</Txt><Txt v="h3" color="#fff" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{money(s.itcTotal)}</Txt></View>
                <View style={{ flex: 1, minWidth: 0, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 12, padding: 10 }}><Txt v="tiny" color="rgba(255,255,255,0.78)" numberOfLines={1}>Carry-fwd</Txt><Txt v="h3" color="#fff" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{money(s.carryForward)}</Txt></View>
              </View>
            </Card>
          )}
        </Enter>

        <Enter i={1} style={{ gap: 10 }}>
          <Section title="Returns" />
          {returns.map((r) => {
            const overdue = r.status === 'pending' && r.dueDate < today;
            const periodText = r.type === 'CMP-08' ? quarterLabel(r.period) : monthLong(r.period);
            return (
              <Card key={r.id} style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: r.status === 'filed' ? colors.greenSoft : colors.navySoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={r.status === 'filed' ? 'checkmark-done' : 'time'} size={22} color={r.status === 'filed' ? colors.green : colors.navy} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Txt v="h3">{r.type} · {periodText}</Txt>
                    <Txt v="small" color={colors.muted}>{r.status === 'filed' ? `Filed ${dateLabel(r.filedOn!)} · ARN ${r.arn}` : `Due ${dateLabel(r.dueDate)} · ${relativeDay(r.dueDate, today)}`}</Txt>
                  </View>
                  <Badge label={r.status === 'filed' ? 'Filed' : overdue ? 'Overdue' : 'Pending'} tone={r.status === 'filed' ? 'green' : overdue ? 'red' : 'orange'} />
                </View>
                {r.status === 'pending' && (
                  <Press onPress={() => router.push({ pathname: '/gst-filing', params: { type: r.type, period: r.period } })}
                    style={{ height: 42, borderRadius: radius.lg, backgroundColor: colors.green, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 14 }}>
                    <BoloMiniOrb size={22} />
                    <Txt v="small" color="#fff" style={{ fontWeight: '700' }}>File {r.type} by voice or form</Txt>
                  </Press>
                )}
                {r.status === 'filed' && <Button title="View summary" kind="outline" small onPress={() => router.push({ pathname: '/gst-filing', params: { type: r.type, period: r.period } })} />}
              </Card>
            );
          })}
        </Enter>

        <Enter i={2}>
          {isComp ? (
            <Card style={{ gap: 10 }}>
              <Txt v="h2">Composition tax breakdown</Txt>
              <Row label={`Outward turnover · ${cs.count} bills`} value={money2(cs.turnover)} />
              <Row label={`CGST (${cs.rate / 2}%)`} value={money2(cs.cgst)} />
              <Row label={`SGST (${cs.rate / 2}%)`} value={money2(cs.sgst)} />
              <Divider />
              <Row label="Input tax credit (ITC)" value="₹0.00 (Not eligible)" />
              <Row label="Net payable in cash" value={money2(cs.netPayable)} bold />
            </Card>
          ) : (
            <Card style={{ gap: 10 }}>
              <Txt v="h2">Output tax (sales)</Txt>
              <Row label={`Taxable value · ${s.outward.count} invoices`} value={money2(s.outward.taxable)} />
              <Row label="CGST" value={money2(s.outward.cgst)} /><Row label="SGST" value={money2(s.outward.sgst)} /><Row label="IGST" value={money2(s.outward.igst)} />
              <Divider />
              <Txt v="h2">Input tax credit</Txt>
              <Row label="From purchases" value={money2(s.itc.fromPurchases)} /><Row label="From expenses" value={money2(s.itc.fromExpenses)} />
              <Row label="Total ITC" value={money2(s.itcTotal)} bold />
            </Card>
          )}
        </Enter>

        <Enter i={3} style={{ gap: 10 }}>
          <Section title="Ask about GST" action="Ask by voice" onAction={() => router.push('/voice')} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {FAQS.map((fq) => <Chip key={fq} label={fq} active={faq?.q === fq} onPress={() => setFaq({ q: fq, a: localInterpret(fq, db, stats).reply })} />)}
          </View>
          {faq && <Animated.View entering={FadeInDown.duration(300)}><Card style={{ backgroundColor: colors.greenSoft, gap: 4 }}><Txt v="h3" color={colors.greenDark}>{faq.q}</Txt><Txt v="body" color={colors.text}>{faq.a}</Txt></Card></Animated.View>}
        </Enter>

        <Enter i={4} style={{ gap: 10 }}>
          <Section title="Filing history" />
          <Card style={{ paddingVertical: 4 }}>
            {history.map((f, i) => (
              <Press key={f.id} onPress={() => router.push({ pathname: '/gst-filing', params: { type: f.type, period: f.period } })} scale={0.98} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                <Icon name="checkmark-circle" size={20} color={colors.green} />
                <View style={{ flex: 1 }}><Txt v="h3">{f.type} · {f.type === 'CMP-08' ? quarterLabel(f.period) : monthLong(f.period)}</Txt><Txt v="tiny" color={colors.muted}>Filed {dateLabel(f.filedOn!)} · {f.arn}</Txt></View>
                <Icon name="chevron-forward" size={18} color={colors.faint} />
              </Press>
            ))}
            {!history.length && <Txt v="small" color={colors.muted} style={{ padding: 14 }}>No {isComp ? 'CMP-08' : 'regular'} returns filed yet.</Txt>}
          </Card>
        </Enter>
      </View>
    </Screen>
  );
}
