import { useEffect, useRef } from 'react';
import type { Intent } from '@/types';
import { voiceBus } from './voiceBus';

/** Lets a form receive an intent produced by the global voice sheet (before or after it opened). */
export function useVoicePrefill(accepts: Intent['intent'][], apply: (i: Intent) => void) {
  const ref = useRef(apply); ref.current = apply;
  const key = accepts.join(',');
  useEffect(() => {
    const pending = voiceBus.take();
    if (pending && accepts.includes(pending.intent)) ref.current(pending);
    else if (pending) voiceBus.set(pending);
    return voiceBus.subscribe((i) => { if (accepts.includes(i.intent)) { ref.current(i); return true; } });
  }, [key]);
}
