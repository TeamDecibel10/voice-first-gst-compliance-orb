import type { Db, Item, Txn, TxnLine, Expense } from '@/types';
import { r2 } from './format';

export const period = (d: string) => d.slice(0, 7);
export const sum = <T,>(a: T[], f: (x: T) => number) => r2(a.reduce((s, x) => s + f(x), 0));

export function buildLine(item: { id: string; name: string; hsn: string; gstRate: number }, qty: number, rate: number, interState: boolean): TxnLine {
  const taxable = r2(qty * rate);
  const tax = r2((taxable * item.gstRate) / 100);
  return { itemId: item.id, name: item.name, hsn: item.hsn, qty, rate, gstRate: item.gstRate, taxable,
    cgst: interState ? 0 : r2(tax / 2), sgst: interState ? 0 : r2(tax / 2), igst: interState ? tax : 0 };
}
export function totalsOf(lines: TxnLine[]) {
  const taxable = sum(lines, (l) => l.taxable), cgst = sum(lines, (l) => l.cgst), sgst = sum(lines, (l) => l.sgst), igst = sum(lines, (l) => l.igst);
  return { taxable, cgst, sgst, igst, total: r2(taxable + cgst + sgst + igst) };
}

export interface GstSummary {
  period: string;
  outward: { taxable: number; cgst: number; sgst: number; igst: number; count: number; b2bCount: number; b2cCount: number };
  itc: { cgst: number; sgst: number; igst: number; fromPurchases: number; fromExpenses: number };
  outputTax: number; itcTotal: number; netPayable: number; carryForward: number;
  cash: { igst: number; cgst: number; sgst: number }; carry: { igst: number; cgst: number; sgst: number };
}

/** GST ITC utilisation order: IGST credit → IGST, CGST, SGST; CGST credit → CGST, IGST; SGST credit → SGST, IGST. */
export function utilize(out: { igst: number; cgst: number; sgst: number }, itc: { igst: number; cgst: number; sgst: number }) {
  const o = { ...out }, c = { ...itc };
  const use = (head: 'igst' | 'cgst' | 'sgst', from: ('igst' | 'cgst' | 'sgst')[]) => {
    for (const f of from) { const x = Math.min(o[head], c[f]); o[head] = r2(o[head] - x); c[f] = r2(c[f] - x); }
  };
  use('igst', ['igst', 'cgst', 'sgst']);
  use('cgst', ['cgst', 'igst']);
  use('sgst', ['sgst', 'igst']);
  return { cash: o, carry: c };
}
export function gstSummary(db: Db, p: string): GstSummary {
  const sales = db.sales.filter((s) => period(s.date) === p);
  const purchases = db.purchases.filter((s) => period(s.date) === p);
  const expenses = db.expenses.filter((e) => period(e.date) === p);
  const outward = { taxable: sum(sales, (s) => s.taxable), cgst: sum(sales, (s) => s.cgst), sgst: sum(sales, (s) => s.sgst),
    igst: sum(sales, (s) => s.igst), count: sales.length, b2bCount: sales.filter((s) => s.partyGstin).length,
    b2cCount: sales.filter((s) => !s.partyGstin).length };
  const pItc = { cgst: sum(purchases, (s) => s.cgst), sgst: sum(purchases, (s) => s.sgst), igst: sum(purchases, (s) => s.igst) };
  const eItc = sum(expenses, (e) => e.gstAmount);
  const itc = { cgst: r2(pItc.cgst + eItc / 2), sgst: r2(pItc.sgst + eItc / 2), igst: pItc.igst,
    fromPurchases: r2(pItc.cgst + pItc.sgst + pItc.igst), fromExpenses: eItc };
  const outputTax = r2(outward.cgst + outward.sgst + outward.igst);
  const itcTotal = r2(itc.cgst + itc.sgst + itc.igst);
  const u = utilize({ igst: outward.igst, cgst: outward.cgst, sgst: outward.sgst }, { igst: itc.igst, cgst: itc.cgst, sgst: itc.sgst });
  return { period: p, outward, itc, outputTax, itcTotal, netPayable: r2(u.cash.igst + u.cash.cgst + u.cash.sgst),
    carryForward: r2(u.carry.igst + u.carry.cgst + u.carry.sgst), cash: u.cash, carry: u.carry };
}

