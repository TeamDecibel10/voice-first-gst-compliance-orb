import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Badge, Button, Card, Chip, Divider, Enter, Header, Icon, Row, Screen, Segmented, Txt, success } from '@/components/ui';
import { colors, radius } from '@/theme';
import { useAuth } from '@/store/Auth';
import { useData } from '@/store/Data';
import { useAppConfig } from '@/config/AppConfig';
import { compositionEligibility } from '@/lib/calc';
import { compact } from '@/lib/format';

const COMP_RATES = [
  { rate: 1, label: '1% Trader / Mfg' },
  { rate: 5, label: '5% Restaurant' },
  { rate: 6, label: '6% Services' },
];

export default function Profile() {
  const router = useRouter();
  const { mode, exit, session } = useAuth();
  const { db, isDemo, resetDemo, saving, updateScheme } = useData();
  const cfg = useAppConfig();
  const b = db.business;
  const scheme = b.gstScheme ?? 'regular';
  const compRate = b.compositionRate ?? 1;
  const elig = compositionEligibility(db);
  const caps = [['Speech-to-text', cfg.ai.stt], ['Conversational AI', cfg.ai.chat], ['Image understanding', cfg.ai.vision], ['Text-to-speech', cfg.ai.tts], ['Embeddings', cfg.ai.embed]] as const;

  const setScheme = (next: 'regular' | 'composition') => {
    updateScheme(next, compRate);
    success();
  };

  return (
    <Screen header={<Header title="Store profile" />}>
      <Enter><Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' }}><Txt v="title" color="#fff">{(b.name || 'S')[0]}</Txt></View>
          <View style={{ flex: 1 }}><Txt v="h2">{b.name}</Txt><Txt v="small" color={colors.muted}>{b.legalName ?? b.ownerName}</Txt></View>
          <Badge label={isDemo ? 'Demo' : saving ? 'Saving…' : 'Synced'} tone={isDemo ? 'yellow' : 'green'} />
        </View>
        <Divider />
        <Row label="GSTIN" value={b.gstin || 'Not linked'} /><Row label="PAN" value={b.pan || '—'} /><Row label="State" value={`${b.state} (${b.stateCode})`} />
        <Row label="Owner" value={b.ownerName || '—'} /><Row label="Phone" value={b.phone || '—'} /><Row label="Address" value={b.address || '—'} />
        {session?.user.email && <Row label="Account" value={session.user.email} />}
      </Card></Enter>

      <Enter i={1}><Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Txt v="h2">GST scheme</Txt>
            <Txt v="small" color={colors.muted}>{scheme === 'composition' ? `Composition · ${compRate}% quarterly (CMP-08)` : 'Regular · Monthly (GSTR-1 & 3B)'}</Txt>
          </View>
          <Badge label={scheme === 'composition' ? 'Composition' : 'Regular'} tone={scheme === 'composition' ? 'blue' : 'green'} />
        </View>
        <Segmented
          value={scheme}
          onChange={setScheme}
          options={[{ label: 'Regular (Monthly)', value: 'regular' }, { label: 'Composition (Quarterly)', value: 'composition' }]}
        />
        {scheme === 'composition' ? (
          <View style={{ gap: 10 }}>
            <View style={{ gap: 6 }}>
              <Txt v="small" color={colors.muted} style={{ fontWeight: '700' }}>Composition tax rate</Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {COMP_RATES.map((c) => (
                  <Chip key={c.rate} label={c.label} active={compRate === c.rate} onPress={() => { updateScheme('composition', c.rate); success(); }} />
                ))}
              </View>
            </View>
            <View style={{ backgroundColor: colors.navySoft, padding: 12, borderRadius: radius.md, gap: 6 }}>
              <Txt v="label" color={colors.muted}>Eligibility check</Txt>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Icon name={elig.turnoverOk ? 'checkmark-circle' : 'warning'} size={17} color={elig.turnoverOk ? colors.green : colors.orange} />
                <Txt v="small" style={{ flex: 1 }}>YTD turnover {compact(elig.salesYtd)} {elig.turnoverOk ? 'is within ₹1.5 Cr limit' : 'exceeds ₹1.5 Cr limit'}</Txt>
              </View>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Icon name={elig.interStateCount === 0 ? 'checkmark-circle' : 'warning'} size={17} color={elig.interStateCount === 0 ? colors.green : colors.orange} />
                <Txt v="small" style={{ flex: 1 }}>
                  {elig.interStateCount === 0 ? 'No inter-state outward sales' : `${elig.interStateCount} past inter-state sales exist (disallowed for new sales under Composition)`}
                </Txt>
              </View>
            </View>
            <Txt v="tiny" color={colors.muted}>Sales issue a Bill of Supply (0% customer GST), ITC is ₹0, and you file quarterly CMP-08. In real GST, switching applies from the next FY via Form CMP-02.</Txt>
          </View>
        ) : (
          <Txt v="tiny" color={colors.muted}>Collects item-wise GST on tax invoices, claims ITC on purchases & eligible expenses, and files monthly GSTR-1 & GSTR-3B.</Txt>
        )}
      </Card></Enter>

      <Enter i={2}><Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Txt v="h2">AI capabilities</Txt>
          {isDemo && <Badge label="Login required" tone="orange" />}
        </View>
        {caps.map(([l, on]) => {
          const active = on && !isDemo;
          return <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon name={active ? 'checkmark-circle' : on ? 'lock-closed-outline' : 'remove-circle-outline'} size={18} color={active ? colors.green : on ? colors.orange : colors.faint} /><Txt v="body" style={{ flex: 1 }}>{l}</Txt><Txt v="small" color={active ? colors.green : on ? colors.orange : colors.muted}>{active ? 'Active' : on ? 'Login to unlock' : 'Not configured'}</Txt></View>;
        })}
        <Txt v="tiny" color={colors.muted}>{isDemo ? 'Gemini AI calls are protected behind Supabase login to safeguard API quota. Demo mode uses on-device commands & forms.' : 'Without Gemini, voice falls back to typed commands and every module stays available through forms.'}</Txt>
      </Card></Enter>
      <Enter i={3} style={{ gap: 10 }}>
        {cfg.showHandshake && <Button title="Service handshake" icon="pulse" kind="outline" onPress={() => router.push('/handshake')} />}
        {isDemo && <Button title="Reset demo data" icon="refresh" kind="outline" onPress={() => { resetDemo(); router.replace('/(tabs)/home'); }} />}
        <Button title={mode === 'demo' ? 'Exit demo' : 'Log out'} icon="log-out-outline" kind="danger" onPress={async () => { await exit(); router.replace('/'); }} />
      </Enter>
    </Screen>
  );
}
