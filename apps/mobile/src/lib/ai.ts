import { NO_AI, api, getAuthToken, getConfig } from './runtime';
import type { Intent } from '@/types';

async function post<T>(path: string, body: unknown, timeout = 40000): Promise<T> {
  const token = getAuthToken();
  if (!token) throw new Error('Login required to use Gemini AI features');
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(api(path), {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json?.error || `Request failed (${res.status})`);
    return json as T;
  } finally { clearTimeout(t); }
}

/** AI capabilities are only active for signed-in Supabase accounts (Demo mode stays strictly on-device). */
export const aiCaps = () => (getAuthToken() ? getConfig().ai : NO_AI);
export const transcribe = (audio: string, mime: string) => post<{ text: string }>('ai/transcribe', { audio, mime });
export type Turn = { user: string; bolo: string };
export const interpret = (text: string, context: unknown, hint?: string, history?: Turn[]) =>
  post<Intent>('ai/interpret', { text, context, hint, history }).then((r) => ({ ...r, source: 'gemini' as const }));
export const tts = (text: string, gender: 'female' | 'male' = 'female') => post<{ audio: string; mime: string }>('ai/tts', { text, gender });
export const readBill = (image: string, mime: string) => post<any>('ai/vision', { image, mime });
export const embed = (texts: string[]) => post<{ vectors: number[][] }>('ai/embed', { texts });

const cache = new Map<string, number[]>();
const cos = (a: number[], b: number[]) => { let d = 0, na = 0, nb = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return d / (Math.sqrt(na * nb) || 1); };
/** Semantic ranking (only when GEMINI_MODEL_EMBED is configured). Returns indices sorted by similarity. */
export async function semanticRank(query: string, docs: string[]): Promise<number[] | null> {
  if (!aiCaps().embed) return null;
  try {
    const missing = docs.filter((d) => !cache.has(d));
    for (let i = 0; i < missing.length; i += 100) {
      const chunk = missing.slice(i, i + 100);
      const { vectors } = await embed(chunk);
      chunk.forEach((d, k) => cache.set(d, vectors[k]));
    }
    const { vectors } = await embed([query]);
    return docs.map((d, i) => ({ i, s: cos(vectors[0], cache.get(d)!) })).sort((a, b) => b.s - a.s).map((x) => x.i);
  } catch { return null; }
}
