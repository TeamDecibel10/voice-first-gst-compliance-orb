// Framework-agnostic API router, used by both the Vercel function and the Docker/Node server.
import { publicConfig, readEnv } from './lib/env.mjs';
import * as gemini from './lib/gemini.mjs';

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  if (req.body !== undefined && req.body !== null) {
    return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body;
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const s = Buffer.concat(chunks).toString('utf8');
  return s ? JSON.parse(s) : {};
}

async function supabaseCheck(e) {
  const missing = [];
  if (!e.supabaseUrl) missing.push('SUPABASE_URL');
  if (!e.supabaseAnonKey) missing.push('SUPABASE_ANON_KEY');
  if (missing.length) return { status: 'missing_config', missing, detail: 'Login and Sign up are disabled; demo mode still works.' };
  try {
    const r = await fetch(`${e.supabaseUrl.replace(/\/$/, '')}/auth/v1/settings`, {
      headers: { apikey: e.supabaseAnonKey }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return { status: 'unavailable', missing: [], detail: `Auth endpoint returned HTTP ${r.status}. Check URL and anon key.` };
    const s = await r.json().catch(() => ({}));
    return { status: 'connected', missing: [], detail: 'Supabase Auth reachable.',
      googleEnabled: !!s?.external?.google, emailEnabled: s?.external?.email !== false };
  } catch (err) {
    return { status: 'unavailable', missing: [], detail: `Cannot reach Supabase: ${err.message || err}` };
  }
}

async function handshake() {
  const e = readEnv();
  const ping = {};
  for (const k of ['stt', 'chat', 'vision', 'tts', 'embed']) ping[k] = await gemini.pingModel(k);
  const missing = [];
  if (!e.geminiApiKey) missing.push('GEMINI_API_KEY');
  for (const [k, v] of Object.entries(e.models)) if (!v) missing.push(`GEMINI_MODEL_${k.toUpperCase()}`);
  if (!e.voices.female) missing.push('GEMINI_TTS_VOICE_FEMALE');
  if (!e.voices.male) missing.push('GEMINI_TTS_VOICE_MALE');
  const statuses = Object.values(ping).map((p) => p.status);
  const overall = !e.geminiApiKey ? 'missing_config'
    : statuses.every((s) => s === 'connected') ? 'connected'
    : statuses.some((s) => s === 'connected') ? 'partial' : 'unavailable';
  return {
    time: new Date().toISOString(),
    supabase: await supabaseCheck(e),
    gemini: { status: overall, keyPresent: !!e.geminiApiKey, missing, models: ping,
      voices: { female: e.voices.female || null, male: e.voices.male || null } },
  };
}

const tokenCache = new Map();
const rateBuckets = new Map();
const RATE_LIMIT_MAX = 25;
const RATE_LIMIT_WINDOW_MS = 60_000;

function checkRateLimit(userKey) {
  const now = Date.now();
  const list = (rateBuckets.get(userKey) ?? []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (list.length >= RATE_LIMIT_MAX) return false;
  list.push(now);
  if (rateBuckets.size > 500) rateBuckets.clear();
  rateBuckets.set(userKey, list);
  return true;
}

async function verifyUser(req, e) {
  if (!e.supabaseUrl || !e.supabaseAnonKey) {
    return { ok: false, status: 401, error: 'Sign in with Supabase is required to use AI models.' };
  }
  const auth = String(req.headers?.authorization ?? req.headers?.Authorization ?? '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return { ok: false, status: 401, error: 'Login required to use AI features.' };
  const cached = tokenCache.get(token);
  if (cached && cached.exp > Date.now()) return { ok: true, userId: cached.userId };
  try {
    const r = await fetch(`${e.supabaseUrl.replace(/\/$/, '')}/auth/v1/user`, {
      headers: { apikey: e.supabaseAnonKey, authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return { ok: false, status: 401, error: 'Invalid or expired session. Please log in again.' };
    const u = await r.json().catch(() => ({}));
    const userId = u?.id || token.slice(-16);
    if (tokenCache.size > 500) tokenCache.clear();
    tokenCache.set(token, { exp: Date.now() + 60_000, userId });
    return { ok: true, userId };
  } catch {
    return { ok: false, status: 502, error: 'Could not verify session with Supabase.' };
  }
}

export async function handleApi(req, res, pathname) {
  const route = pathname.replace(/^\/api\/?/, '').replace(/\/$/, '');
  try {
    res.setHeader('access-control-allow-origin', '*');
    res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
    res.setHeader('access-control-allow-headers', 'content-type, authorization');
    if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
    if (route === 'config' && req.method === 'GET') return send(res, 200, publicConfig());
    if (route === 'health') return send(res, 200, { ok: true });
    if (route === 'handshake') return send(res, 200, await handshake());
    if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
    const ai = {
      'ai/transcribe': gemini.transcribe, 'ai/interpret': gemini.interpret, 'ai/tts': gemini.speak,
      'ai/vision': gemini.vision, 'ai/embed': gemini.embed,
    };
    if (ai[route]) {
      const check = await verifyUser(req, readEnv());
      if (!check.ok) return send(res, check.status, { error: check.error, code: 'AUTH_REQUIRED' });
      if (!checkRateLimit(check.userId)) {
        return send(res, 429, { error: 'Too many AI requests. Please wait a moment.', code: 'RATE_LIMITED' });
      }
      const body = await readBody(req);
      return send(res, 200, await ai[route](body));
    }
    return send(res, 404, { error: 'Not found' });
  } catch (err) {
    if (err?.code === 'AI_UNAVAILABLE') return send(res, 503, { error: err.message, code: 'AI_UNAVAILABLE' });
    console.error('[api]', route, err?.message || err);
    return send(res, err?.status && err.status < 600 ? 502 : 500, { error: err?.message || 'Server error' });
  }
}
