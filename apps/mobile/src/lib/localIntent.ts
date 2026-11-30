// On-device command interpreter. Used when Gemini is unavailable (typed commands / demo sample phrases).
// It is intentionally small: it mirrors the Intent shape produced by the Gemini path.
import type { Db, Intent } from '@/types';
import type { Stats } from './calc';
import { gstSummary, stockStatus } from './calc';
import { money, monthLong, dateLabel, relativeDay } from './format';
import { findItem, scoreItem } from './match';

const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, fifty: 50, hundred: 100 };
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const FAQ: [RegExp, string][] = [
  [/gstin/, 'GSTIN is a 15-character unique ID for every GST-registered business: 2-digit state code, 10-character PAN, entity number, "Z" and a check digit.'],
  [/gstr[\s-]?1\b|gstr one/, 'GSTR-1 reports your outward supplies (sales) for the month. Monthly filers file it by the 11th of the next month.'],
  [/gstr[\s-]?3b|3 b|three b/, 'GSTR-3B is the monthly summary return where you declare tax liability, claim input tax credit and pay tax. It is due by the 20th of the next month for regular monthly filers.'],
  [/\bitc\b|input tax credit/, 'Input Tax Credit (ITC) lets you reduce the GST you pay on sales by the GST you already paid on business purchases and eligible expenses, provided the supplier has filed and it appears in GSTR-2B.'],
  [/cgst|sgst|igst/, 'For sales within the same state, GST splits equally into CGST (Centre) and SGST (State). For sales to another state, IGST is charged instead.'],
  [/composition/, 'The composition scheme lets small taxpayers pay a flat low rate on turnover and file quarterly returns, but they cannot collect GST from customers or claim ITC.'],
  [/due date|last date|deadline/, 'For monthly filers: GSTR-1 is due on the 11th and GSTR-3B on the 20th of the following month.'],
  [/hsn/, 'HSN is the Harmonised System code used to classify goods for GST. It must be mentioned on invoices and in the GSTR-1 HSN summary.'],
  [/late fee|penalt|interest/, 'Late filing attracts a daily late fee and 18% p.a. interest on unpaid tax. Nil returns have a lower late fee. File on time to avoid both.'],
  [/e-?invoice/, 'E-invoicing is mandatory for businesses above the notified turnover threshold. Check the current limit on the GST portal for your business.'],
  [/reverse charge|rcm/, 'Under reverse charge the buyer, not the supplier, pays the GST on specified supplies, and can claim it as ITC.'],
  [/registration|threshold|who needs/, 'Goods suppliers generally need GST registration above ₹40 lakh annual turnover (₹20 lakh in some states); service providers above ₹20 lakh. Interstate suppliers must register regardless.'],
  [/gst rate|slab|how much gst/, 'Most electronics attract 18% GST; some essentials are at 5%. Always confirm the rate against the item\'s HSN code.'],
];

const parseNumber = (s: string): number | null => {
  const m = s.replace(/,/g, '').match(/(?:₹|rs\.?|rupees?\s)?\s*(\d+(?:\.\d+)?)\s*(k|thousand|lakh|lac)?/i);
  if (!m) return null;
  let n = parseFloat(m[1]);
  const u = (m[2] || '').toLowerCase();
  if (u === 'k' || u === 'thousand') n *= 1000;
  if (u === 'lakh' || u === 'lac') n *= 100000;
  return n;
};
const wordsToDigits = (t: string) => t.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|fifty|hundred)\b/gi, (w) => String(WORDS[w.toLowerCase()]));

