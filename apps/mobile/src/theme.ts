import { Platform } from 'react-native';

export const colors = {
  // Deep Navy Blue (Primary Header & Active Nav)
  navy: '#0F172A', navyMid: '#1E293B', navySoft: '#EEF2F6', slate: '#94A3B8',
  yellow: '#0F172A', yellowDeep: '#1E293B', yellowSoft: '#EEF2F6',
  // Vibrant Emerald Teal (Hero Sales Card, Mic & Primary Actions)
  green: '#0D9488', greenDark: '#0F766E', greenDeep: '#0F766E', greenBright: '#2DD4BF', greenSoft: '#E6FAF7',
  // Surfaces & Typography (Cool Alabaster canvas + crisp slate borders)
  ink: '#0F172A', text: '#334155', muted: '#64748B', faint: '#94A3B8',
  border: '#E2E8F0', bg: '#F8FAFC', card: '#FFFFFF',
  // Semantic Accents
  red: '#DC2626', redSoft: '#FEE2E2', orange: '#EA580C', orangeSoft: '#FFEDD5',
  blue: '#2563EB', blueSoft: '#DBEAFE', purple: '#7C3AED', purpleSoft: '#EDE9FE',
};
/** Bolo "Jarvis" voice-screen palette (scoped strictly to the voice screen). */
export const bolo = {
  bg0: '#021014', bg1: '#04252B', glass: 'rgba(255,255,255,0.06)', glassBorder: 'rgba(45,212,191,0.22)',
  teal: '#2DD4BF', rose: '#FB7185',
};
export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const FRAME_WIDTH = 430;
export const font = {
  regular: undefined as undefined | string,
  family: Platform.select({ web: 'Inter, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif', default: undefined }),
};
export const shadow = Platform.select({
  web: { boxShadow: '0 2px 10px rgba(15,23,42,0.06)' } as any,
  ios: { shadowColor: '#0F172A', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } },
  default: { elevation: 2 },
})!;
