import React, { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { Easing, FadeInDown, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Icon, Press, Txt, success, tap, type IconName } from '@/components/ui';
import { BoloOrb, type OrbMode } from '@/components/BoloOrb';
import { bolo, font, radius } from '@/theme';
import { useData } from '@/store/Data';
import { useRecorder } from '@/lib/useRecorder';
import { aiCaps, interpret, transcribe, tts, type Turn } from '@/lib/ai';
import { buildContext, detectTopic, localInterpret, tryHarness, type Topic } from '@/lib/localIntent';
import { findItem } from '@/lib/match';
import { playWav, speakNative, stopSpeaking } from '@/lib/speak';
import { voiceBus } from '@/lib/voiceBus';
import { dateLabel, money, uid } from '@/lib/format';
import type { Intent } from '@/types';

type Phase = 'idle' | 'listening' | 'thinking' | 'done';

const INTENT_LABEL: Record<Intent['intent'], string> = {
  add_sale: 'Sale',
  add_purchase: 'Purchase',
  add_expense: 'Expense',
  add_item: 'New Item',
  adjust_stock: 'Stock Update',
  add_reminder: 'Reminder',
  gst_file: 'GST Filing',
  navigate: 'Navigation',
  query: 'Insight',
  unknown: 'Bolo',
};

interface SessionTurn {
  id: string;
  heard: string;
  intent: Intent;
  applied?: boolean;
  savedMsg?: string;
}

/** Compact icon-only badge: Thunderbolt for Harness (0 tokens), Robot for Gemini Agent. */
function SourceIcon({ source, small }: { source?: Intent['source']; small?: boolean }) {
  const isAgent = source === 'gemini';
  const box = small ? 22 : 26;
  const iconSz = small ? 13 : 15;
  return (
    <View
      accessibilityLabel={isAgent ? 'Gemini Agent' : 'Harness'}
      style={{
        width: box, height: box, borderRadius: box / 2, alignItems: 'center', justifyContent: 'center',
        backgroundColor: isAgent ? 'rgba(167,139,250,0.20)' : 'rgba(45,212,191,0.16)',
        borderWidth: 1, borderColor: isAgent ? 'rgba(167,139,250,0.45)' : 'rgba(45,212,191,0.38)',
      }}>
      {isAgent
        ? <MaterialCommunityIcons name="robot-outline" size={iconSz} color="#DDD6FE" />
        : <Icon name="flash" size={iconSz} color={bolo.teal} />}
    </View>
  );
}

/** Continuous right-to-left looping marquee of compact suggestion pills. */
function Marquee({ items, onPick }: { items: { icon: IconName; text: string }[]; onPick: (t: string) => void }) {
  const [copyW, setCopyW] = useState(0);
  const x = useSharedValue(0);

  useEffect(() => {
    if (copyW <= 0) return;
    cancelAnimation(x);
    x.value = 0;
    x.value = withRepeat(withTiming(-copyW, { duration: Math.max(8000, Math.round((copyW / 38) * 1000)), easing: Easing.linear }), -1, false);
    return () => cancelAnimation(x);
  }, [copyW, items]);

  const trackStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const renderRow = (keyPrefix: string, measure?: boolean) => (
    <View
      key={keyPrefix}
      onLayout={measure ? (e) => { const w = Math.round(e.nativeEvent.layout.width); if (w > 0 && w !== copyW) setCopyW(w); } : undefined}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 8 }}>
      {items.map((s) => (
        <Press key={`${keyPrefix}-${s.text}`} onPress={() => onPick(s.text)} scale={0.95}
          style={{ height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(45,212,191,0.22)', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name={s.icon} size={13} color={bolo.teal} />
          <Txt v="tiny" color="rgba(255,255,255,0.88)" numberOfLines={1} style={{ fontSize: 12, fontWeight: '600' }}>{s.text}</Txt>
        </Press>
      ))}
    </View>
  );

  return (
    <View style={{ height: 44, overflow: 'hidden' }}>
      <ScrollView horizontal scrollEnabled={false} showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ alignItems: 'center' }}>
        <Animated.View style={[{ flexDirection: 'row', alignItems: 'center' }, trackStyle]}>
          {renderRow('a', true)}
          {copyW > 0 ? renderRow('b') : null}
        </Animated.View>
      </ScrollView>
    </View>
  );
}

