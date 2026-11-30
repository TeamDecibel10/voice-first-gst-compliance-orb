import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import demoDb from '@/data/db.json';
import type { Db, Expense, GstFiling, Item, PaymentMode, Reminder, Txn } from '@/types';
import { useAuth } from './Auth';
import { useAppConfig } from '@/config/AppConfig';
import { getSupabase } from '@/lib/supabase';
import { buildLine, computeStats, dueDateFor, totalsOf, type Stats } from '@/lib/calc';
import { r2, uid } from '@/lib/format';

const DEMO_KEY = 'decibel_demo_db_v3';
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
export const freshDemo = (): Db => clone(demoDb as unknown as Db);
const realToday = () => new Date().toISOString().slice(0, 10);

export function emptyDb(b: Db['business']): Db {
  const today = realToday();
  const [y, m] = today.split('-').map(Number);
  const nm = (mm: number, yy: number) => (mm > 12 ? [yy + 1, 1] : [yy, mm]);
  const [ny, nmo] = nm(m + 1, y);
  const d = (day: number) => `${ny}-${String(nmo).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const per = `${y}-${String(m).padStart(2, '0')}`;
  return {
    meta: { asOf: today, from: today, currency: 'INR' }, business: b, parties: [], items: [], sales: [], purchases: [],
    expenses: [], gstFilings: [],
    reminders: [
      { id: uid('rem'), title: `File GSTR-1 for ${per}`, description: 'Outward supplies return.', dueDate: d(11), type: 'gst', done: false },
      { id: uid('rem'), title: `File GSTR-3B for ${per}`, description: 'Summary return and tax payment.', dueDate: d(20), type: 'gst', done: false },
    ],
  };
}

export interface TxnInput {
  type: 'sale' | 'purchase'; date: string; partyName: string; partyGstin?: string; interState: boolean;
  lines: { itemId: string; qty: number; rate: number }[]; paymentMode: PaymentMode | string; status: 'paid' | 'pending';
}

interface DataCtx {
  db: Db; today: string; stats: Stats; ready: boolean; needsOnboarding: boolean; isDemo: boolean; saving: boolean;
  addTxn: (i: TxnInput) => Txn;
  addExpense: (e: Omit<Expense, 'id'>) => Expense;
  saveItem: (i: Omit<Item, 'id' | 'sku' | 'createdAt' | 'openingStock'> & { id?: string }) => Item;
  adjustStock: (id: string, delta: number) => void;
  removeItem: (id: string) => void;
  addReminder: (r: Omit<Reminder, 'id' | 'done'>) => void;
  toggleReminder: (id: string) => void;
  fileReturn: (type: GstFiling['type'], period: string) => GstFiling;
  updateScheme: (scheme: 'regular' | 'composition', compositionRate?: number) => void;
  completeOnboarding: (b: Db['business']) => void;
  resetDemo: () => void;
}
const Ctx = createContext<DataCtx>(null as any);
export const useData = () => useContext(Ctx);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { mode, session } = useAuth();
  const cfg = useAppConfig();
  const sb = useMemo(() => getSupabase(cfg.supabase), [cfg.supabase]);
  const [db, setDb] = useState<Db>(() => freshDemo());
  const [ready, setReady] = useState(false);
  const [needsOnboarding, setNeeds] = useState(false);
  const [saving, setSaving] = useState(false);
  const loadedFor = useRef<string>('');
  const dirty = useRef(false);

  // Load data whenever the mode / user changes.
  useEffect(() => {
    let alive = true;
    (async () => {
      if (mode === 'demo') {
        loadedFor.current = 'demo';
        const raw = await AsyncStorage.getItem(DEMO_KEY).catch(() => null);
        let d = freshDemo();
        try { if (raw) d = JSON.parse(raw); } catch { }
        if (!alive) return;
        setDb(d); setNeeds(false); setReady(true);
      } else if (mode === 'user' && sb && session) {
        setReady(false);
        const { data } = await sb.from('workspaces').select('data').eq('user_id', session.user.id).maybeSingle();
        if (!alive) return;
        loadedFor.current = `user:${session.user.id}`;
        if (data?.data) { setDb(data.data as Db); setNeeds(false); }
        else { setDb(emptyDb({ id: uid('biz'), name: '', gstin: '', state: '', stateCode: '', filingFrequency: 'monthly' })); setNeeds(true); }
        setReady(true);
      } else { setReady(false); }
    })();
    return () => { alive = false; };
  }, [mode, sb, session?.user.id]);

  // Persist (debounced).
  useEffect(() => {
    if (!ready || !dirty.current) return;
    const t = setTimeout(async () => {
      dirty.current = false;
      if (mode === 'demo') { AsyncStorage.setItem(DEMO_KEY, JSON.stringify(db)).catch(() => { }); }
      else if (mode === 'user' && sb && session && !needsOnboarding) {
        setSaving(true);
        await sb.from('workspaces').upsert({ user_id: session.user.id, data: db, updated_at: new Date().toISOString() });
        setSaving(false);
      }
    }, 600);
    return () => clearTimeout(t);
  }, [db, ready, mode, sb, session, needsOnboarding]);

  const mutate = useCallback((fn: (d: Db) => Db) => { dirty.current = true; setDb((d) => fn(d)); }, []);
  const today = mode === 'demo' ? db.meta.asOf : realToday();
  const stats = useMemo(() => computeStats(db, today), [db, today]);

  const addTxn = useCallback((i: TxnInput): Txn => {
    if (!i.lines.length) throw new Error('Add at least one item');
    const items = db.items;
    for (const l of i.lines) {
      const it = items.find((x) => x.id === l.itemId);
      if (!it) throw new Error('Item not found');
      if (l.qty <= 0) throw new Error('Quantity must be greater than zero');
      if (i.type === 'sale' && it.stock < l.qty) throw new Error(`Only ${it.stock} ${it.unit} of ${it.name} in stock`);
    }
    const isCompSale = db.business.gstScheme === 'composition' && i.type === 'sale';
    if (isCompSale && i.interState) throw new Error('Inter-state outward sales are not allowed under Composition scheme');
    const lines = i.lines.map((l) => {
      const it = items.find((x) => x.id === l.itemId)!;
      if (isCompSale) return buildLine({ ...it, gstRate: 0 }, l.qty, l.rate, false);
      // sales: rate entered incl. GST (MRP) → convert; purchases: rate excl. GST
      const rate = i.type === 'sale' ? r2(l.rate / (1 + it.gstRate / 100)) : l.rate;
      return buildLine(it, l.qty, rate, i.interState);
    });
    const list = i.type === 'sale' ? db.sales : db.purchases;
    const initials = (db.business.name || 'INV').split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase();
    const fyYear = Number(i.date.slice(5, 7)) >= 4 ? Number(i.date.slice(0, 4)) : Number(i.date.slice(0, 4)) - 1;
    const fy = `${fyYear}-${String((fyYear + 1) % 100).padStart(2, '0')}`;
    const party = db.parties.find((p) => p.name.toLowerCase() === i.partyName.trim().toLowerCase());
    const txn: Txn = {
      id: uid(i.type === 'sale' ? 'sal' : 'pur'), type: i.type, date: i.date,
      invoiceNo: i.type === 'sale' ? `${initials}/${fy}/${String(list.length + 1).padStart(4, '0')}` : `PUR/${fy}/${String(list.length + 1).padStart(4, '0')}`,
      partyId: party?.id ?? null, partyName: i.partyName.trim() || (i.type === 'sale' ? 'Walk-in Customer' : 'Unknown supplier'),
      partyGstin: i.partyGstin || party?.gstin || null, interState: i.interState, lines, ...totalsOf(lines),
      paymentMode: i.paymentMode, status: i.status,
    };
    mutate((d) => {
      const delta = i.type === 'sale' ? -1 : 1;
      const stockMap = new Map<string, number>();
      for (const l of i.lines) stockMap.set(l.itemId, (stockMap.get(l.itemId) ?? 0) + l.qty * delta);
      const updated: Db = {
        ...d,
        items: d.items.map((it) => (stockMap.has(it.id) ? {
          ...it, stock: it.stock + stockMap.get(it.id)!,
          costPrice: i.type === 'purchase' ? (i.lines.find((l) => l.itemId === it.id)?.rate ?? it.costPrice) : it.costPrice
        } : it)),
        parties: party || !txn.partyName || txn.partyName === 'Walk-in Customer' ? d.parties
          : [...d.parties, { id: uid('par'), name: txn.partyName, type: i.type === 'sale' ? 'customer' : 'supplier', gstin: txn.partyGstin }],
      };
      return i.type === 'sale' ? { ...updated, sales: [...d.sales, txn] } : { ...updated, purchases: [...d.purchases, txn] };
    });
    return txn;
  }, [db, mutate]);

  const addExpense = useCallback((e: Omit<Expense, 'id'>) => {
    const exp = { ...e, id: uid('exp') };
    mutate((d) => ({ ...d, expenses: [...d.expenses, exp] }));
    return exp;
  }, [mutate]);

  const saveItem: DataCtx['saveItem'] = useCallback((i) => {
    let result!: Item;
    mutate((d) => {
      if (i.id) {
        const old = d.items.find((x) => x.id === i.id)!;
        result = { ...old, ...i } as Item;
        return { ...d, items: d.items.map((x) => (x.id === i.id ? result : x)) };
      }
      const n = d.items.length + 1;
      result = { ...i, id: uid('itm'), sku: `SKU-${1000 + n}`, createdAt: realToday(), openingStock: i.stock } as Item;
      return { ...d, items: [...d.items, result] };
    });
    return result;
  }, [mutate]);

  const value: DataCtx = {
    db, today, stats, ready, needsOnboarding, isDemo: mode === 'demo', saving,
    addTxn, addExpense, saveItem,
    adjustStock: (id, delta) => mutate((d) => ({ ...d, items: d.items.map((x) => (x.id === id ? { ...x, stock: Math.max(0, x.stock + delta) } : x)) })),
    removeItem: (id) => mutate((d) => ({ ...d, items: d.items.filter((x) => x.id !== id) })),
    addReminder: (r) => mutate((d) => ({ ...d, reminders: [...d.reminders, { ...r, id: uid('rem'), done: false }] })),
    toggleReminder: (id) => mutate((d) => ({ ...d, reminders: d.reminders.map((r) => (r.id === id ? { ...r, done: !r.done } : r)) })),
    fileReturn: (type, period) => {
      const dueDate = dueDateFor(type, period);
      const next = dueDate.slice(0, 7);
      const suffix = type === 'GSTR-1' ? 'A' : type === 'GSTR-3B' ? 'B' : 'C';
      const rec: GstFiling = {
        id: `ret_${type.replace('-', '')}_${period}`, type, period, dueDate,
        status: 'filed', filedOn: today, arn: `AA${db.business.stateCode || '29'}${next.slice(2, 4)}${next.slice(5, 7)}${Math.floor(1e6 + Math.random() * 9e6)}${suffix}`,
      };
      mutate((d) => ({
        ...d,
        gstFilings: [...d.gstFilings.filter((f) => f.id !== rec.id), rec],
        reminders: d.reminders.map((r) => (r.type === 'gst' && r.title.includes(type) && r.dueDate.startsWith(next) ? { ...r, done: true } : r)),
      }));
      return rec;
    },
    updateScheme: (scheme, compositionRate = 1) => mutate((d) => ({
      ...d,
      business: { ...d.business, gstScheme: scheme, compositionRate, filingFrequency: scheme === 'composition' ? 'quarterly' : 'monthly' },
    })),
    completeOnboarding: (b) => { dirty.current = true; setDb((d) => ({ ...emptyDb(b), ...d, business: b })); setNeeds(false); },
    resetDemo: () => { dirty.current = true; setDb(freshDemo()); AsyncStorage.removeItem(DEMO_KEY).catch(() => { }); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
