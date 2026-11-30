import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

let client: SupabaseClient | null = null;
let key = '';

/** Lazily creates a client only when URL + anon key exist. */
export function getSupabase(cfg: { url: string; anonKey: string } | null): SupabaseClient | null {
  if (!cfg) return null;
  const k = `${cfg.url}|${cfg.anonKey}`;
  if (client && key === k) return client;
  client = createClient(cfg.url, cfg.anonKey, {
    auth: {
      storage: AsyncStorage as any,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: Platform.OS === 'web',
    },
  });
  key = k;
  return client;
}
