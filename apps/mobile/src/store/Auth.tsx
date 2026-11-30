import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import type { Session } from '@supabase/supabase-js';
import { useAppConfig } from '@/config/AppConfig';
import { getSupabase } from '@/lib/supabase';
import { setAuthToken } from '@/lib/runtime';

WebBrowser.maybeCompleteAuthSession();

type Mode = 'none' | 'demo' | 'user';
interface AuthCtx {
  mode: Mode; session: Session | null; ready: boolean; supabaseEnabled: boolean;
  enterDemo: () => void; exit: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<{ needsConfirmation: boolean }>;
  signInGoogle: () => Promise<void>;
}
const Ctx = createContext<AuthCtx>(null as any);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const cfg = useAppConfig();
  const sb = useMemo(() => getSupabase(cfg.supabase), [cfg.supabase]);
  const [mode, setMode] = useState<Mode>('none');
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (cfg.loading) return;
    if (!sb) { setReady(true); return; }
    let alive = true;
    sb.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setSession(data.session);
      if (data.session) setMode('user');
      setReady(true);
    });
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      setMode((m) => (s ? 'user' : m === 'user' ? 'none' : m));
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [sb, cfg.loading]);

  // Only signed-in Supabase users receive an AI auth token; Demo mode stays strictly offline/on-device.
  useEffect(() => {
    setAuthToken(mode === 'user' ? session?.access_token ?? null : null);
  }, [mode, session?.access_token]);

  const need = () => { if (!sb) throw new Error('Supabase is not configured'); return sb; };

  const value: AuthCtx = {
    mode, session, ready, supabaseEnabled: !!sb,
    enterDemo: () => setMode('demo'),
    exit: useCallback(async () => { if (sb && session) await sb.auth.signOut(); setSession(null); setMode('none'); }, [sb, session]),
    signIn: async (email, password) => {
      const { error } = await need().auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
    signUp: async (email, password) => {
      const { data, error } = await need().auth.signUp({ email, password });
      if (error) throw error;
      return { needsConfirmation: !data.session };
    },
    signInGoogle: async () => {
      const client = need();
      const redirectTo = Platform.OS === 'web' ? window.location.origin : Linking.createURL('/');
      const { data, error } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: Platform.OS !== 'web' } });
      if (error) throw error;
      if (Platform.OS !== 'web' && data?.url) {
        const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
        if (res.type === 'success' && res.url) {
          const frag = res.url.includes('#') ? res.url.split('#')[1] : res.url.split('?')[1] ?? '';
          const p = new URLSearchParams(frag);
          const access_token = p.get('access_token'), refresh_token = p.get('refresh_token');
          if (access_token && refresh_token) await client.auth.setSession({ access_token, refresh_token });
          else if (p.get('code')) await client.auth.exchangeCodeForSession(p.get('code')!);
        }
      }
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