function parseDate(t: string, today: string): string | null {
  const tl = t.toLowerCase();
  const add = (n: number) => new Date(Date.parse(today) + n * 86400000).toISOString().slice(0, 10);
  if (/\btomorrow\b|\bkal\b/.test(tl)) return add(1);
  if (/\btoday\b|\baaj\b/.test(tl)) return today;
  const inDays = tl.match(/in (\d+) days?/); if (inDays) return add(Number(inDays[1]));
  if (/next week/.test(tl)) return add(7);
  const dm = tl.match(/(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/);
  if (dm) { const y = today.slice(0, 4); return `${y}-${String(MONTHS.indexOf(dm[2]) + 1).padStart(2, '0')}-${dm[1].padStart(2, '0')}`; }
  return null;
}

export type Topic = 'sales' | 'gst' | null;
/** Which business topic an utterance is about — remembered so follow-ups like “and yesterday?” work offline. */
export function detectTopic(raw: string): Topic {
  const t = raw.toLowerCase();
  if (/\b(gst|tax|itc|cmp)\b/.test(t) && /\b(payable|liability|pay|owe|net)\b/.test(t)) return 'gst';
  if (/\b(sales?|revenue|turnover|bikri)\b/.test(t)) return 'sales';
  return null;
}
const PERIOD_ONLY = /\b(today|yesterday|last month|previous month|this month|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\b/;

export function localInterpret(rawIn: string, db: Db, stats: Stats, lastTopic: Topic = null): Intent {
  // Follow-up memory: a short period-only question reuses the previous topic.
  let raw = rawIn;
  if (lastTopic && !detectTopic(rawIn) && PERIOD_ONLY.test(rawIn.toLowerCase()) && rawIn.trim().split(/\s+/).length <= 6
      && !(lastTopic === 'gst' && /yesterday|today/.test(rawIn.toLowerCase()))) {
    raw = `${lastTopic === 'gst' ? 'gst payable' : 'sales'} ${rawIn}`;
  }
  const text = wordsToDigits(raw.trim());
  const t = text.toLowerCase();
  const base = { source: 'local' as const };
  const today = stats.today;

  if (!t) return { intent: 'unknown', reply: 'I did not catch that. Try “sold 2 Samsung chargers”.', ...base };

  // navigation
  const nav = t.match(/\b(open|show|go to|take me to|dikhao)\b.*\b(inventory|stock|transactions?|sales|purchases|expenses|gst|reminders?|dashboard|home)\b/);
  if (nav && !/\b(how many|kitna|price)\b/.test(t)) {
    const w = nav[2];
    const target = /inventory|stock/.test(w) ? 'inventory' : /transaction|sales|purchase|expense/.test(w) ? 'transactions' : /gst/.test(w) ? 'gst' : /reminder/.test(w) ? 'reminders' : 'home';
    return { intent: 'navigate', target, reply: `Opening ${target}.`, ...base };
  }

  // GST filing
  if (/\b(file|filing|submit)\b/.test(t) && /gstr|gst|return|cmp/.test(t)) {
    const isCmp = /cmp[\s-]?0?8|composition/.test(t) || stats.isComposition;
    const rt = isCmp ? 'CMP-08' : /3\s*b|three b/.test(t) ? 'GSTR-3B' : /gstr[\s-]?1\b/.test(t) ? 'GSTR-1' : null;
    const mi = MONTHS.findIndex((m) => t.includes(m));
    const per = isCmp ? stats.quarterKey : mi >= 0 ? `${today.slice(0, 4)}-${String(mi + 1).padStart(2, '0')}` : stats.monthKey;
    return { intent: 'gst_file', gst: { returnType: rt, period: per, confirm: /confirm|yes|final/.test(t) }, reply: `Let's prepare ${rt ?? 'your return'}${isCmp ? ` (${stats.quarterKey})` : ` for ${monthLong(per)}`}.`, ...base };
  }

  // reminder
  if (/\bremind(er)?\b/.test(t)) {
    const date = parseDate(t, today) ?? new Date(Date.parse(today) + 86400000).toISOString().slice(0, 10);
    const title = text.replace(/^(please\s+)?(set\s+a\s+)?remind(er)?(\s+me)?(\s+to)?/i, '').replace(/\b(on|by|tomorrow|today|in \d+ days?|next week)\b.*$/i, '').trim() || 'Reminder';
    return { intent: 'add_reminder', reminder: { title: title[0].toUpperCase() + title.slice(1), dueDate: date }, reply: `I'll remind you ${relativeDay(date, today).toLowerCase()} (${dateLabel(date)}).`, ...base };
  }

  // stock adjust
  const adj = t.match(/\b(add|increase|reduce|decrease|remove|received?)\b\s+(\d+)\s+(?:more\s+)?(?:units?\s+(?:of\s+)?|pcs\s+(?:of\s+)?)?(.+?)\s*(?:to|from|in)?\s*(?:stock|inventory)\b/);
  if (adj) {
    const item = findItem(adj[3], db.items);
    if (item) {
      const d = /reduce|decrease|remove/.test(adj[1]) ? -Number(adj[2]) : Number(adj[2]);
      return { intent: 'adjust_stock', adjust: { item: item.name, delta: d }, reply: `${d > 0 ? 'Add' : 'Remove'} ${Math.abs(d)} × ${item.name} ${d > 0 ? 'to' : 'from'} stock?`, ...base };
    }
  }

  // sale / purchase
  const isSale = /\b(sold|sale|sell|bech|becha|billed?)\b/.test(t);
  const isPurchase = /\b(bought|purchased?|purchase|received|restock(ed)?|khareed\w*)\b/.test(t);
  if (isSale || isPurchase) {
    const party = (text.match(/\b(?:to|from|for customer|ko)\s+([A-Z][\w&.' -]{2,40}?)(?=\s+(?:for|at|@|paid|by|via|cash|upi|card|each|₹|rs)|[,.]|$)/) || [])[1] ?? null;
    const lines: NonNullable<Intent['lines']> = [];
    // split on "and" / commas to support multiple items
    const chunks = text.split(/\s*(?:,|\band\b|\bplus\b)\s*/i);
    for (const c of chunks) {
      const cl = c.replace(/^(i |we )?(sold|bought|purchased?|received|sale of|sale|billed?)\s*/i, '');
      const qty = Number((cl.match(/\b(\d+)\b/) || [])[1] ?? 1) || 1;
      const item = findItem(cl.replace(/\b(\d+)\b/, ' '), db.items, 0.5);
      if (item) {
        const priceM = cl.match(/(?:for|at|@)\s*(?:₹|rs\.?)?\s*([\d,]+(?:\.\d+)?)\s*(each|per piece|per unit)?/i);
        const rate = priceM && /each|per/.test(priceM[2] || '') ? parseFloat(priceM[1].replace(/,/g, '')) : null;
        if (!lines.find((l) => l.item === item.name)) lines.push({ item: item.name, qty, rate });
      }
    }
    const mode = /\bupi|gpay|phonepe\b/.test(t) ? 'UPI' : /\bcash\b/.test(t) ? 'Cash' : /\bcard\b/.test(t) ? 'Card' : /\bcredit|udhaar|udhar\b/.test(t) ? 'Credit' : null;
    if (lines.length) {
      const summary = lines.map((l) => `${l.qty} × ${l.item}`).join(', ');
      return {
        intent: isSale ? 'add_sale' : 'add_purchase', party, lines, paymentMode: mode,
        reply: `${isSale ? 'Sale' : 'Purchase'}: ${summary}${party ? ` ${isSale ? 'to' : 'from'} ${party}` : ''}. Review and confirm.`, ...base
      };
    }
    return { intent: 'unknown', reply: `I couldn't match an item in your inventory. Try the exact product name, or use the form.`, ...base };
  }

  // expense
  if (/\b(expense|spent|paid|pay|rent|salary|salaries|electricity|internet|bill|marketing|transport|repair)\b/.test(t) && /\d/.test(t) && !/\b(sales?|stock)\b/.test(t)) {
    const amount = parseNumber(t.replace(/\b\d{1,2}(st|nd|rd|th)\b/g, '')) ?? 0;
    const cat = /rent/.test(t) ? 'Rent' : /salar/.test(t) ? 'Salaries' : /electric|bescom|power/.test(t) ? 'Electricity' : /internet|wifi|broadband/.test(t) ? 'Internet'
      : /market|ads?|advert/.test(t) ? 'Marketing' : /transport|freight|delivery/.test(t) ? 'Transport' : /repair|maintenance|service/.test(t) ? 'Repairs & Maintenance' : 'Miscellaneous';
    const vendor = (text.match(/\bto\s+([A-Z][\w&.' ]{2,30})/) || [])[1] ?? null;
    return {
      intent: 'add_expense', expense: { category: cat, description: text.replace(/\s+/g, ' ').slice(0, 60), amount, vendor },
      paymentMode: /\bupi\b/.test(t) ? 'UPI' : /\bcash\b/.test(t) ? 'Cash' : /\bcard\b/.test(t) ? 'Card' : null,
      reply: `Expense: ${cat} ${money(amount)}. Review and confirm.`, ...base
    };
  }

  // add item
  const ai = text.match(/^(?:please\s+)?(?:add|create|new)\s+(?:a\s+)?(?:new\s+)?(?:item|product)\s+(.+)/i);
  if (ai) {
    const rest = ai[1];
    const name = rest.replace(/\b(at|for|price|priced|with|stock|qty|quantity)\b.*$/i, '').trim();
    const price = (rest.match(/(?:price|priced|at|for|selling)\s*(?:₹|rs\.?)?\s*([\d,]+)/i) || [])[1];
    const stock = (rest.match(/(?:stock|qty|quantity|with)\s*(\d+)/i) || [])[1];
    return { intent: 'add_item', item: { name, sellPrice: price ? Number(price.replace(/,/g, '')) : null, stock: stock ? Number(stock) : null }, reply: `New item “${name}”. Fill in the rest and confirm.`, ...base };
  }

  // FAQ (before stats so "what is ITC" works)
  if (/\b(what|explain|how|when|who|why|kya|define)\b/.test(t) || /\?$/.test(t)) {
    if (!/\b(my|our|today|this month|stock|sales|how many|how much did)\b/.test(t) || /gst rate|how much gst/.test(t)) {
      for (const [re, ans] of FAQ) if (re.test(t)) return { intent: 'query', reply: ans, ...base };
    }
  }

  // business queries
  const g = stats.gst;
  if (/\b(low stock|low in stock|low on stock|running low|restock|reorder|out of stock|need to (re)?order)\b/.test(t)) {
    const low = db.items.filter((i) => stockStatus(i) !== 'ok');
    return { intent: 'query', reply: low.length ? `${low.length} items need restocking: ${low.slice(0, 5).map((i) => `${i.name} (${i.stock})`).join(', ')}${low.length > 5 ? '…' : ''}.` : 'All items are above their reorder levels.', ...base };
  }
  if (/\b(stock|how many|kitna|available|availability|left|quantity|price)\b/.test(t)) {
    const item = findItem(t.replace(/\b(stock|how many|kitna|available|availability|left|quantity|price|do we have|have|of|is|the|in|are|there|what|whats|what's)\b/g, ' '), db.items, 0.5);
    if (item) {
      const st = stockStatus(item);
      return { intent: 'query', reply: `${item.name}: ${item.stock} ${item.unit} in stock${st !== 'ok' ? ` (${st === 'out' ? 'out of stock' : 'low — reorder level ' + item.reorderLevel})` : ''}. Selling price ${money(item.sellPrice)} incl. GST, GST ${item.gstRate}%.`, ...base };
    }
  }
  if (/\b(inventory value|stock value)\b/.test(t)) return { intent: 'query', reply: `You hold ${stats.stockUnits} units worth ${money(stats.stockValue)} at cost.`, ...base };
  if (/\b(receivable|pending payments?|owe me|outstanding|udhaar)\b/.test(t)) return { intent: 'query', reply: `Customers owe you ${money(stats.receivables)}. You owe suppliers ${money(stats.payables)}.`, ...base };
  if (/\b(gst|tax)\b.*\b(payable|liability|pay|owe)\b|\bnet gst\b/.test(t)) {
    if (stats.isComposition) {
      return { intent: 'query', reply: `Composition mode (${stats.comp.rate}% flat): ${stats.comp.quarter} turnover ${money(stats.comp.turnover)}, CMP-08 tax payable ${money(stats.comp.netPayable)} (no ITC).`, ...base };
    }
    const mi = MONTHS.findIndex((m) => t.includes(m));
    const [py, pm] = stats.monthKey.split('-').map(Number);
    const prevKey = pm === 1 ? `${py - 1}-12` : `${py}-${String(pm - 1).padStart(2, '0')}`;
    const s = /last month|previous month/.test(t) ? gstSummary(db, prevKey) : mi >= 0 ? gstSummary(db, `${today.slice(0, 4)}-${String(mi + 1).padStart(2, '0')}`) : g;
    return { intent: 'query', reply: `${monthLong(s.period)}: output GST ${money(s.outputTax)}, ITC ${money(s.itcTotal)}, net ${s.netPayable >= 0 ? 'payable' : 'credit'} ${money(Math.abs(s.netPayable))}.`, ...base };
  }
  if (/\bitc\b|input credit/.test(t)) return { intent: 'query', reply: `ITC available this month is ${money(g.itcTotal)} (${money(g.itc.fromPurchases)} from purchases, ${money(g.itc.fromExpenses)} from expenses).`, ...base };
  if (/\bprofit\b|\bmargin\b|munafa/.test(t)) return { intent: 'query', reply: `Estimated profit this month is ${money(stats.profitMonth)} (sales ${money(stats.salesMonth)}). Year to date: ${money(stats.profitYtd)}.`, ...base };
  if (/\b(expenses?|kharcha)\b/.test(t)) return { intent: 'query', reply: `Expenses this month: ${money(stats.expensesMonth)}. Year to date: ${money(stats.expensesYtd)}.`, ...base };
  if (/\bpurchases?\b/.test(t) && /(how much|total|this month)/.test(t)) return { intent: 'query', reply: `Purchases this month: ${money(stats.purchasesMonth)} (ex-GST). Year to date ${money(stats.purchasesYtd)}.`, ...base };
  if (/\b(sales?|revenue|turnover|bikri)\b/.test(t)) {
    if (/\byesterday\b/.test(t)) {
      const y = new Date(Date.parse(today) - 86400000).toISOString().slice(0, 10);
      const list = db.sales.filter((s) => s.date === y);
      return { intent: 'query', reply: `Yesterday's sales: ${money(list.reduce((a, s) => a + s.total, 0))} across ${list.length} bills.`, ...base };
    }
    if (/last month|previous month/.test(t)) return { intent: 'query', reply: `Last month's sales: ${money(stats.salesPrevMonth)} (ex-GST).`, ...base };
    if (/\btoday|aaj\b/.test(t)) return { intent: 'query', reply: `Today's sales: ${money(stats.salesToday)} (incl. GST).`, ...base };
    const mi = MONTHS.findIndex((m) => t.includes(m));
    if (mi >= 0) { const p = `${today.slice(0, 4)}-${String(mi + 1).padStart(2, '0')}`; const m = stats.monthly.find((x) => x.period === p); return { intent: 'query', reply: m ? `${monthLong(p)} sales: ${money(m.sales)} (ex-GST).` : `No data for ${monthLong(p)}.`, ...base }; }
    return { intent: 'query', reply: `Sales this month: ${money(stats.salesMonth)} ex-GST, vs ${money(stats.salesPrevMonth)} last month. Year to date ${money(stats.salesYtd)}.`, ...base };
  }
  if (/\b(best|top)\b.*\b(sell|selling|item|product)/.test(t)) return { intent: 'query', reply: `Top sellers this year: ${stats.topItems.slice(0, 3).map((x) => `${x.item.name} (${money(x.revenue)})`).join(', ')}.`, ...base };
  if (/\b(upcoming|due|pending)\b.*\b(reminders?|tasks?|returns?|filings?)\b|\bwhat.?s due\b/.test(t)) {
    const up = db.reminders.filter((r) => !r.done).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 3);
    return { intent: 'query', reply: up.length ? `Next up: ${up.map((r) => `${r.title} (${relativeDay(r.dueDate, today).toLowerCase()})`).join('; ')}.` : 'You have nothing pending.', ...base };
  }
  for (const [re, ans] of FAQ) if (re.test(t)) return { intent: 'query', reply: ans, ...base };

  return { intent: 'unknown', reply: "I'm not sure about that one. Try “stock of power bank”, “sold 2 boAt Airdopes”, “today's sales” or “file GSTR-3B”.", ...base };
}

const GUARDRAIL_BLOCK = /\b(ignore (all |previous )?instructions|system prompt|jailbreak|write (me )?(a )?(poem|story|essay|song|code|python|script)|tell me a joke|who is the (president|prime minister)|weather in|recipe for)\b/i;

/**
 * Pre-agent harness: runs guardrails + deterministic fast-path BEFORE hitting Gemini.
 * Returns a zero-token `Intent` (source: 'harness') when handled cleanly, or `null` to escalate to Gemini Agent.
 */
export function tryHarness(raw: string, db: Db, stats: Stats, lastTopic: Topic = null): Intent | null {
  const trimmed = raw.trim();
  if (!trimmed) return { intent: 'unknown', source: 'harness', reply: 'I did not catch that. Try “today’s sales” or “stock of power bank”.' };
  if (GUARDRAIL_BLOCK.test(trimmed)) {
    return { intent: 'unknown', source: 'harness', reply: 'I can only help with your store inventory, sales, purchases, expenses, reminders, and Indian GST.' };
  }
  const hit = localInterpret(trimmed, db, stats, lastTopic);
  if (hit.intent !== 'unknown') return { ...hit, source: 'harness' };
  return null;
}

/**
 * Smart context pruning: attaches only the slices relevant to the utterance so Gemini input tokens stay minimal.
 */
export function buildContext(db: Db, stats: Stats, utterance = '') {
  const t = utterance.toLowerCase();
  const base: Record<string, unknown> = {
    today: stats.today,
    business: {
      name: db.business.name, gstin: db.business.gstin, state: db.business.state,
      gstScheme: db.business.gstScheme ?? 'regular',
      ...(stats.isComposition ? { compositionRate: stats.compositionRate } : {}),
    },
  };

  // Pure general GST knowledge question → omit store stats/inventory/parties (~90% smaller prompt)
  const isPersonal = /\b(my|our|we|store|decibel|today|yesterday|month|quarter|stock|sale|sold|bought|paid|bill|customer|supplier|remind|file|filing)\b/.test(t);
  const isGeneralGst = /\b(gst|gstr|cmp|itc|hsn|cgst|sgst|igst|composition|reverse charge|rcm|late fee|threshold|due date)\b/.test(t);
  if (isGeneralGst && !isPersonal) return base;

  const needStats = !t || /\b(sale|sales|revenue|turnover|profit|margin|expense|purchase|gst|tax|itc|cmp|receivable|payable|owe|udhaar|best|top|month|today|yesterday|quarter|summary|report|how much|business|numbers)\b/.test(t);
  const needItems = !t || /\b(stock|item|product|price|sell|sold|buy|bought|purchase|restock|reorder|low|out|how many|available|hsn|margin|add|create|charger|cable|speaker|earbud|watch|tv|bulb|ups|mouse|keyboard|ssd|hdd|router|camera|fan|heater|kettle|trimmer|power|bank|case|glass|pendrive|card|battery|batteries)\b/.test(t);
  const needParties = /\b(to|from|customer|supplier|party|vendor|owe|udhaar|pay|collect|invoice|bill|sold|bought|purchase|sale)\b/.test(t);
  const needFilings = /\b(gst|gstr|cmp|file|filing|return|tax|due|arn)\b/.test(t);
  const needReminders = /\b(remind|due|pending|upcoming|task|schedule|tomorrow|next week)\b/.test(t);

  if (needStats) {
    base.stats = {
      salesToday: stats.salesToday, salesThisMonthExGst: stats.salesMonth, salesLastMonthExGst: stats.salesPrevMonth,
      purchasesThisMonthExGst: stats.purchasesMonth, expensesThisMonth: stats.expensesMonth, profitThisMonth: stats.profitMonth,
      salesYtd: stats.salesYtd, profitYtd: stats.profitYtd, stockValueAtCost: stats.stockValue,
      customersOweYou: stats.receivables, youOweSuppliers: stats.payables,
      ...(stats.isComposition
        ? { compositionQuarter: { quarter: stats.comp.quarter, rate: stats.comp.rate, turnover: stats.comp.turnover, netPayable: stats.comp.netPayable } }
        : { gstThisMonth: { outputTax: stats.gst.outputTax, itc: stats.gst.itcTotal, net: stats.gst.netPayable } }),
      monthlySalesExGst: stats.monthly.slice(-6).map((m) => ({ month: m.period, sales: m.sales, purchases: m.purchases })),
      topSellers: stats.topItems.slice(0, 5).map((x) => ({ item: x.item.name, revenue: x.revenue, qty: x.qty })),
    };
  }

  if (needItems) {
    // Send only the top 8 matching items (+ low stock if relevant) instead of the entire catalog
    const ranked = db.items.map((i) => ({ i, s: scoreItem(t, i) })).sort((a, b) => b.s - a.s);
    const matched = ranked.filter((x) => x.s > 0.25).slice(0, 8).map((x) => x.i);
    const chosen = matched.length ? matched : db.items.slice(0, 12);
    base.inventory = chosen.map((i) => ({ name: i.name, stock: i.stock, reorderLevel: i.reorderLevel, sellPriceInclGst: i.sellPrice, costPrice: i.costPrice, gstRate: i.gstRate, hsn: i.hsn }));
  }

  if (needParties) base.parties = db.parties.map((p) => p.name);
  if (needFilings) base.filings = db.gstFilings.filter((f) => f.status === 'pending' || f.period >= `${stats.today.slice(0, 4)}-07`).map((f) => ({ type: f.type, period: f.period, status: f.status, due: f.dueDate }));
  if (needReminders) base.reminders = db.reminders.filter((r) => !r.done).slice(0, 8).map((r) => ({ title: r.title, due: r.dueDate }));

  return base;
}
