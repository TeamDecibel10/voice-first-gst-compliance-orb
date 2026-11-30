import { useCallback, useRef, useState } from 'react';

export interface Recorded { base64: string; mime: string }

/** Web recorder (MediaRecorder). `onLevel` receives the live microphone level (0..1) to drive the Bolo spectrum. */
export function useRecorder(onLevel?: (v: number) => void) {
  const [recording, setRecording] = useState(false);
  const mr = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stream = useRef<MediaStream | null>(null);
  const meter = useRef<{ ctx: AudioContext; iv: ReturnType<typeof setInterval> } | null>(null);
  const cb = useRef(onLevel); cb.current = onLevel;

  const supported = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

  const stopMeter = () => {
    if (meter.current) { clearInterval(meter.current.iv); meter.current.ctx.close().catch(() => {}); meter.current = null; }
    cb.current?.(0);
  };

  const start = useCallback(async () => {
    if (!supported) throw new Error('Microphone is not available in this browser (HTTPS or localhost required).');
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.current = s;
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((m) => MediaRecorder.isTypeSupported(m));
    const r = new MediaRecorder(s, mime ? { mimeType: mime } : undefined);
    chunks.current = [];
    r.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data); };
    r.start();
    mr.current = r;
    try {
      const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
      const ctx: AudioContext = new Ctx();
      const an = ctx.createAnalyser(); an.fftSize = 512;
      ctx.createMediaStreamSource(s).connect(an);
      const buf = new Uint8Array(an.fftSize);
      const iv = setInterval(() => {
        an.getByteTimeDomainData(buf);
        let sum = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
        cb.current?.(Math.min(1, Math.sqrt(sum / buf.length) * 5));
      }, 50);
      meter.current = { ctx, iv };
    } catch { /* metering unavailable — spectrum falls back to its idle animation */ }
    setRecording(true);
  }, [supported]);

  const stop = useCallback(() => new Promise<Recorded>((resolve, reject) => {
    const r = mr.current;
    if (!r) return reject(new Error('Not recording'));
    r.onstop = async () => {
      stream.current?.getTracks().forEach((t) => t.stop());
      stopMeter();
      setRecording(false);
      const blob = new Blob(chunks.current, { type: r.mimeType || 'audio/webm' });
      const buf = new Uint8Array(await blob.arrayBuffer());
      let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      resolve({ base64: btoa(bin), mime: (r.mimeType || 'audio/webm').split(';')[0] });
    };
    r.stop();
  }), []);

  const cancel = useCallback(() => {
    try { mr.current?.stop(); } catch {}
    stream.current?.getTracks().forEach((t) => t.stop());
    stopMeter();
    setRecording(false);
  }, []);

  return { supported, recording, start, stop, cancel };
}
