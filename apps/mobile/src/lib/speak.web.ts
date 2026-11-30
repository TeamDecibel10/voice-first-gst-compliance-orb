let current: HTMLAudioElement | null = null;
let cancelFn: (() => void) | null = null;

/** Plays Gemini TTS audio. Resolves when playback ends. `onLevel` receives the real output level (0..1). */
export function playWav(base64: string, onLevel?: (v: number) => void): Promise<void> {
  stopSpeaking();
  return new Promise<void>((resolve) => {
    const a = new Audio(`data:audio/wav;base64,${base64}`);
    current = a;
    let ctx: AudioContext | null = null;
    let iv: ReturnType<typeof setInterval> | null = null;
    let done = false;
    const finish = () => {
      if (done) return; done = true;
      if (iv) clearInterval(iv);
      onLevel?.(0);
      ctx?.close().catch(() => {});
      if (current === a) current = null;
      cancelFn = null;
      resolve();
    };
    cancelFn = finish;
    try {
      const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
      ctx = new Ctx();
      ctx!.resume().catch(() => {});
      const src = ctx!.createMediaElementSource(a);
      const an = ctx!.createAnalyser(); an.fftSize = 512;
      src.connect(an); an.connect(ctx!.destination);
      const buf = new Uint8Array(an.fftSize);
      iv = setInterval(() => {
        an.getByteTimeDomainData(buf);
        let sum = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
        onLevel?.(Math.min(1, Math.sqrt(sum / buf.length) * 4.5));
      }, 50);
    } catch {
      const t0 = Date.now();
      iv = setInterval(() => onLevel?.(0.3 + 0.5 * Math.abs(Math.sin((Date.now() - t0) / 140))), 70);
    }
    a.onended = finish; a.onerror = finish;
    a.play().catch(finish);
  });
}

const FEMALE_IN = /isha|veena|lekha|sangeeta|neerja|heera|aditi|kajal/i;
const FEMALE_EN = /samantha|ava|zoe|karen|moira|tessa|serena|victoria|kate|susan|aria|jenny|zira|google uk english female|female/i;
const MALE_HINT = /\b(rishi|alex|daniel|fred|aaron|arthur|gordon|lee|oliver|thomas|prabhat|male)\b/i;

function pickWebFemaleVoice(): SpeechSynthesisVoice | null {
  try {
    const voices = window.speechSynthesis.getVoices();
    const score = (v: SpeechSynthesisVoice) => {
      const id = `${v.name} ${v.voiceURI}`;
      const lang = (v.lang || '').toLowerCase();
      if (!lang.startsWith('en') || MALE_HINT.test(id)) return -1;
      let s = 0;
      if (lang.includes('in')) s += 40;
      if (FEMALE_IN.test(id)) s += 50;
      else if (FEMALE_EN.test(id)) s += 30;
      if (/natural|neural|google|enhanced/i.test(id)) s += 12;
      return s;
    };
    return [...voices].map((v) => ({ v, s: score(v) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s)[0]?.v ?? null;
  } catch { return null; }
}

/** Browser speech synthesis fallback (prefers natural female voice when Gemini TTS is unavailable/quota-limited). */
export function speakNative(text: string, onLevel?: (v: number) => void): Promise<void> {
  stopSpeaking();
  return new Promise<void>((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return resolve();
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
    cancelFn = () => { try { window.speechSynthesis.cancel(); } catch {} finish(); };
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.slice(0, 600));
      const voice = pickWebFemaleVoice();
      if (voice) { u.voice = voice; u.lang = voice.lang; }
      else u.lang = 'en-IN';
      u.rate = 1.02;
      u.pitch = 1.04;
      u.onend = finish;
      u.onerror = finish;
      window.speechSynthesis.speak(u);
    } catch { finish(); }
  });
}

export function stopSpeaking() {
  cancelFn?.();
  current?.pause();
  current = null;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch {}
  }
}
