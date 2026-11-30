// Tiny bridge between the global voice sheet and whichever form/screen should receive the parsed intent.
import type { Intent } from '@/types';

type Listener = (i: Intent) => boolean | void;
let pending: Intent | null = null;
const listeners = new Set<Listener>();

export const voiceBus = {
  publish(i: Intent) { for (const l of [...listeners]) if (l(i)) { pending = null; return true; } pending = i; return false; },
  subscribe(l: Listener) { listeners.add(l); return () => { listeners.delete(l); }; },
  take(): Intent | null { const p = pending; pending = null; return p; },
  set(i: Intent) { pending = i; },
};
