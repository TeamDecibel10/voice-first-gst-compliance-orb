// Module-level runtime config so non-React code (AI client, supabase) can read it.
import { Platform } from 'react-native';

export interface AiCaps { stt: boolean; chat: boolean; vision: boolean; tts: boolean; embed: boolean; voices: { female: boolean; male: boolean } }
export interface PublicConfig {
  supabase: { url: string; anonKey: string } | null;
  showHandshake: boolean;
  ai: AiCaps;
}
export const NO_AI: AiCaps = { stt: false, chat: false, vision: false, tts: false, embed: false, voices: { female: false, male: false } };

const envBase = (process.env.EXPO_PUBLIC_API_BASE_URL || '').replace(/\/$/, '');
export const apiBase = Platform.OS === 'web' ? envBase : envBase; // web: '' = same origin

export const buildTimeConfig = (): PublicConfig => ({
  supabase: process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY
    ? { url: process.env.EXPO_PUBLIC_SUPABASE_URL, anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY } : null,
  showHandshake: String(process.env.EXPO_PUBLIC_SHOW_HANDSHAKE_BUTTON ?? '').toLowerCase() === 'true',
  ai: NO_AI,
});

let current: PublicConfig = buildTimeConfig();
let authToken: string | null = null;
export const getConfig = () => current;
export const setConfig = (c: PublicConfig) => { current = c; };
export const getAuthToken = () => authToken;
export const setAuthToken = (t: string | null) => { authToken = t; };
export const api = (path: string) => `${apiBase}/api/${path}`;
