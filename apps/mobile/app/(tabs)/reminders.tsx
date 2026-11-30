import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge, Button, Card, Chip, Empty, Enter, Field, Icon, Press, Screen, Segmented, Txt, success } from '@/components/ui';
import { BoloMiniOrb } from '@/components/BoloOrb';
import { colors, radius } from '@/theme';
import { useData } from '@/store/Data';
import { dateLabel, relativeDay } from '@/lib/format';
import type { Reminder } from '@/types';

const TYPES: { v: Reminder['type']; label: string; icon: any; bg: string; fg: string }[] = [
  { v: 'gst', label: 'GST', icon: 'document-text', bg: colors.blueSoft, fg: colors.blue },
  { v: 'payment', label: 'Payment', icon: 'cash', bg: colors.navySoft, fg: colors.navy },
  { v: 'stock', label: 'Stock', icon: 'cube', bg: colors.orangeSoft, fg: colors.orange },
  { v: 'other', label: 'Other', icon: 'alarm', bg: colors.purpleSoft, fg: colors.purple },
];

export default function Reminders() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { db, today, toggleReminder, addReminder } = useData();
  const [tab, setTab] = useState<'open' | 'done'>('open');
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [due, setDue] = useState(today);
  const [type, setType] = useState<Reminder['type']>('other');
  const [err, setErr] = useState('');

  const groups = useMemo(() => {
    const list = db.reminders.filter((r) => (tab === 'open' ? !r.done : r.done)).sort((a, b) => (tab === 'open' ? a.dueDate.localeCompare(b.dueDate) : b.dueDate.localeCompare(a.dueDate)));
    const week = new Date(Date.parse(today) + 7 * 86400000).toISOString().slice(0, 10);
    if (tab === 'done') return [{ title: 'Completed', items: list }];
    return [
      { title: 'Overdue', items: list.filter((r) => r.dueDate < today) },
      { title: 'This week', items: list.filter((r) => r.dueDate >= today && r.dueDate <= week) },
      { title: 'Later', items: list.filter((r) => r.dueDate > week) },
    ].filter((g) => g.items.length);
  }, [db.reminders, tab, today]);

  const add = () => {
    if (!title.trim()) return setErr('Give the reminder a title');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) return setErr('Date must be YYYY-MM-DD');
    addReminder({ title: title.trim(), dueDate: due, type, description: '' });
    success(); setTitle(''); setAdding(false); setErr('');
  };

  return (
    <Screen pad={false} bottomPad={150} header={
      <View style={{ backgroundColor: colors.navy, paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0 }}><Txt v="title" color="#fff" numberOfLines={1}>Reminders</Txt><Txt v="small" color={colors.slate} numberOfLines={1}>GST due dates, payments & stock</Txt></View>
        <Button title={adding ? 'Close' : 'New'} icon={adding ? 'close' : 'add'} kind="primary" small onPress={() => setAdding(!adding)} />
      </View>}>
      <View style={{ padding: 16, gap: 14 }}>
        {adding && (
          <Enter><Card style={{ gap: 12 }}>
            <Field label="What to remember" value={title} onChangeText={setTitle} placeholder="e.g. Pay Chandni invoice" />
            <Field label="Due date" value={due} onChangeText={setDue} placeholder="YYYY-MM-DD" />
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{TYPES.map((t) => <Chip key={t.v} label={t.label} active={type === t.v} onPress={() => setType(t.v)} />)}</View>
            {err ? <Txt v="small" color={colors.red}>{err}</Txt> : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Press onPress={() => router.push('/voice')} style={{ flex: 1, height: 52, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.green, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <BoloMiniOrb size={24} />
                <Txt v="h3" color={colors.green}>Speak it</Txt>
              </Press>
              <Button title="Save" icon="checkmark" style={{ flex: 1 }} onPress={add} />
            </View>
          </Card></Enter>
        )}
        <Segmented value={tab} onChange={setTab} options={[{ label: 'Upcoming', value: 'open' }, { label: 'Completed', value: 'done' }]} />
        {!adding && tab === 'open' && <Txt v="tiny" color={colors.faint}>Tip: tap the mic and say “remind me to pay rent tomorrow”.</Txt>}
        {groups.map((g, gi) => (
          <Enter key={g.title} i={gi} style={{ gap: 8 }}>
            <Txt v="label" color={g.title === 'Overdue' ? colors.red : colors.muted}>{g.title} · {g.items.length}</Txt>
            {g.items.map((r) => {
              const t = TYPES.find((x) => x.v === r.type)!;
              return (
                <Card key={r.id} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 14 }}>
                  <Press onPress={() => toggleReminder(r.id)} hitSlop={8}><Icon name={r.done ? 'checkmark-circle' : 'ellipse-outline'} size={28} color={r.done ? colors.green : colors.faint} /></Press>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Txt v="h3" style={r.done ? { textDecorationLine: 'line-through', color: colors.faint } : undefined}>{r.title}</Txt>
                    {r.description ? <Txt v="small" color={colors.muted} numberOfLines={2}>{r.description}</Txt> : null}
                    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 2 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: t.bg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}><Icon name={t.icon} size={11} color={t.fg} /><Txt v="tiny" color={t.fg}>{t.label}</Txt></View>
                      <Txt v="tiny" color={r.dueDate < today && !r.done ? colors.red : colors.muted}>{dateLabel(r.dueDate)} · {relativeDay(r.dueDate, today)}</Txt>
                    </View>
                  </View>
                  {r.type === 'gst' && !r.done && /(GSTR-(1|3B)|CMP-08)/.test(r.title) && (
                    <Press onPress={() => router.push({ pathname: '/gst-filing', params: r.title.includes('CMP-08')
                      ? { type: 'CMP-08', period: previousQuarter(r.dueDate) }
                      : { type: r.title.includes('3B') ? 'GSTR-3B' : 'GSTR-1', period: previous(r.dueDate) } })} style={{ backgroundColor: colors.green, paddingHorizontal: 12, height: 34, borderRadius: 17, justifyContent: 'center' }}><Txt v="small" color="#fff" style={{ fontWeight: '800' }}>File</Txt></Press>
                  )}
                </Card>
              );
            })}
          </Enter>
        ))}
        {!groups.length && <Empty icon="notifications-off-outline" title={tab === 'open' ? 'All clear!' : 'Nothing completed yet'} hint="Reminders you add or complete show up here." />}
      </View>
    </Screen>
  );
}
function previous(due: string) { const [y, m] = due.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; }
function previousQuarter(due: string) { const [y, m] = due.split('-').map(Number); const py = m === 1 ? y - 1 : y; const pm = m === 1 ? 12 : m - 1; return `${py}-Q${Math.ceil(pm / 3)}`; }
