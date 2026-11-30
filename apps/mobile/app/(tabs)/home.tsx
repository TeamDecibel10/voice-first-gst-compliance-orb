import React from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bars, Card, Enter, Icon, Press, Section, Txt, Badge, type IconName } from '@/components/ui';
import { BoloMiniOrb } from '@/components/BoloOrb';
import { TxnRow } from '@/components/rows';
import { colors, radius, shadow } from '@/theme';
import { useData } from '@/store/Data';
import { compact, dateShort, money, monthShort, relativeDay } from '@/lib/format';

const ACTIONS: { label: string; icon: IconName; bg: string; fg: string; type: string }[] = [
  { label: 'New sale', icon: 'cart', bg: colors.greenSoft, fg: colors.green, type: 'sale' },
  { label: 'Purchase', icon: 'download', bg: colors.blueSoft, fg: colors.blue, type: 'purchase' },
  { label: 'Expense', icon: 'wallet', bg: colors.orangeSoft, fg: colors.orange, type: 'expense' },
  { label: 'Add item', icon: 'add-circle', bg: colors.purpleSoft, fg: colors.purple, type: 'item' },
];

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { db, stats, today, isDemo } = useData();
  const delta = stats.salesPrevMonth ? ((stats.salesMonth - stats.salesPrevMonth) / stats.salesPrevMonth) * 100 : 0;
  const upcoming = db.reminders.filter((r) => !r.done).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 3);
  const recent = [
    ...db.sales.map((t) => ({ t, kind: 'sale' as const })), ...db.purchases.map((t) => ({ t, kind: 'purchase' as const })), ...db.expenses.map((t) => ({ t, kind: 'expense' as const })),
  ].sort((a, b) => b.t.date.localeCompare(a.t.date) || b.t.id.localeCompare(a.t.id)).slice(0, 5);
  const months = stats.monthly.slice(-8);
  const attention = stats.lowStock.length + stats.outOfStock.length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 150 }}>
        {/* Deep Navy header */}
        <View style={{ backgroundColor: colors.navy, paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 56, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <Press onPress={() => router.push('/profile')} scale={0.97} style={{ flex: 1, minWidth: 0 }}>
              <Txt v="tiny" color={colors.slate}>{isDemo ? 'DEMO STORE' : 'YOUR STORE'}</Txt>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Txt v="title" color="#fff" numberOfLines={1} style={{ flexShrink: 1 }}>{db.business.name || 'My Store'}</Txt>
                <Icon name="chevron-down" size={20} color="#fff" />
              </View>
              <Txt v="small" color={colors.slate} numberOfLines={1}>GSTIN {db.business.gstin || 'not linked'} · {db.business.state || '—'}</Txt>
            </Press>
            <Press onPress={() => router.push('/profile')} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.navyMid, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Txt v="h3" color="#fff">{(db.business.ownerName || db.business.name || 'U')[0]}</Txt>
            </Press>
          </View>
          <Press onPress={() => router.push('/voice')} scale={0.98} style={{ marginTop: 14, backgroundColor: '#fff', borderRadius: radius.lg, height: 50, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 10, ...shadow }}>
            <Icon name="search" size={20} color={colors.muted} />
            <Txt v="body" color={colors.faint} style={{ flex: 1 }} numberOfLines={1}>Ask “stock of power bank” or “today’s sales”</Txt>
            <BoloMiniOrb size={34} />
          </Press>
        </View>

        <View style={{ paddingHorizontal: 16, marginTop: -36, gap: 20 }}>
          {/* Hero stats */}
          <Enter>
            <LinearGradient colors={[colors.green, colors.greenDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: radius.xl, padding: 18, gap: 14 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt v="small" color="rgba(255,255,255,0.85)">Sales this month (ex-GST)</Txt>
                  <Txt v="display" color="#fff" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{money(stats.salesMonth)}</Txt>
                </View>
                <View style={{ backgroundColor: 'rgba(255,255,255,0.16)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, flexDirection: 'row', gap: 4, alignItems: 'center', flexShrink: 0 }}>
                  <Icon name={delta >= 0 ? 'trending-up' : 'trending-down'} size={14} color="#fff" /><Txt v="small" color="#fff" style={{ fontWeight: '800' }}>{Math.abs(delta).toFixed(0)}% vs last mo.</Txt>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Mini label="Today" value={money(stats.salesToday)} />
                <Mini label="Est. profit" value={compact(stats.profitMonth)} />
                <Mini label="Expenses" value={compact(stats.expensesMonth)} />
              </View>
            </LinearGradient>
          </Enter>

          {/* Quick actions */}
          <Enter i={1}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {ACTIONS.map((a) => (
                <Press key={a.label} onPress={() => (a.type === 'item' ? router.push('/item/form') : router.push({ pathname: '/txn/new', params: { type: a.type } }))} style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: 6 }}>
                  <View style={{ width: '100%', aspectRatio: 1, borderRadius: radius.lg, backgroundColor: a.bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={a.icon} size={28} color={a.fg} /></View>
                  <Txt v="small" numberOfLines={1} style={{ fontWeight: '700' }}>{a.label}</Txt>
                </Press>
              ))}
            </View>
          </Enter>

          {/* Key numbers (2×2 grid) */}
          <Enter i={2} style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Stat icon="shield-checkmark" tone={colors.blue} bg={colors.blueSoft}
                label={stats.isComposition ? `CMP-08 (${stats.compositionRate}%)` : `GST ${stats.gst.netPayable >= 0 ? 'payable' : 'credit'} (${monthShort(stats.monthKey)})`}
                value={money(stats.isComposition ? stats.comp.netPayable : Math.abs(stats.gst.netPayable))}
                sub={stats.isComposition ? 'Composition · No ITC' : `ITC ${compact(stats.gst.itcTotal)}`}
                onPress={() => router.push('/(tabs)/gst')} />
              <Stat icon="cube" tone={colors.orange} bg={colors.orangeSoft} label="Stock value" value={compact(stats.stockValue)} sub={`${stats.stockUnits} units`} onPress={() => router.push('/(tabs)/inventory')} />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Stat icon="alert-circle" tone={colors.red} bg={colors.redSoft} label="Needs restock" value={`${attention} items`} sub={`${stats.outOfStock.length} out of stock`} onPress={() => router.push('/(tabs)/inventory')} />
              <Stat icon="people" tone={colors.purple} bg={colors.purpleSoft} label="To collect" value={money(stats.receivables)} sub={`To pay ${compact(stats.payables)}`} onPress={() => router.push('/(tabs)/transactions')} />
            </View>
          </Enter>

          {/* Chart */}
          <Enter i={3}>
            <Card style={{ gap: 14 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Txt v="h2">Sales vs purchases</Txt>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Legend c={colors.green} t="Sales" /><Legend c={colors.navyMid} t="Purchases" />
                </View>
              </View>
              <Bars height={110} data={months.map((m) => ({ label: monthShort(m.period), a: m.sales, b: m.purchases }))} />
              <Txt v="small" color={colors.muted}>YTD: sales {compact(stats.salesYtd)} · purchases {compact(stats.purchasesYtd)} · est. profit {compact(stats.profitYtd)}</Txt>
            </Card>
          </Enter>

          {/* Low stock */}
          {attention > 0 && (
            <Enter i={4} style={{ gap: 10 }}>
              <Section title="Running low" action="View stock" onAction={() => router.push('/inventory')} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 16, paddingVertical: 4 }} style={{ marginHorizontal: -16 }}>
                {[...stats.outOfStock, ...stats.lowStock].map((i) => (
                  <Press key={i.id} onPress={() => router.push({ pathname: '/item/[id]', params: { id: i.id } })} style={{ width: 150, backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, gap: 6, ...shadow }}>
                    <Badge label={i.stock === 0 ? 'Out of stock' : `${i.stock} left`} tone={i.stock === 0 ? 'red' : 'orange'} />
                    <Txt v="h3" numberOfLines={2} style={{ minHeight: 42 }}>{i.name}</Txt>
                    <Txt v="tiny" color={colors.muted}>Reorder at {i.reorderLevel}</Txt>
                  </Press>
                ))}
              </ScrollView>
            </Enter>
          )}

          {/* Reminders */}
          <Enter i={5} style={{ gap: 10 }}>
            <Section title="Coming up" action="All reminders" onAction={() => router.push('/reminders')} />
            <Card style={{ gap: 4, paddingVertical: 8 }}>
              {upcoming.map((r, i) => (
                <Press key={r.id} onPress={() => router.push('/reminders')} scale={0.98} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                  <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: r.type === 'gst' ? colors.blueSoft : r.type === 'stock' ? colors.orangeSoft : colors.navySoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={r.type === 'gst' ? 'document-text' : r.type === 'stock' ? 'cube' : 'cash'} size={18} color={r.type === 'gst' ? colors.blue : r.type === 'stock' ? colors.orange : colors.navy} />
                  </View>
                  <View style={{ flex: 1 }}><Txt v="h3" numberOfLines={1}>{r.title}</Txt><Txt v="small" color={colors.muted}>{dateShort(r.dueDate)} · {relativeDay(r.dueDate, today)}</Txt></View>
                </Press>
              ))}
              {!upcoming.length && <Txt v="small" color={colors.muted} style={{ padding: 12 }}>You’re all caught up 🎉</Txt>}
            </Card>
          </Enter>

          {/* Top sellers */}
          {stats.topItems.length > 0 && (
            <Enter i={6} style={{ gap: 10 }}>
              <Section title="Top sellers this year" />
              <Card style={{ gap: 12 }}>
                {stats.topItems.map((x, i) => (
                  <Press key={x.item.id} onPress={() => router.push({ pathname: '/item/[id]', params: { id: x.item.id } })} scale={0.98} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <Txt v="h2" color={colors.faint} style={{ width: 20 }}>{i + 1}</Txt>
                    <View style={{ flex: 1 }}><Txt v="h3" numberOfLines={1}>{x.item.name}</Txt><Txt v="small" color={colors.muted}>{x.qty} sold</Txt></View>
                    <Txt v="h3">{compact(x.revenue)}</Txt>
                  </Press>
                ))}
              </Card>
            </Enter>
          )}

          {/* Recent */}
          <Enter i={7} style={{ gap: 10 }}>
            <Section title="Recent activity" action="See all" onAction={() => router.push('/transactions')} />
            <Card style={{ paddingVertical: 4 }}>{recent.map((r) => <TxnRow key={r.t.id} t={r.t} kind={r.kind} />)}{!recent.length && <Txt v="small" color={colors.muted} style={{ padding: 12 }}>No transactions yet — record your first sale by voice!</Txt>}</Card>
          </Enter>
        </View>
      </ScrollView>
    </View>
  );
}

const Mini = ({ label, value }: { label: string; value: string }) => (
  <View style={{ flex: 1, minWidth: 0, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 14, padding: 10 }}>
    <Txt v="tiny" color="rgba(255,255,255,0.78)" numberOfLines={1}>{label}</Txt><Txt v="h3" color="#fff" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{value}</Txt>
  </View>
);
const Legend = ({ c, t }: { c: string; t: string }) => (<View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c }} /><Txt v="tiny" color={colors.muted}>{t}</Txt></View>);
function Stat({ icon, tone, bg, label, value, sub, onPress }: { icon: IconName; tone: string; bg: string; label: string; value: string; sub: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} scale={0.97} style={{ flex: 1, minWidth: 0, backgroundColor: '#fff', borderRadius: radius.lg, padding: 14, gap: 8, borderWidth: 1, borderColor: '#EEF2F6', ...shadow }}>
      <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={18} color={tone} /></View>
      <View style={{ gap: 2 }}><Txt v="small" color={colors.muted} numberOfLines={1}>{label}</Txt><Txt v="h2" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{value}</Txt><Txt v="tiny" color={colors.faint} numberOfLines={1}>{sub}</Txt></View>
    </Press>
  );
}