export default function Bolo() {
  const { ctx, hint } = useLocalSearchParams<{ ctx?: string; hint?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { db, stats, today, adjustStock, addReminder, addExpense, addTxn, isDemo } = useData();

  // Real audio level (mic while listening, TTS output while speaking) drives the orb spectrum + Auto-mode VAD.
  const level = useSharedValue(0);
  const autoRef = useRef(false);
  const heardSpeechRef = useRef(false);
  const silenceSinceRef = useRef<number | null>(null);
  const listenStartRef = useRef(0);
  const stopAndProcessRef = useRef<() => void>(() => {});
  const cancelSilentRef = useRef<() => void>(() => {});
  const autoResumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unmountedRef = useRef(false);

  const setLevel = (v: number) => {
    level.value = withTiming(v, { duration: 90 });
    if (phaseRef.current !== 'listening') return;
    const now = Date.now();
    const pauseMs = autoRef.current ? 1600 : 2500;
    const noSpeechMs = 5000;
    if (v >= 0.09) {
      heardSpeechRef.current = true;
      silenceSinceRef.current = null;
    } else if (heardSpeechRef.current) {
      if (silenceSinceRef.current === null) silenceSinceRef.current = now;
      else if (now - silenceSinceRef.current >= pauseMs) {
        silenceSinceRef.current = null;
        heardSpeechRef.current = false;
        stopAndProcessRef.current();
      }
    } else if (listenStartRef.current && now - listenStartRef.current >= noSpeechMs) {
      // Guardrail: if nothing is heard for 5s, stop listening cleanly without burning STT tokens
      listenStartRef.current = 0;
      cancelSilentRef.current();
    }
  };

  const rec = useRecorder(setLevel);
  const caps = aiCaps();
  const voiceReady = caps.stt && caps.chat && rec.supported;

  const [phase, setPhase] = useState<Phase>('idle');
  const [autoMode, setAutoMode] = useState(false);
  const [text, setText] = useState('');
  const [heard, setHeard] = useState('');
  const [sessionTurns, setSessionTurns] = useState<SessionTurn[]>([]);
  const [note, setNote] = useState('');
  const [secs, setSecs] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [unconf, setUnconf] = useState(false);

  const turns = useRef<Turn[]>([]);
  const lastTopic = useRef<Topic>(null);
  const phaseRef = useRef<Phase>('idle'); phaseRef.current = phase;
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const unconfTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<any>(null);
  const historyScrollRef = useRef<any>(null);
  const closing = useRef(false);
  autoRef.current = autoMode;

  const latestTurn = sessionTurns.length ? sessionTurns[sessionTurns.length - 1] : null;
  const olderTurns = sessionTurns.length > 1 ? sessionTurns.slice(0, -1) : [];
  const intent = latestTurn?.intent ?? null;

  // Choreographed fluid entrance & exit animations (UI thread)
  const bgOp = useSharedValue(0);
  const orbOp = useSharedValue(0);
  const orbScale = useSharedValue(0.76);
  const orbY = useSharedValue(26);
  const dockOp = useSharedValue(0);
  const dockY = useSharedValue(28);
  const topOp = useSharedValue(0);

  useEffect(() => {
    const ease = Easing.out(Easing.cubic);
    bgOp.value = withTiming(1, { duration: 300, easing: ease });
    orbOp.value = withDelay(40, withTiming(1, { duration: 320, easing: ease }));
    orbScale.value = withDelay(40, withSpring(1, { damping: 18, stiffness: 165, mass: 0.85 }));
    orbY.value = withDelay(40, withSpring(0, { damping: 18, stiffness: 165, mass: 0.85 }));
    topOp.value = withDelay(110, withTiming(1, { duration: 260, easing: ease }));
    dockOp.value = withDelay(120, withTiming(1, { duration: 300, easing: ease }));
    dockY.value = withDelay(120, withTiming(0, { duration: 340, easing: ease }));
    return () => {
      unmountedRef.current = true;
      autoRef.current = false;
      stopSpeaking();
      if (timer.current) clearInterval(timer.current);
      if (unconfTimer.current) clearTimeout(unconfTimer.current);
      if (autoResumeTimer.current) clearTimeout(autoResumeTimer.current);
      rec.cancel();
    };
  }, []);

  // Scroll the older-conversation stack behind the orb to show the most recent stacked entry
  useEffect(() => {
    if (olderTurns.length > 0) {
      setTimeout(() => historyScrollRef.current?.scrollToEnd?.({ animated: true }), 80);
    }
  }, [olderTurns.length]);

  const bgAnim = useAnimatedStyle(() => ({ opacity: bgOp.value }));
  const orbAnim = useAnimatedStyle(() => ({ opacity: orbOp.value, transform: [{ translateY: orbY.value }, { scale: orbScale.value }] }));
  const topAnim = useAnimatedStyle(() => ({ opacity: topOp.value }));
  const dockAnim = useAnimatedStyle(() => ({ opacity: dockOp.value, transform: [{ translateY: dockY.value }] }));

  const suggestions = useMemo<{ icon: IconName; text: string }[]>(() => [
    { icon: 'stats-chart', text: 'Today’s sales' },
    { icon: 'cart', text: 'Sold 2 boAt Airdopes on UPI' },
    { icon: 'download', text: 'Bought 10 USB-C cables from Chandni' },
    { icon: 'cube', text: 'How many power banks do we have?' },
    { icon: 'alert-circle', text: 'Which items need restock?' },
    { icon: 'wallet', text: 'Paid 8500 for electricity' },
    { icon: 'document-text', text: 'What is my GST payable?' },
    { icon: 'send', text: stats.isComposition ? 'File CMP-08' : 'File GSTR-3B' },
    { icon: 'trending-up', text: 'Show profit this month' },
    { icon: 'help-circle', text: 'What is ITC?' },
    { icon: 'alarm', text: 'Remind me to pay rent tomorrow' },
  ], [stats.isComposition]);

  /** Smooth fluid exit back to the underlying screen (clears session stack on unmount). */
  const leave = (after?: () => void) => {
    if (closing.current) return;
    closing.current = true;
    autoRef.current = false;
    setAutoMode(false);
    if (autoResumeTimer.current) clearTimeout(autoResumeTimer.current);
    if (timer.current) clearInterval(timer.current);
    rec.cancel();
    stopSpeaking();
    const ease = Easing.in(Easing.cubic);
    bgOp.value = withTiming(0, { duration: 220, easing: ease });
    orbOp.value = withTiming(0, { duration: 190, easing: ease });
    orbScale.value = withTiming(0.86, { duration: 210, easing: ease });
    orbY.value = withTiming(16, { duration: 210, easing: ease });
    topOp.value = withTiming(0, { duration: 160, easing: ease });
    dockOp.value = withTiming(0, { duration: 180, easing: ease });
    dockY.value = withTiming(22, { duration: 200, easing: ease });
    setTimeout(() => {
      if (router.canGoBack()) router.back();
      else router.replace('/(tabs)/home');
      if (after) setTimeout(after, 80);
    }, 220);
  };

  /** Speaks via Gemini TTS when available, seamlessly falling back to native device voice if quota-limited/offline. */
  const speak = async (reply: string) => {
    if (!reply.trim()) return;
    setSpeaking(true);
    try {
      let playedGemini = false;
      if (aiCaps().tts) {
        try {
          const r = await tts(reply, 'female');
          await playWav(r.audio, setLevel);
          playedGemini = true;
        } catch {
          // Gemini TTS quota exceeded or unavailable → fall back to native device voice
        }
      }
      if (!playedGemini && !closing.current && !unmountedRef.current) {
        await speakNative(reply, setLevel);
      }
    } finally {
      setSpeaking(false);
      setLevel(0);
    }
  };

  const scheduleAutoListen = (delayMs = 450) => {
    if (autoResumeTimer.current) clearTimeout(autoResumeTimer.current);
    autoResumeTimer.current = setTimeout(() => {
      if (autoRef.current && !closing.current && !unmountedRef.current && phaseRef.current !== 'listening' && phaseRef.current !== 'thinking') {
        startListening();
      }
    }, delayMs);
  };

  const understand = async (utterance: string, viaVoice: boolean) => {
    setPhase('thinking'); setHeard(utterance); setNote(''); setUnconf(false);
    let result: Intent;
    // 1. Pre-agent harness fast-path (guardrails + deterministic intent = 0 Gemini tokens)
    const harnessed = tryHarness(utterance, db, stats, lastTopic.current);
    if (harnessed) {
      result = harnessed;
    } else if (aiCaps().chat) {
      // 2. Escalate to Gemini Agent with smartly pruned context
      try { result = await interpret(utterance, buildContext(db, stats, utterance), hint, turns.current); }
      catch (e: any) { result = localInterpret(utterance, db, stats, lastTopic.current); setNote(`Gemini unavailable (${e.message}). Used harness.`); }
    } else {
      result = localInterpret(utterance, db, stats, lastTopic.current);
    }

    // Conversation memory & session-only response stack
    turns.current = [...turns.current, { user: utterance, bolo: result.reply }].slice(-6);
    lastTopic.current = detectTopic(utterance) ?? lastTopic.current;
    setSessionTurns((prev) => [...prev, { id: uid('trn'), heard: utterance, intent: result }]);
    setPhase('done');
    success();

    if (result.intent === 'navigate' && result.target) {
      setAutoMode(false);
      setTimeout(() => navigate(result.target!), 500);
      return;
    }

    // Auto-speak only when hands-free Auto mode is enabled; otherwise show text and let the user tap the speaker icon.
    if (autoRef.current && result.reply) {
      await speak(result.reply);
      if (autoRef.current && !closing.current && !unmountedRef.current) {
        scheduleAutoListen(400);
      }
    }
  };

  const navigate = (t: string) => { leave(() => router.replace(`/(tabs)/${t}` as any)); };

  const showUnconfigured = () => {
    setUnconf(true); setNote('');
    if (unconfTimer.current) clearTimeout(unconfTimer.current);
    unconfTimer.current = setTimeout(() => setUnconf(false), 7000);
  };

  const stopAndProcess = async () => {
    if (phaseRef.current !== 'listening') return;
    if (timer.current) clearInterval(timer.current);
    setPhase('thinking');
    try {
      const r = await rec.stop();
      const { text: t } = await transcribe(r.base64, r.mime);
      if (!t.trim()) {
        setPhase(sessionTurns.length ? 'done' : 'idle');
        setNote(autoRef.current ? 'Didn’t catch that — listening again…' : 'I did not hear anything. Tap the orb and try again.');
        if (autoRef.current) scheduleAutoListen(900);
        return;
      }
      await understand(t, true);
    } catch (e: any) {
      setPhase(sessionTurns.length ? 'done' : 'idle');
      setNote(e.message || 'Could not process audio. Try typing instead.');
      if (autoRef.current) setAutoMode(false);
    }
  };

  const startListening = async () => {
    if (!voiceReady) { showUnconfigured(); return; }
    if (autoResumeTimer.current) clearTimeout(autoResumeTimer.current);
    stopSpeaking(); setNote(''); setHeard(''); setUnconf(false);
    heardSpeechRef.current = false;
    silenceSinceRef.current = null;
    listenStartRef.current = Date.now();
    try {
      await rec.start(); setPhase('listening'); setSecs(0);
      if (timer.current) clearInterval(timer.current);
      timer.current = setInterval(() => setSecs((s) => { if (s >= 29) { stopAndProcess(); } return s + 1; }), 1000);
    } catch (e: any) {
      setPhase(sessionTurns.length ? 'done' : 'idle');
      setAutoMode(false);
      setNote(e.message || 'Cannot access the microphone');
    }
  };

  stopAndProcessRef.current = stopAndProcess;
  cancelSilentRef.current = () => {
    if (timer.current) clearInterval(timer.current);
    rec.cancel();
    const wasAuto = autoRef.current;
    setPhase(sessionTurns.length ? 'done' : 'idle');
    setAutoMode(false);
    setNote(wasAuto ? 'Auto paused — no speech detected for 5s.' : 'No speech detected — tap the orb to try again.');
  };

  const toggleAuto = () => {
    tap();
    if (autoMode) {
      autoRef.current = false;
      setAutoMode(false);
      if (autoResumeTimer.current) clearTimeout(autoResumeTimer.current);
      if (phaseRef.current === 'listening') {
        if (timer.current) clearInterval(timer.current);
        rec.cancel();
        setPhase(sessionTurns.length ? 'done' : 'idle');
      }
      stopSpeaking();
      return;
    }
    if (!voiceReady) { showUnconfigured(); return; }
    autoRef.current = true;
    setAutoMode(true);
    startListening();
  };

  const toggleMic = async () => {
    if (!voiceReady) { tap(); showUnconfigured(); return; }
    tap();
    if (phaseRef.current === 'listening') { await stopAndProcess(); return; }
    await startListening();
  };

  const submitText = (t = text) => { if (!t.trim()) return; setText(''); understand(t.trim(), false); };

  const markLatestApplied = (msg?: string) => {
    setSessionTurns((prev) => prev.map((t, idx) => (idx === prev.length - 1 ? { ...t, applied: true, savedMsg: msg } : t)));
  };

  // ── confirmation actions for latest turn
  const route = (i: Intent): { pathname: string; params?: Record<string, string> } | null => {
    switch (i.intent) {
      case 'add_sale': return { pathname: '/txn/new', params: { type: 'sale' } };
      case 'add_purchase': return { pathname: '/txn/new', params: { type: 'purchase' } };
      case 'add_expense': return { pathname: '/txn/new', params: { type: 'expense' } };
      case 'add_item': return { pathname: '/item/form' };
      case 'gst_file': return { pathname: '/gst-filing', params: { ...(i.gst?.returnType ? { type: i.gst.returnType } : {}), ...(i.gst?.period ? { period: i.gst.period } : {}), ...(i.gst?.confirm ? { confirm: '1' } : {}) } };
      default: return null;
    }
  };
  const review = () => {
    if (!intent) return;
    const r = route(intent); if (!r) return;
    leave(() => {
      if (ctx === 'form' && voiceBus.publish(intent)) return;
      voiceBus.set(intent);
      router.push(r as any);
    });
  };
  const execute = () => {
    if (!intent) return;
    if (intent.intent === 'adjust_stock' && intent.adjust) {
      const it = findItem(intent.adjust.item, db.items);
      if (it) { adjustStock(it.id, intent.adjust.delta); markLatestApplied('Stock updated'); success(); }
    } else if (intent.intent === 'add_reminder' && intent.reminder) {
      addReminder({ title: intent.reminder.title, dueDate: intent.reminder.dueDate, type: 'other', description: 'Added by voice' }); markLatestApplied('Reminder added'); success();
    }
  };

  /** Inline confirm: record simple expenses / sales / purchases right here, no form needed. */
  const quick = useMemo(() => {
    if (!intent) return null;
    if (intent.intent === 'add_expense' && intent.expense && intent.expense.amount > 0) return 'expense' as const;
    if ((intent.intent === 'add_sale' || intent.intent === 'add_purchase') && intent.lines?.length
      && intent.lines.every((l) => findItem(l.item, db.items))) return (intent.intent === 'add_sale' ? 'sale' : 'purchase') as 'sale' | 'purchase';
    return null;
  }, [intent, db.items]);

  const quickSave = () => {
    if (!intent || !quick) return;
    try {
      if (quick === 'expense' && intent.expense) {
        const e = addExpense({ date: today, category: intent.expense.category, description: intent.expense.description || intent.expense.category,
          amount: intent.expense.amount, gstAmount: 0, paymentMode: intent.paymentMode ?? 'Cash', vendor: intent.expense.vendor ?? undefined });
        markLatestApplied(`Expense saved · ${money(e.amount)}`);
      } else if (quick !== 'expense') {
        const lines = intent.lines!.map((l) => {
          const it = findItem(l.item, db.items)!;
          return { itemId: it.id, qty: l.qty || 1, rate: l.rate ?? (quick === 'sale' ? it.sellPrice : it.costPrice) };
        });
        const t = addTxn({ type: quick, date: today, partyName: intent.party ?? '', interState: false, lines, paymentMode: intent.paymentMode ?? (quick === 'sale' ? 'UPI' : 'Bank Transfer'), status: 'paid' });
        markLatestApplied(`${quick === 'sale' ? 'Sale' : 'Purchase'} saved · ${t.invoiceNo} · ${money(t.total)}`);
      }
      success();
    } catch (e: any) { setNote(e.message || 'Could not save'); }
  };

  const preview = useMemo(() => {
    if (!intent) return null;
    if ((intent.intent === 'add_sale' || intent.intent === 'add_purchase') && intent.lines?.length) {
      return { title: intent.intent === 'add_sale' ? 'Sale' : 'Purchase', rows: intent.lines.map((l) => { const it = findItem(l.item, db.items); return { l: `${l.qty} × ${it?.name ?? l.item}`, r: it ? '' : 'not in inventory' }; }),
        extra: [intent.party && `${intent.intent === 'add_sale' ? 'Customer' : 'Supplier'}: ${intent.party}`, intent.paymentMode && `Payment: ${intent.paymentMode}`].filter(Boolean) as string[] };
    }
    if (intent.intent === 'add_expense' && intent.expense) return { title: 'Expense', rows: [{ l: intent.expense.category, r: money(intent.expense.amount) }], extra: [intent.expense.description] };
    if (intent.intent === 'add_item' && intent.item) return { title: 'New item', rows: [{ l: intent.item.name, r: intent.item.sellPrice ? money(intent.item.sellPrice) : '' }], extra: intent.item.stock ? [`Opening stock: ${intent.item.stock}`] : [] };
    if (intent.intent === 'adjust_stock' && intent.adjust) { const it = findItem(intent.adjust.item, db.items); return { title: 'Stock adjustment', rows: [{ l: it?.name ?? intent.adjust.item, r: `${intent.adjust.delta > 0 ? '+' : ''}${intent.adjust.delta}` }], extra: it ? [`Now ${it.stock} → ${Math.max(0, it.stock + intent.adjust.delta)}`] : ['Item not found'] }; }
    if (intent.intent === 'add_reminder' && intent.reminder) return { title: 'Reminder', rows: [{ l: intent.reminder.title, r: dateLabel(intent.reminder.dueDate) }], extra: [] };
    if (intent.intent === 'gst_file') return { title: 'GST filing', rows: [{ l: intent.gst?.returnType ?? 'Select return', r: intent.gst?.period ?? '' }], extra: [] };
    return null;
  }, [intent, db.items]);

  const actionable = intent && route(intent);
  const executable = intent && (intent.intent === 'adjust_stock' || intent.intent === 'add_reminder');
  const canAdjust = intent?.intent !== 'adjust_stock' || !!(intent.adjust && findItem(intent.adjust.item, db.items));

  const mode: OrbMode = unconf ? 'error' : phase === 'listening' ? 'listening' : phase === 'thinking' ? 'thinking' : speaking ? 'speaking' : 'idle';
  const showLatest = !!latestTurn && !unconf;
  const isWaitingForTap = !unconf && phase !== 'listening' && phase !== 'thinking' && !speaking;

  const title = unconf ? 'Secrets not configured'
    : phase === 'listening' ? 'Listening…'
    : phase === 'thinking' ? 'Thinking…'
    : speaking ? 'Speaking…'
    : sessionTurns.length > 0 ? 'Tap to speak again' : 'Tap to speak';

  const sub = unconf
    ? (isDemo
      ? 'Gemini voice unlocks after login with API secrets set. Type a command below or tap a suggestion.'
      : 'Gemini API secrets are missing on the server. Type a command below or use the store.')
    : phase === 'listening' ? (autoMode ? `Hands-free · auto-stops when you pause · ${secs}s` : `Go ahead, speak naturally · ${secs}s`)
    : phase === 'thinking' ? (heard ? `“${heard}”` : 'Processing your voice')
    : sessionTurns.length === 0 ? 'Ask about sales, stock, expenses or GST'
    : '';

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: 'transparent' }}>
      {/* Animated transparent frosted blur over the underlying screen */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, bgAnim]}>
        <BlurView
          intensity={Platform.OS === 'ios' ? 48 : 38}
          tint="dark"
          experimentalBlurMethod="dimezisBlurView"
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={['rgba(2,16,20,0.62)', 'rgba(4,37,43,0.70)', 'rgba(2,16,20,0.80)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={{ position: 'absolute', left: -80, right: -80, bottom: -260, height: 420, borderRadius: 400, backgroundColor: unconf ? 'rgba(251,113,133,0.12)' : 'rgba(45,212,191,0.12)' }} />
      </Animated.View>

      {/* Top bar: Auto conversation toggle (left) + Store & Close pill (right) */}
      <Animated.View style={[{ paddingTop: insets.top + 12, paddingHorizontal: 18, paddingBottom: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, topAnim]}>
        <Press onPress={toggleAuto} hitSlop={8} testID="bolo-auto"
          style={{
            height: 40, paddingHorizontal: 13, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 7,
            backgroundColor: autoMode ? 'rgba(45,212,191,0.18)' : 'rgba(255,255,255,0.09)',
            borderWidth: 1, borderColor: autoMode ? 'rgba(45,212,191,0.65)' : 'rgba(255,255,255,0.18)',
          }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: autoMode ? bolo.teal : 'rgba(255,255,255,0.35)' }} />
          <Icon name="infinite" size={16} color={autoMode ? bolo.teal : 'rgba(255,255,255,0.82)'} />
          <Txt v="small" color={autoMode ? bolo.teal : 'rgba(255,255,255,0.85)'} style={{ fontWeight: '700' }}>Auto</Txt>
        </Press>

        <Press onPress={() => leave()} hitSlop={10} testID="bolo-close"
          style={{ height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.10)', borderWidth: 1, borderColor: 'rgba(45,212,191,0.28)', flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <Icon name="storefront-outline" size={16} color="#fff" />
          <Txt v="small" color="#fff" style={{ fontWeight: '700' }}>Store</Txt>
          <View style={{ width: 1, height: 14, backgroundColor: 'rgba(255,255,255,0.22)' }} />
          <Icon name="close" size={17} color="#fff" />
        </Press>
      </Animated.View>

      {/* Main conversation surface: older turns stacked behind orb (top) → BoloOrb (center) → latest response (below orb) */}
      <View style={{ flex: 1 }}>
        {/* Older conversation history stack above BoloOrb (session-scoped, scrollable) */}
        {olderTurns.length > 0 && (
          <View style={{ maxHeight: 160, paddingHorizontal: 18, paddingTop: 6 }}>
            <ScrollView
              ref={historyScrollRef}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 8, paddingBottom: 6 }}>
              {olderTurns.map((t) => (
                <View key={t.id} style={{ backgroundColor: 'rgba(4,24,30,0.48)', borderWidth: 1, borderColor: 'rgba(45,212,191,0.14)', borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 9, gap: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                    <SourceIcon source={t.intent.source} small />
                    <Txt v="tiny" color="rgba(255,255,255,0.58)" numberOfLines={1} style={{ flex: 1 }}>“{t.heard}”</Txt>
                    {t.applied ? <Icon name="checkmark-circle" size={14} color={bolo.teal} /> : null}
                  </View>
                  <Txt v="small" color="rgba(255,255,255,0.84)" numberOfLines={2}>{t.savedMsg || t.intent.reply}</Txt>
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {/* BoloOrb + centered status + latest response directly underneath */}
        <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 6, gap: 6 }}>
          <Animated.View style={[{ alignItems: 'center', gap: 6 }, orbAnim]}>
            <BoloOrb mode={mode} size={210} compact={showLatest} onPress={toggleMic} level={level} live={phase === 'listening' || speaking} />
            <View style={{ alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: -8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                {isWaitingForTap ? <Icon name="mic-outline" size={16} color={bolo.teal} /> : null}
                <Txt v="h2" color={unconf ? bolo.rose : '#fff'} style={{ fontSize: 18, lineHeight: 23, fontWeight: '700', textAlign: 'center' }}>{title}</Txt>
              </View>
              {sub ? <Txt v="small" color="rgba(255,255,255,0.68)" style={{ textAlign: 'center', fontSize: 13, lineHeight: 18, maxWidth: 300 }}>{sub}</Txt> : null}
              {note && !unconf ? <Txt v="small" color="#FDBA74" style={{ textAlign: 'center', fontSize: 12.5, maxWidth: 300 }}>{note}</Txt> : null}
            </View>
          </Animated.View>

          {showLatest && latestTurn && intent && (
            <Animated.View key={latestTurn.id} entering={FadeInDown.duration(300)} style={{ alignSelf: 'stretch', gap: 10, marginTop: 6 }}>
              <View style={{ backgroundColor: 'rgba(4,24,30,0.74)', borderWidth: 1, borderColor: bolo.glassBorder, padding: 14, borderRadius: radius.lg, gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <SourceIcon source={intent.source} />
                  <Txt v="tiny" color="rgba(255,255,255,0.62)" style={{ flex: 1, letterSpacing: 0.4 }}>{INTENT_LABEL[intent.intent] ?? 'Bolo'}</Txt>
                  <Press onPress={() => (speaking ? (stopSpeaking(), setSpeaking(false)) : speak(intent.reply))} hitSlop={8}>
                    <Icon name={speaking ? 'volume-high' : 'volume-medium-outline'} size={19} color={bolo.teal} />
                  </Press>
                </View>
                {latestTurn.heard ? <Txt v="small" color="rgba(255,255,255,0.6)">“{latestTurn.heard}”</Txt> : null}
                <Txt v="body" color="#fff" style={{ fontSize: 15.5, lineHeight: 22, fontWeight: '600' }} selectable>{intent.reply}</Txt>
              </View>
              {preview && (
                <View style={{ borderWidth: 1, borderColor: bolo.glassBorder, borderRadius: radius.lg, padding: 14, gap: 8, backgroundColor: 'rgba(4,24,30,0.58)' }}>
                  <Txt v="label" color="rgba(255,255,255,0.55)">{preview.title}</Txt>
                  {preview.rows.map((r, i) => <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}><Txt v="h3" color="#fff" style={{ flex: 1 }}>{r.l}</Txt><Txt v="h3" color={r.r === 'not in inventory' ? bolo.rose : '#fff'}>{r.r}</Txt></View>)}
                  {preview.extra.map((e, i) => <Txt key={i} v="small" color="rgba(255,255,255,0.6)">{e}</Txt>)}
                </View>
              )}
              {latestTurn.applied ? (
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', padding: 8 }}><Icon name="checkmark-circle" size={22} color={bolo.teal} /><Txt v="h3" color={bolo.teal}>{latestTurn.savedMsg || 'Done'}</Txt></View>
              ) : quick ? (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Press onPress={review} style={{ flex: 1, height: 50, borderRadius: radius.lg, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1.5, borderColor: bolo.glassBorder, alignItems: 'center', justifyContent: 'center' }}>
                    <Txt v="h3" color="#fff">Edit in form</Txt>
                  </Press>
                  <Button title="Confirm & save" icon="checkmark-circle" style={{ flex: 1.4, height: 50 }} onPress={quickSave} />
                </View>
              ) : actionable ? (
                <Button title={intent.intent === 'gst_file' ? 'Open GST filing' : 'Review & confirm'} icon="arrow-forward-circle" onPress={review} />
              ) : executable ? (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Press onPress={() => setSessionTurns((prev) => prev.slice(0, -1))} style={{ flex: 1, height: 50, borderRadius: radius.lg, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1.5, borderColor: bolo.glassBorder, alignItems: 'center', justifyContent: 'center' }}>
                    <Txt v="h3" color="#fff">Cancel</Txt>
                  </Press>
                  <Button title="Confirm" icon="checkmark" style={{ flex: 1.4, height: 50 }} disabled={!canAdjust} onPress={execute} />
                </View>
              ) : null}
            </Animated.View>
          )}
        </ScrollView>
      </View>

      {/* Continuous right-to-left looping suggestions marquee + input dock */}
      <Animated.View style={dockAnim}>
        <Marquee items={suggestions} onPick={submitText} />

        <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 12) + 4, alignItems: 'center' }}>
          <Press onPress={() => inputRef.current?.focus()} style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: bolo.glassBorder, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="keypad-outline" size={21} color={bolo.teal} />
          </Press>
          <View style={{ flex: 1, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: bolo.glassBorder, justifyContent: 'center', paddingHorizontal: 16 }}>
            <TextInput ref={inputRef} value={text} onChangeText={setText} onSubmitEditing={() => submitText()} placeholder="Or type a command…" placeholderTextColor="rgba(255,255,255,0.48)" returnKeyType="send"
              style={[{ fontSize: 15, fontWeight: '600', color: '#fff', fontFamily: font.family }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]} />
          </View>
          <Press onPress={() => submitText()} disabled={!text.trim()} style={{ width: 48, height: 48, borderRadius: 24, overflow: 'hidden' }}>
            <LinearGradient colors={['#2DD4BF', '#0D9488']} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="paper-plane" size={19} color="#04151A" />
            </LinearGradient>
          </Press>
        </View>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}
