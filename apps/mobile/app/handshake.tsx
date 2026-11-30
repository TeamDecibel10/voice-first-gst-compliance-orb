import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Badge, Button, Card, Divider, Enter, Header, Icon, Screen, Txt, type IconName } from '@/components/ui';
import { colors } from '@/theme';
import { useAppConfig } from '@/config/AppConfig';
import { api } from '@/lib/runtime';
import { getSupabase } from '@/lib/supabase';

type St = 'connected' | 'unavailable' | 'missing_config' | 'partial' | 'checking';
const TONE: Record<St, 'green' | 'red' | 'orange' | 'gray'> = { connected: 'green', unavailable: 'red', missing_config: 'orange', partial: 'orange', checking: 'gray' };
const LABEL: Record<St, string> = { connected: 'Connected', unavailable: 'Unavailable', missing_config: 'Missing config', partial: 'Partially available', checking: 'Checking…' };
const MODELS: { k: string; label: string; env: string }[] = [
  { k: 'stt', label: 'Speech-to-text', env: 'GEMINI_MODEL_STT' }, { k: 'chat', label: 'Conversational AI', env: 'GEMINI_MODEL_CHAT' },
  { k: 'vision', label: 'Image understanding', env: 'GEMINI_MODEL_VISION' }, { k: 'tts', label: 'Text-to-speech', env: 'GEMINI_MODEL_TTS' },
  { k: 'embed', label: 'Embeddings', env: 'GEMINI_MODEL_EMBED' },
];

interface Result { supabase: { status: St; missing: string[]; detail?: string; googleEnabled?: boolean }; gemini: { status: St; keyPresent: boolean; missing: string[]; models: Record<string, { status: St; model?: string; detail?: string }>; voices: { female: string | null; male: string | null } } }

