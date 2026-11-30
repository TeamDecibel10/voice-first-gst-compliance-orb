import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as FileSystem from 'expo-file-system/legacy';
import * as Speech from 'expo-speech';

let player: AudioPlayer | null = null;
let cancelFn: (() => void) | null = null;

/**
 * Plays Gemini TTS audio (24 kHz mono WAV). Resolves when playback ends.
 * The native player doesn't expose an output level, so `onLevel` receives a natural speech-like
 * envelope that is tied to real playback start/stop and the real clip duration.
 */
export async function playWav(base64: string, onLevel?: (v: number) => void): Promise<void> {
  stopSpeaking();
  const uri = `${FileSystem.cacheDirectory}reply-${Date.now()}.wav`;
  await FileSystem.writeAsStringAsync(uri, base64, { encoding: FileSystem.EncodingType.Base64 });
  await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
  const seconds = Math.max(0.5, (Math.floor((base64.length * 3) / 4) - 44) / 48000);
  return new Promise<void>((resolve) => {
    const p = createAudioPlayer({ uri });
    player = p;
    let done = false;
    const t0 = Date.now();
    const iv = setInterval(() => {
      const t = (Date.now() - t0) / 1000;
      onLevel?.(Math.min(1, 0.3 + 0.5 * Math.abs(Math.sin(t * 7.3)) * (0.65 + 0.35 * Math.random())));
    }, 70);
    const timer = setTimeout(() => finish(), seconds * 1000 + 350);
    const finish = () => {
      if (done) return; done = true;
      clearInterval(iv); clearTimeout(timer); onLevel?.(0);
      try { p.remove(); } catch {}
      if (player === p) player = null;
      cancelFn = null;
      resolve();
    };
    cancelFn = finish;
    p.play();
  });
}

const FEMALE_IN = /isha|veena|lekha|sangeeta|neerja|heera|aditi|kajal|en-in.*(ena|enc|end|female)/i;
const FEMALE_EN = /samantha|ava|zoe|karen|moira|tessa|serena|victoria|kate|susan|aria|jenny|zira|female/i;
const MALE_HINT = /\b(rishi|alex|daniel|fred|aaron|arthur|gordon|lee|oliver|thomas|prabhat|male)\b/i;

let cachedVoiceId: string | undefined | null = null;
async function pickFemaleVoice(): Promise<string | undefined> {
  if (cachedVoiceId !== null) return cachedVoiceId;
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    const score = (v: Speech.Voice) => {
      const id = `${v.name ?? ''} ${v.identifier ?? ''}`;
      const lang = (v.language ?? '').toLowerCase();
      if (!lang.startsWith('en') || MALE_HINT.test(id)) return -1;
      let s = 0;
      if (lang.includes('in')) s += 40;
      if (FEMALE_IN.test(id)) s += 50;
      else if (FEMALE_EN.test(id)) s += 30;
      if (/premium|enhanced|neural/i.test(id)) s += 15;
      return s;
    };
    const best = [...voices].map((v) => ({ v, s: score(v) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s)[0];
    cachedVoiceId = best?.v.identifier;
  } catch {
    cachedVoiceId = undefined;
  }
  return cachedVoiceId;
}

/** Native iOS/Android speech synthesis fallback (prefers natural female voice when Gemini TTS is unavailable/quota-limited). */
export async function speakNative(text: string, onLevel?: (v: number) => void): Promise<void> {
  stopSpeaking();
  await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => {});
  const voice = await pickFemaleVoice();
  return new Promise<void>((resolve) => {
    let done = false;
    const t0 = Date.now();
    const iv = setInterval(() => {
      const t = (Date.now() - t0) / 1000;
      onLevel?.(Math.min(1, 0.28 + 0.52 * Math.abs(Math.sin(t * 7.1)) * (0.65 + 0.35 * Math.random())));
    }, 70);
    const maxMs = Math.max(4000, Math.min(25000, text.length * 110));
    const guard = setTimeout(() => finish(), maxMs);
    const finish = () => {
      if (done) return; done = true;
      clearInterval(iv); clearTimeout(guard); onLevel?.(0);
      cancelFn = null;
      resolve();
    };
    cancelFn = () => { Speech.stop().catch(() => {}); finish(); };
    try {
      Speech.speak(text.slice(0, 600), {
        language: 'en-IN',
        voice,
        rate: 1.0,
        pitch: 1.04,
        onDone: finish,
        onStopped: finish,
        onError: finish,
      });
    } catch { finish(); }
  });
}

export function stopSpeaking() {
  cancelFn?.();
  try { player?.remove(); } catch {}
  player = null;
  Speech.stop().catch(() => {});
}
