import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, buildTimeConfig, setConfig, type PublicConfig } from '@/lib/runtime';

interface Ctx extends PublicConfig { loading: boolean; apiReachable: boolean; refresh: () => void }
const C = createContext<Ctx>({ ...buildTimeConfig(), loading: true, apiReachable: false, refresh: () => {} });
export const useAppConfig = () => useContext(C);

export function AppConfigProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<Omit<Ctx, 'refresh'>>({ ...buildTimeConfig(), loading: true, apiReachable: false });
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    (async () => {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000);
      try {
        const r = await fetch(api('config'), { signal: ctrl.signal });
        if (!r.ok) throw new Error(String(r.status));
        const remote = (await r.json()) as PublicConfig;
        if (!alive) return;
        const merged: PublicConfig = { ...remote, supabase: remote.supabase ?? buildTimeConfig().supabase };
        setConfig(merged);
        setState({ ...merged, loading: false, apiReachable: true });
      } catch {
        // No API server (plain `expo start`, offline, native without EXPO_PUBLIC_API_BASE_URL) → demo-safe defaults.
        if (!alive) return;
        const b = buildTimeConfig(); setConfig(b);
        setState({ ...b, loading: false, apiReachable: false });
      } finally { clearTimeout(t); }
    })();
    return () => { alive = false; };
  }, [n]);
  return <C.Provider value={{ ...state, refresh: () => setN((x) => x + 1) }}>{children}</C.Provider>;
}
