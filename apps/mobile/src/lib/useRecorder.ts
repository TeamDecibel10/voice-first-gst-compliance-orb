import { useCallback, useRef, useState } from 'react';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import * as FileSystem from 'expo-file-system/legacy';

export interface Recorded { base64: string; mime: string }

/** Native recorder. `onLevel` receives the live microphone level (0..1, from recorder metering) to drive the Bolo spectrum. */
export function useRecorder(onLevel?: (v: number) => void) {
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const [recording, setRecording] = useState(false);
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);
  const cb = useRef(onLevel); cb.current = onLevel;

  const stopPoll = () => { if (poll.current) { clearInterval(poll.current); poll.current = null; } cb.current?.(0); };

  const start = useCallback(async () => {
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) throw new Error('Microphone permission denied');
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    setRecording(true);
    poll.current = setInterval(() => {
      try {
        const db = (recorder.getStatus() as any).metering as number | undefined; // dBFS: -160 (silence) … 0 (max)
        if (typeof db === 'number') cb.current?.(Math.max(0, Math.min(1, (db + 55) / 55)));
      } catch { /* ignore */ }
    }, 60);
  }, [recorder]);

  const stop = useCallback(async (): Promise<Recorded> => {
    stopPoll();
    await recorder.stop();
    setRecording(false);
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    const uri = recorder.uri;
    if (!uri) throw new Error('No recording captured');
    const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
    return { base64, mime: 'audio/mp4' };
  }, [recorder]);

  const cancel = useCallback(async () => { stopPoll(); try { await recorder.stop(); } catch {} setRecording(false); }, [recorder]);

  return { supported: true, recording, start, stop, cancel };
}
