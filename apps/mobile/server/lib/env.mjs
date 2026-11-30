// Reads configuration from process.env at request time (so Docker / Vercel runtime env works).
const val = (k) => {
  const v = (process.env[k] ?? '').trim();
  return v && !/(^|\/\/)(your[-_]|<|changeme|placeholder)/i.test(v) ? v : '';
};

export function readEnv() {
  const supabaseUrl = val('SUPABASE_URL') || val('EXPO_PUBLIC_SUPABASE_URL');
  const supabaseAnonKey = val('SUPABASE_ANON_KEY') || val('EXPO_PUBLIC_SUPABASE_ANON_KEY');
  return {
    supabaseUrl,
    supabaseAnonKey,
    geminiApiKey: val('GEMINI_API_KEY'),
    models: {
      stt: val('GEMINI_MODEL_STT'),
      chat: val('GEMINI_MODEL_CHAT'),
      vision: val('GEMINI_MODEL_VISION'),
      tts: val('GEMINI_MODEL_TTS'),
      embed: val('GEMINI_MODEL_EMBED'),
    },
    voices: { female: val('GEMINI_TTS_VOICE_FEMALE'), male: val('GEMINI_TTS_VOICE_MALE') },
    showHandshake: (process.env.SHOW_HANDSHAKE_BUTTON ?? process.env.EXPO_PUBLIC_SHOW_HANDSHAKE_BUTTON ?? '')
      .toString().trim().toLowerCase() === 'true',
  };
}

/** Public, non-secret capability description sent to the client. */
export function publicConfig() {
  const e = readEnv();
  const k = !!e.geminiApiKey;
  const cap = {
    stt: k && !!e.models.stt,
    chat: k && !!e.models.chat,
    vision: k && !!e.models.vision,
    tts: k && !!e.models.tts && !!(e.voices.female || e.voices.male),
    embed: k && !!e.models.embed,
  };
  return {
    supabase: e.supabaseUrl && e.supabaseAnonKey ? { url: e.supabaseUrl, anonKey: e.supabaseAnonKey } : null,
    showHandshake: e.showHandshake,
    ai: { ...cap, voices: { female: !!e.voices.female, male: !!e.voices.male } },
  };
}
