import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Enter, Field, Header, Icon, Screen, Txt } from '@/components/ui';
import { colors } from '@/theme';
import { useAuth } from '@/store/Auth';

export default function Auth() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const router = useRouter();
  const { signIn, signUp, signInGoogle, supabaseEnabled } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>(params.mode === 'signup' ? 'signup' : 'login');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState<'' | 'email' | 'google'>('');
  const [msg, setMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);

  const submit = async () => {
    setMsg(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) return setMsg({ kind: 'error', text: 'Enter a valid email address' });
    if (pw.length < 6) return setMsg({ kind: 'error', text: 'Password must be at least 6 characters' });
    setBusy('email');
    try {
      if (mode === 'login') await signIn(email.trim(), pw);
      else {
        const r = await signUp(email.trim(), pw);
        if (r.needsConfirmation) setMsg({ kind: 'info', text: 'Check your inbox to confirm your email, then log in.' });
      }
    } catch (e: any) { setMsg({ kind: 'error', text: e?.message ?? 'Something went wrong' }); }
    finally { setBusy(''); }
  };
  const google = async () => {
    setMsg(null); setBusy('google');
    try { await signInGoogle(); } catch (e: any) { setMsg({ kind: 'error', text: e?.message ?? 'Google sign-in failed' }); }
    finally { setBusy(''); }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Screen header={<Header title={mode === 'login' ? 'Welcome back' : 'Create your account'} subtitle="Secured by Supabase Auth" />}>
        <Enter><Txt v="title">{mode === 'login' ? 'Log in' : 'Sign up'}</Txt>
          <Txt v="body" color={colors.muted}>{mode === 'login' ? 'Pick up where you left off.' : 'Set up your store in under two minutes.'}</Txt></Enter>
        {!supabaseEnabled && <Txt v="small" color={colors.red}>Supabase is not configured. Use the demo instead.</Txt>}
        <Enter i={1}><Button title="Continue with Google" kind="outline" icon="logo-google" loading={busy === 'google'} disabled={!supabaseEnabled} onPress={google} style={{ borderColor: colors.border }} /></Enter>
        <Enter i={2} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} /><Txt v="small" color={colors.faint}>or with email</Txt><View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
        </Enter>
        <Enter i={3} style={{ gap: 14 }}>
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@business.com" />
          <Field label="Password" value={pw} onChangeText={setPw} secureTextEntry placeholder="At least 6 characters" onSubmitEditing={submit} />
        </Enter>
        {msg && (
          <View style={{ flexDirection: 'row', gap: 8, backgroundColor: msg.kind === 'error' ? colors.redSoft : colors.greenSoft, padding: 12, borderRadius: 12 }}>
            <Icon name={msg.kind === 'error' ? 'alert-circle' : 'mail'} size={18} color={msg.kind === 'error' ? colors.red : colors.green} />
            <Txt v="small" color={msg.kind === 'error' ? colors.red : colors.greenDark} style={{ flex: 1 }}>{msg.text}</Txt>
          </View>
        )}
        <Button title={mode === 'login' ? 'Log in' : 'Create account'} loading={busy === 'email'} disabled={!supabaseEnabled} onPress={submit} />
        <Button title={mode === 'login' ? 'New here? Sign up' : 'Have an account? Log in'} kind="ghost" onPress={() => { setMsg(null); setMode(mode === 'login' ? 'signup' : 'login'); }} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