export function periodsInDb(db: Db): string[] {
  const set = new Set<string>();
  [...db.sales, ...db.purchases, ...db.expenses].forEach((t) => set.add(period(t.date)));
  return [...set].sort();
}

export function stockStatus(i: Item): 'out' | 'low' | 'ok' {
  return i.stock <= 0 ? 'out' : i.stock <= i.reorderLevel ? 'low' : 'ok';
}

export interface Stats {
  today: string; monthKey: string; quarterKey: string;
  isComposition: boolean; compositionRate: number;
  salesToday: number; salesMonth: number; salesPrevMonth: number; purchasesMonth: number; expensesMonth: number;
  profitMonth: number; salesYtd: number; purchasesYtd: number; expensesYtd: number; profitYtd: number;
  stockValue: number; stockUnits: number; lowStock: Item[]; outOfStock: Item[];
  receivables: number; payables: number; txCountMonth: number;
  monthly: { period: string; sales: number; purchases: number; expenses: number }[];
  topItems: { item: Item; qty: number; revenue: number }[];
  gst: GstSummary;
  comp: CompositionSummary;
}
export function computeStats(db: Db, today: string): Stats {
  const monthKey = period(today);
  const quarterKey = quarterOf(today);
  const isComposition = db.business.gstScheme === 'composition';
  const compositionRate = db.business.compositionRate ?? 1;
  const prev = (() => { const [y, m] = monthKey.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; })();
  const inMonth = <T extends { date: string }>(a: T[], k: string) => a.filter((x) => period(x.date) === k);
  const salesM = inMonth(db.sales, monthKey);
  const purM = inMonth(db.purchases, monthKey);
  const expM = inMonth(db.expenses, monthKey);
  const salesMonth = sum(salesM, (s) => s.taxable), purchasesMonth = sum(purM, (s) => s.taxable);
  const expensesMonth = sum(expM, (e) => e.amount - e.gstAmount);
  const cogsOf = (list: Txn[]) => sum(list, (s) => sum(s.lines, (l) => l.qty * (db.items.find((i) => i.id === l.itemId)?.costPrice ?? l.rate)));
  const months = periodsInDb(db);
  const monthly = months.map((p) => ({ period: p, sales: sum(inMonth(db.sales, p), (s) => s.taxable),
    purchases: sum(inMonth(db.purchases, p), (s) => s.taxable),
    expenses: sum(inMonth(db.expenses, p), (e) => e.amount - e.gstAmount) }));
  const salesYtd = sum(db.sales, (s) => s.taxable), purchasesYtd = sum(db.purchases, (s) => s.taxable);
  const expensesYtd = sum(db.expenses, (e) => e.amount - e.gstAmount);
  const byItem = new Map<string, { qty: number; revenue: number }>();
  for (const s of db.sales) if (period(s.date) >= period(today).slice(0, 4) + '-01') for (const l of s.lines) {
    const c = byItem.get(l.itemId) ?? { qty: 0, revenue: 0 }; c.qty += l.qty; c.revenue += l.taxable; byItem.set(l.itemId, c);
  }
  const topItems = [...byItem.entries()].map(([id, v]) => ({ item: db.items.find((i) => i.id === id)!, ...v }))
    .filter((x) => x.item).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  return {
    today, monthKey, quarterKey, isComposition, compositionRate,
    salesToday: sum(db.sales.filter((s) => s.date === today), (s) => s.total),
    salesMonth, salesPrevMonth: sum(inMonth(db.sales, prev), (s) => s.taxable), purchasesMonth, expensesMonth,
    // Profit = sales − cost of goods sold − operating expenses (ex-GST)
    profitMonth: r2(salesMonth - cogsOf(salesM) - expensesMonth),
    salesYtd, purchasesYtd, expensesYtd, profitYtd: r2(salesYtd - cogsOf(db.sales) - expensesYtd),
    stockValue: sum(db.items, (i) => i.stock * i.costPrice), stockUnits: sum(db.items, (i) => i.stock),
    lowStock: db.items.filter((i) => stockStatus(i) === 'low'), outOfStock: db.items.filter((i) => stockStatus(i) === 'out'),
    receivables: sum(db.sales.filter((s) => s.status === 'pending'), (s) => s.total),
    payables: sum(db.purchases.filter((s) => s.status === 'pending'), (s) => s.total),
    txCountMonth: salesM.length + purM.length + expM.length,
    monthly, topItems, gst: gstSummary(db, monthKey), comp: compositionSummary(db, quarterKey),
  };
}

