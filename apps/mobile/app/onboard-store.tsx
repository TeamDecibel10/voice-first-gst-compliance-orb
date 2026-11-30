import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, Enter, Field, Header, Icon, Press, Screen, Txt, Row, success } from '@/components/ui';
import { colors } from '@/theme';
import { STATE_CODES, validateGstin } from '@/lib/gstin';
import { useData } from '@/store/Data';
import { useAuth } from '@/store/Auth';
import { uid } from '@/lib/format';

export default function OnboardStore() {
  const router = useRouter();
  const { completeOnboarding } = useData();
  const { exit } = useAuth();
  const [step, setStep] = useState(0);
  const [gstin, setGstin] = useState('');
  const [linked, setLinked] = useState<null | { state: string; pan: string }>(null);
  const [err, setErr] = useState('');
  const [name, setName] = useState('');
  const [owner, setOwner] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [e2, setE2] = useState('');

  const link = () => {
    const r = validateGstin(gstin);
    if (!r.valid) { setErr(r.error!); setLinked(null); return; }
    setErr(''); setLinked({ state: r.state!, pan: r.pan! }); success();
  };
  const finish = (skipGst: boolean) => {
    if (!name.trim()) { setE2('Store name is required'); return; }
    const g = skipGst ? '' : gstin.trim().toUpperCase();
    const code = g ? g.slice(0, 2) : '29';
    completeOnboarding({
      id: uid('biz'), name: name.trim(), ownerName: owner.trim(), gstin: g, pan: linked?.pan, state: STATE_CODES[code] ?? 'Karnataka',
      stateCode: code, address: address.trim(), phone: phone.trim(), filingFrequency: 'monthly',
    });
    router.replace('/(tabs)/home');
    setTimeout(() => router.push('/voice'), 120);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Screen header={<Header title="Set up your store" subtitle={`Step ${step + 1} of 2`} back={false} right={<Press onPress={exit} style={{ paddingHorizontal: 12, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.12)', justifyContent: 'center' }}><Txt v="small" color="#fff" style={{ fontWeight: '700' }}>Log out</Txt></Press>} />}>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {[0, 1].map((i) => <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i <= step ? colors.green : '#DADCE2' }} />)}
        </View>
        {step === 0 ? (
          <>
            <Enter><Txt v="title">Link your GSTIN</Txt><Txt v="body" color={colors.muted}>We use it to set your state, pre-fill invoices and compute CGST/SGST vs IGST correctly.</Txt></Enter>
            <Enter i={1}><Field label="GSTIN" value={gstin} onChangeText={(t) => { setGstin(t.toUpperCase()); setLinked(null); setErr(''); }} maxLength={15} autoCapitalize="characters" placeholder="29ABCDE1234F1Z5" error={err} /></Enter>
            {linked && (
              <Enter><Card style={{ backgroundColor: colors.greenSoft, gap: 8 }}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Icon name="checkmark-circle" color={colors.green} /><Txt v="h3" color={colors.greenDark}>GSTIN format & checksum valid</Txt></View>
                <Row label="State" value={linked.state} /><Row label="PAN" value={linked.pan} />
                <Txt v="tiny" color={colors.muted}>Validated offline. Live GSTN portal verification is not part of this prototype.</Txt>
              </Card></Enter>
            )}
            <Button title={linked ? 'Continue' : 'Validate GSTIN'} onPress={linked ? () => setStep(1) : link} />
            <Button title="I don’t have a GSTIN yet" kind="ghost" onPress={() => { setGstin(''); setLinked(null); setStep(1); }} />
          </>
        ) : (
          <>
            <Enter><Txt v="title">About your store</Txt><Txt v="body" color={colors.muted}>This appears on your invoices and dashboard.</Txt></Enter>
            <Enter i={1} style={{ gap: 14 }}>
              <Field label="Store / business name" value={name} onChangeText={setName} placeholder="e.g. Decibel Electronics" error={e2} />
              <Field label="Owner name" value={owner} onChangeText={setOwner} placeholder="Your name" />
              <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+91" />
              <Field label="Address" value={address} onChangeText={setAddress} multiline placeholder="Shop address" />
            </Enter>
            <Button title="Launch my store" icon="rocket-outline" onPress={() => finish(!linked)} />
            <Button title="Back" kind="ghost" onPress={() => setStep(0)} />
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