export default function Handshake() {
  const cfg = useAppConfig();
  const [res, setRes] = useState<Result | null>(null);
  const [apiErr, setApiErr] = useState('');
  const [loading, setLoading] = useState(true);

  const run = useCallback(async () => {
    setLoading(true); setApiErr('');
    try {
      const r = await fetch(api('handshake'));
      const j = await r.json();
      setRes(j);
    } catch {
      setRes(null);
      setApiErr('The API server is not reachable. Supabase can still be tested from the client; Gemini is server-side only.');
      // client-side fallback for Supabase
      const missing: string[] = [];
      if (!cfg.supabase) missing.push('SUPABASE_URL', 'SUPABASE_ANON_KEY');
      let status: St = missing.length ? 'missing_config' : 'unavailable'; let detail = '';
      if (cfg.supabase) {
        try { const sb = getSupabase(cfg.supabase)!; const { error } = await sb.auth.getSession(); status = error ? 'unavailable' : 'connected'; detail = error?.message ?? 'Client initialised'; } catch (e: any) { detail = e.message; }
      }
      setRes({ supabase: { status, missing, detail }, gemini: { status: 'unavailable', keyPresent: false, missing: [], models: {}, voices: { female: null, male: null } } });
    } finally { setLoading(false); }
  }, [cfg.supabase]);
  useEffect(() => { run(); }, [run]);

  const sbS: St = loading && !res ? 'checking' : res?.supabase.status ?? 'checking';
  const gS: St = loading && !res ? 'checking' : res?.gemini.status ?? 'checking';
  const allMissing = [...(res?.supabase.missing ?? []), ...(res?.gemini.missing ?? [])];

  return (
    <Screen header={<Header title="Service handshake" subtitle="Connectivity & configuration check" right={<Button title="Re-run" small kind="primary" icon="refresh" onPress={run} loading={loading} />} />}>
      {apiErr ? <Card style={{ backgroundColor: colors.orangeSoft }}><Txt v="small" color="#8A4B00">{apiErr}</Txt></Card> : null}

      <Enter><Service icon="server" title="Supabase" status={sbS} detail={res?.supabase.detail}>
        {res?.supabase.status === 'connected' && <Line ok label="Google sign-in provider" value={res.supabase.googleEnabled ? 'Enabled' : 'Not enabled'} warn={!res.supabase.googleEnabled} />}
        <Line ok={!!cfg.supabase} label="SUPABASE_URL / SUPABASE_ANON_KEY" value={cfg.supabase ? 'Set' : 'Missing'} />
        <Txt v="tiny" color={colors.muted}>Effect: Login and Sign up are {cfg.supabase ? 'enabled' : 'disabled'} on the welcome screen.</Txt>
      </Service></Enter>

      <Enter i={1}><Service icon="sparkles" title="Google Gemini" status={gS} detail={res ? (res.gemini.keyPresent ? 'API key present' : 'GEMINI_API_KEY not set') : undefined}>
        {MODELS.map((m) => {
          const r = res?.gemini.models?.[m.k];
          const st: St = r?.status ?? (loading ? 'checking' : 'missing_config');
          return <Line key={m.k} ok={st === 'connected'} warn={st === 'missing_config'} label={`${m.label}`} sub={`${m.env}${r?.model ? ` = ${r.model}` : ''}`} value={LABEL[st]} detail={st === 'unavailable' ? r?.detail : undefined} />;
        })}
        <Divider />
        <Line ok={!!res?.gemini.voices.female} warn={!res?.gemini.voices.female} label="Female voice" sub="GEMINI_TTS_VOICE_FEMALE" value={res?.gemini.voices.female ?? 'Not set'} />
        <Line ok={!!res?.gemini.voices.male} warn={!res?.gemini.voices.male} label="Male voice" sub="GEMINI_TTS_VOICE_MALE" value={res?.gemini.voices.male ?? 'Not set'} />
        <Txt v="tiny" color={colors.muted}>Effect: voice capture {cfg.ai.stt && cfg.ai.chat ? 'is active' : 'falls back to typed commands'}; forms always work.</Txt>
      </Service></Enter>

      <Enter i={2}>
        <Card style={{ gap: 8 }}>
          <Txt v="h3">Missing environment variables</Txt>
          {allMissing.length ? allMissing.map((m) => <View key={m} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Icon name="alert-circle-outline" size={16} color={colors.orange} /><Txt v="small" style={{ fontWeight: '700', fontFamily: 'monospace' as any }}>{m}</Txt></View>)
            : <Txt v="small" color={colors.green}>{loading ? 'Checking…' : 'Nothing missing — everything is configured.'}</Txt>}
          <Txt v="tiny" color={colors.muted}>Set them in .env (Docker), Vercel project settings, or your shell. See .env.example.</Txt>
        </Card>
      </Enter>
    </Screen>
  );
}

function Service({ icon, title, status, detail, children }: { icon: IconName; title: string; status: St; detail?: string; children: React.ReactNode }) {
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: colors.navySoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={22} color={colors.navy} /></View>
        <View style={{ flex: 1 }}><Txt v="h2">{title}</Txt>{detail ? <Txt v="small" color={colors.muted}>{detail}</Txt> : null}</View>
        <Badge label={LABEL[status]} tone={TONE[status]} />
      </View>
      <Divider />
      {children}
    </Card>
  );
}
function Line({ label, sub, value, ok, warn, detail }: { label: string; sub?: string; value: string; ok?: boolean; warn?: boolean; detail?: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
      <Icon name={ok ? 'checkmark-circle' : warn ? 'remove-circle-outline' : 'close-circle'} size={18} color={ok ? colors.green : warn ? colors.orange : colors.red} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        <Txt v="body" style={{ fontWeight: '700' }}>{label}</Txt>
        {sub ? <Txt v="tiny" color={colors.muted}>{sub}</Txt> : null}
        {detail ? <Txt v="tiny" color={colors.red}>{detail}</Txt> : null}
      </View>
      <Txt v="small" color={ok ? colors.greenDark : warn ? '#B45F0A' : colors.red} style={{ fontWeight: '800', maxWidth: 130, textAlign: 'right' }}>{value}</Txt>
    </View>
  );
}