export function expenseNet(e: Expense) { return r2(e.amount - e.gstAmount); }

export function quarterOf(dateOrMonth: string): string {
  const y = dateOrMonth.slice(0, 4);
  const m = Number(dateOrMonth.slice(5, 7));
  return `${y}-Q${Math.ceil(m / 3)}`;
}
const Q_MONTHS = ['', 'Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Oct–Dec'];
export const quarterLabel = (q: string) => `${Q_MONTHS[Number(q.slice(6))]} ${q.slice(0, 4)}`;
export const quarterShort = (q: string) => `${Q_MONTHS[Number(q.slice(6))]} ${q.slice(2, 4)}`;
export function quartersInDb(db: Db): string[] {
  const set = new Set<string>();
  [...db.sales, ...db.purchases, ...db.expenses].forEach((t) => set.add(quarterOf(t.date)));
  if (!set.size) set.add(quarterOf(db.meta.asOf));
  return [...set].sort();
}

export interface CompositionSummary {
  quarter: string; rate: number; turnover: number; cgst: number; sgst: number; netPayable: number;
  count: number; interStateCount: number;
}
export function compositionSummary(db: Db, quarter: string): CompositionSummary {
  const rate = db.business.compositionRate ?? 1;
  const sales = db.sales.filter((s) => quarterOf(s.date) === quarter);
  const turnover = sum(sales, (s) => s.taxable);
  const tax = r2((turnover * rate) / 100);
  const half = r2(tax / 2);
  return { quarter, rate, turnover, cgst: half, sgst: r2(tax - half), netPayable: tax,
    count: sales.length, interStateCount: sales.filter((s) => s.interState).length };
}
export function compositionEligibility(db: Db) {
  const salesYtd = sum(db.sales, (s) => s.taxable);
  const interStateCount = db.sales.filter((s) => s.interState).length;
  return { turnoverOk: salesYtd <= 15000000, salesYtd, interStateCount };
}

export function dueDateFor(type: 'GSTR-1' | 'GSTR-3B' | 'CMP-08', p: string) {
  if (type === 'CMP-08') {
    const y = Number(p.slice(0, 4)), q = Number(p.slice(6));
    const endMonth = q * 3;
    const ny = endMonth === 12 ? y + 1 : y, nm = endMonth === 12 ? 1 : endMonth + 1;
    return `${ny}-${String(nm).padStart(2, '0')}-18`;
  }
  const [y, m] = p.split('-').map(Number);
  const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
  return `${ny}-${String(nm).padStart(2, '0')}-${type === 'GSTR-1' ? '11' : '20'}`;
}
export function filingFor(db: Db, type: 'GSTR-1' | 'GSTR-3B' | 'CMP-08', p: string) {
  return db.gstFilings.find((f) => f.type === type && f.period === p)
    ?? { id: `ret_${type.replace('-', '')}_${p}`, type, period: p, dueDate: dueDateFor(type, p), status: 'pending' as const, filedOn: null, arn: null };
}
