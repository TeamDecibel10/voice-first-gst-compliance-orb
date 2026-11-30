// Deterministic generator for src/data/db.json (Decibel Electronics demo store).
// Run: pnpm seed   — output is committed, so this is only needed to regenerate.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(__dirname, '../src/data/db.json');

function rng(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20260101);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
const r2 = (n) => Math.round(n * 100) / 100;

const CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function gstinCheck(base) {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v = CHARS.indexOf(base[i]) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(v / 36) + (v % 36);
  }
  return CHARS[(36 - (sum % 36)) % 36];
}
const mkGstin = (stateCode, pan) => { const b = `${stateCode}${pan}1Z`; return b + gstinCheck(b); };

const TODAY = '2026-11-29';
const START = new Date('2026-01-01T00:00:00Z');
const END = new Date(TODAY + 'T00:00:00Z');
const iso = (d) => d.toISOString().slice(0, 10);

const business = {
  id: 'biz_decibel',
  name: 'Decibel Electronics',
  legalName: 'Decibel Electronics & Appliances',
  ownerName: 'Srikanth Vanapalli',
  gstin: mkGstin('37', 'AAFPD4821K'),
  pan: 'AAFPD4821K',
  state: 'Andhra Pradesh',
  stateCode: '37',
  address: 'NTR Complex, Vijayawada, Andhra Pradesh',
  phone: '+91 98450 12345',
  email: 'accounts@decibel-electronics.in',
  filingFrequency: 'quarterly',
  gstScheme: 'composition',
  compositionRate: 1,
  registeredOn: '2022-04-01',
};

// [name, category, hsn, gstRate, unit, cost, sell, openingStock, reorder, supplierIdx]
const catalog = [
  ['boAt Rockerz 450 Headphones', 'Audio', '85183000', 18, 'pcs', 1050, 1499, 14, 6, 0],
  ['boAt Airdopes 141 Earbuds', 'Audio', '85183000', 18, 'pcs', 780, 1199, 20, 8, 0],
  ['JBL Go 3 Bluetooth Speaker', 'Audio', '85182200', 18, 'pcs', 1750, 2499, 10, 4, 1],
  ['Sony SRS-XB100 Speaker', 'Audio', '85182200', 18, 'pcs', 3200, 4290, 6, 3, 1],
  ['Zebronics Soundbar 2.1', 'Audio', '85182900', 18, 'pcs', 3350, 4499, 6, 3, 2],
  ['Mi 20000mAh Power Bank', 'Mobile Accessories', '85076000', 18, 'pcs', 1380, 1899, 15, 6, 3],
  ['Ambrane 10000mAh Power Bank', 'Mobile Accessories', '85076000', 18, 'pcs', 720, 999, 18, 8, 3],
  ['Samsung 25W USB-C Charger', 'Mobile Accessories', '85044090', 18, 'pcs', 780, 1199, 22, 8, 3],
  ['Anker 20W Fast Charger', 'Mobile Accessories', '85044090', 18, 'pcs', 880, 1299, 16, 6, 3],
  ['USB-C to C Cable 1m', 'Mobile Accessories', '85444999', 18, 'pcs', 130, 299, 60, 20, 3],
  ['Lightning Cable MFi 1m', 'Mobile Accessories', '85444999', 18, 'pcs', 340, 599, 35, 12, 3],
  ['Tempered Glass Universal', 'Mobile Accessories', '70071100', 18, 'pcs', 25, 99, 120, 40, 3],
  ['Silicone Phone Case', 'Mobile Accessories', '39269099', 18, 'pcs', 45, 199, 90, 30, 3],
  ['Logitech M221 Wireless Mouse', 'Computer Peripherals', '84716060', 18, 'pcs', 540, 799, 20, 8, 4],
  ['Logitech K230 Wireless Keyboard', 'Computer Peripherals', '84716060', 18, 'pcs', 1050, 1495, 10, 4, 4],
  ['SanDisk 64GB Pendrive', 'Storage', '85235100', 18, 'pcs', 410, 599, 40, 15, 4],
  ['SanDisk 128GB microSD Card', 'Storage', '85235100', 18, 'pcs', 640, 899, 30, 10, 4],
  ['WD 1TB Portable HDD', 'Storage', '84717020', 18, 'pcs', 3350, 4299, 8, 3, 4],
  ['Samsung 980 500GB SSD', 'Storage', '84717020', 18, 'pcs', 3300, 4199, 8, 3, 4],
  ['TP-Link AC1200 WiFi Router', 'Networking', '85176290', 18, 'pcs', 1480, 1999, 12, 5, 5],
  ['TP-Link 8-Port Switch', 'Networking', '85176290', 18, 'pcs', 780, 1099, 8, 3, 5],
  ['Realme Smart Watch Fit', 'Wearables', '91021990', 18, 'pcs', 1850, 2699, 8, 3, 6],
  ['Noise ColorFit Smartwatch', 'Wearables', '91021990', 18, 'pcs', 1550, 2299, 10, 4, 6],
  ['CP Plus 2MP CCTV Camera', 'Security', '85258900', 18, 'pcs', 1320, 1899, 12, 5, 7],
  ['Wipro 9W LED Bulb (Pack of 4)', 'Lighting', '85395000', 5, 'pack', 290, 449, 50, 20, 8],
  ['Havells 4-Socket Extension Board', 'Electricals', '85366990', 18, 'pcs', 410, 649, 30, 10, 8],
  ['Philips Trimmer BT1232', 'Personal Care', '85102000', 18, 'pcs', 880, 1299, 14, 5, 9],
  ['Prestige 1.5L Electric Kettle', 'Home Appliances', '85161000', 18, 'pcs', 780, 1199, 12, 5, 9],
  ['Bajaj 400mm Table Fan', 'Home Appliances', '84145120', 18, 'pcs', 1480, 2099, 10, 4, 9],
  ['Usha Room Heater 2000W', 'Home Appliances', '85162900', 18, 'pcs', 1550, 2199, 8, 3, 9],
  ['Mi 32" Smart LED TV', 'Televisions', '85287219', 18, 'pcs', 8900, 11999, 6, 2, 2],
  ['Samsung 43" Crystal 4K TV', 'Televisions', '85287219', 18, 'pcs', 24500, 29990, 4, 2, 2],
  ['Luminous 650VA UPS', 'Power Backup', '85044010', 18, 'pcs', 4800, 6299, 5, 2, 8],
  ['Duracell AA Batteries (Pack of 10)', 'Electricals', '85061010', 18, 'pack', 240, 399, 45, 15, 8],
];

const suppliers = [
  ['Sunrise Mobile Distributors', '27', 'AAJCS3321M'],
  ['Metro Audio Traders', '37', 'AABFM7712Q'],
  ['Bharat Display Solutions', '37', 'AACCB5506H'],
  ['Chandni Mobile Accessories', '07', 'AAGFC9044R'],
  ['IT Hub Distribution', '37', 'AAHCI2217D'],
  ['NetLink Wholesale', '37', 'AAECN6603L'],
  ['Wearable World Pvt Ltd', '36', 'AAKCW8120B'],
  ['SecureView Systems', '37', 'AAFCS1975P'],
  ['Kumar Electricals', '37', 'ABDPK4410N'],
  ['HomeEase Appliances', '33', 'AAMCH3085G'],
].map(([name, sc, pan], i) => ({
  id: `sup_${i + 1}`, name, type: 'supplier', stateCode: sc, gstin: mkGstin(sc, pan),
}));

const b2bCustomers = [
  ['Lakeview Apartments Association', '37', 'AAATL5521C'],
  ['BrightPath Coaching Institute', '37', 'AABCB1190F'],
  ['Cafe Rasa Pvt Ltd', '37', 'AAECC7731J'],
  ['TechNest Solutions LLP', '37', 'AAJFT2208A'],
  ['Mehta & Sons Traders', '37', 'AAGFM6642E'],
  ['Green Valley School', '37', 'AAATG4413K'],
].map(([name, sc, pan], i) => ({
  id: `cus_${i + 1}`, name, type: 'customer', stateCode: sc, gstin: mkGstin(sc, pan),
}));
const walkIns = ['Walk-in Customer'];

const items = catalog.map((c, i) => ({
  id: `itm_${String(i + 1).padStart(3, '0')}`,
  sku: `DEC-${String(1000 + i + 1)}`,
  name: c[0], category: c[1], hsn: c[2], gstRate: c[3], unit: c[4],
  costPrice: c[5], sellPrice: c[6], openingStock: c[7], stock: c[7],
  reorderLevel: c[8], supplierId: suppliers[c[9]].id, createdAt: '2026-01-01',
}));

// ---- simulate day by day ----
const purchases = [];
const sales = [];
const expenses = [];
let pCounter = 0, sCounter = 0, eCounter = 0;

const payModes = ['UPI', 'UPI', 'UPI', 'Card', 'Cash', 'Cash'];
const fyCode = '2026-27'; // FY starts April; Jan–Mar belong to 2025-26
const fy = (d) => (d.getUTCMonth() >= 3 ? `${d.getUTCFullYear()}-${String((d.getUTCFullYear() + 1) % 100).padStart(2, '0')}`
  : `${d.getUTCFullYear() - 1}-${String(d.getUTCFullYear() % 100).padStart(2, '0')}`);

function seasonal(d) {
  const m = d.getUTCMonth();
  if (m === 9 || m === 10) return 1.7; // Oct–Nov festive
  if (m === 11 || m === 0) return 1.1;
  if (m === 3 || m === 4) return 1.15;
  return 1;
}

function taxLine(item, qty, rate, interState) {
  const taxable = r2(qty * rate);
  const tax = r2((taxable * item.gstRate) / 100);
  return {
    itemId: item.id, name: item.name, hsn: item.hsn, qty, rate, gstRate: item.gstRate, taxable,
    cgst: interState ? 0 : r2(tax / 2), sgst: interState ? 0 : r2(tax / 2), igst: interState ? tax : 0,
  };
}
function totals(lines) {
  const t = { taxable: 0, cgst: 0, sgst: 0, igst: 0 };
  for (const l of lines) { t.taxable += l.taxable; t.cgst += l.cgst; t.sgst += l.sgst; t.igst += l.igst; }
  return { taxable: r2(t.taxable), cgst: r2(t.cgst), sgst: r2(t.sgst), igst: r2(t.igst),
    total: r2(t.taxable + t.cgst + t.sgst + t.igst) };
}

function reorderPurchase(date, d, forceItems) {
  const bySupplier = new Map();
  for (const it of forceItems) {
    const arr = bySupplier.get(it.supplierId) || [];
    arr.push(it); bySupplier.set(it.supplierId, arr);
  }
  for (const [sid, its] of bySupplier) {
    const sup = suppliers.find((s) => s.id === sid);
    const interState = sup.stateCode !== business.stateCode;
    const lines = its.map((it) => {
      const target = Math.max(it.reorderLevel * 4, 8);
      const qty = Math.max(target - it.stock + int(0, 4), it.reorderLevel * 2);
      const rate = r2(it.costPrice * (0.98 + rand() * 0.05));
      it.stock += qty;
      return taxLine(it, qty, rate, interState);
    });
    pCounter++;
    purchases.push({
      id: `pur_${String(pCounter).padStart(4, '0')}`, type: 'purchase', date,
      invoiceNo: `${sup.name.split(' ')[0].slice(0, 3).toUpperCase()}/${fy(d)}/${int(100, 999)}`,
      partyId: sup.id, partyName: sup.name, partyGstin: sup.gstin, interState, lines, ...totals(lines),
      paymentMode: pick(['Bank Transfer', 'Bank Transfer', 'UPI', 'Credit']),
      status: rand() < 0.08 && date > '2026-11-10' ? 'pending' : 'paid',
    });
  }
}

for (let d = new Date(START); d <= END; d = new Date(d.getTime() + 86400000)) {
  const date = iso(d);
  const dow = d.getUTCDay();
  const dom = d.getUTCDate();

  // Replenishment on Mondays/Thursdays for items at or below reorder level
  if (dow === 1 || dow === 4) {
    const low = items.filter((i) => i.stock <= i.reorderLevel);
    // Keep a couple of items genuinely low at the end for demo alerts
    const keepLow = date >= '2026-11-24';
    const toBuy = keepLow ? low.filter((_, k) => k % 3 !== 0) : low;
    if (toBuy.length) reorderPurchase(date, d, toBuy);
  }
  // Initial stock top-up purchase on first of month for a few random items
  if (dom === 5 && rand() < 0.8) {
    const sel = Array.from({ length: int(2, 4) }, () => pick(items)).filter((v, i, a) => a.indexOf(v) === i);
    reorderPurchase(date, d, sel.map((s) => s));
  }

  // Sales
  const festive = seasonal(d);
  const weekend = dow === 0 || dow === 6 ? 1.4 : 1;
  const nSales = Math.round(int(0, 3) * festive * weekend + (rand() < 0.5 ? 1 : 0));
  for (let s = 0; s < nSales; s++) {
    const b2b = rand() < 0.14;
    const cust = b2b ? pick(b2bCustomers) : null;
    const interState = cust ? cust.stateCode !== business.stateCode : false;
    const lineCount = b2b ? int(1, 3) : rand() < 0.2 ? 2 : 1;
    const chosen = [];
    for (let k = 0; k < lineCount; k++) {
      let it = pick(items);
      // heater sells in winter, fans in summer
      const m = d.getUTCMonth();
      if (it.name.includes('Heater') && m > 1 && m < 10) it = pick(items);
      if (it.name.includes('Table Fan') && (m > 9 || m < 1) && rand() < 0.7) it = pick(items);
      if (chosen.includes(it) || it.stock <= 0) continue;
      chosen.push(it);
    }
    const lines = [];
    for (const it of chosen) {
      const expensive = it.sellPrice > 8000;
      const qty = Math.min(it.stock, expensive ? 1 : b2b ? int(1, 5) : rand() < 0.75 ? 1 : int(2, 3));
      if (qty <= 0) continue;
      const discount = rand() < 0.3 ? 1 - int(2, 8) / 100 : 1;
      const rate = r2(it.sellPrice * discount); // Composition Bill of Supply (0% GST charged)
      it.stock -= qty;
      lines.push(taxLine({ ...it, gstRate: 0 }, qty, rate, false));
    }
    if (!lines.length) continue;
    sCounter++;
    sales.push({
      id: `sal_${String(sCounter).padStart(4, '0')}`, type: 'sale', date,
      invoiceNo: `DEC/${fy(d)}/${String(sCounter).padStart(4, '0')}`,
      partyId: cust?.id ?? null, partyName: cust?.name ?? walkIns[0], partyGstin: cust?.gstin ?? null,
      interState, lines, ...totals(lines), paymentMode: b2b ? pick(['Bank Transfer', 'UPI', 'Credit']) : pick(payModes),
      status: b2b && rand() < 0.1 && date > '2026-11-05' ? 'pending' : 'paid',
    });
  }

  // Expenses
  const addExp = (category, description, amount, gst, mode, vendor) => {
    eCounter++;
    expenses.push({ id: `exp_${String(eCounter).padStart(4, '0')}`, date, category, description,
      amount: r2(amount), gstAmount: r2(gst), paymentMode: mode, vendor });
  };
  const withGst = (amt, rate) => [amt, (amt * rate) / (100 + rate)];
  if (dom === 1) addExp('Rent', 'Shop rent', 45000, 0, 'Bank Transfer', 'Suresh Realty');
  if (dom === 28 || (dom === 27 && d.getUTCMonth() === 1)) addExp('Salaries', 'Staff salaries (2 staff)', 52000, 0, 'Bank Transfer', 'Payroll');
  if (dom === 10) addExp('Electricity', 'BESCOM electricity bill', int(5800, 9200), 0, 'UPI', 'BESCOM');
  if (dom === 12) { const [a, g] = withGst(1499, 18); addExp('Internet', 'Broadband – ACT Fibernet', a, g, 'UPI', 'ACT Fibernet'); }
  if (dom === 15 && rand() < 0.7) { const [a, g] = withGst(int(2500, 8000), 18); addExp('Marketing', pick(['Instagram ads', 'Pamphlet printing', 'Google Business ads']), a, g, 'Card', 'Meta / Local printer'); }
  if (dom === 18 && rand() < 0.6) { const [a, g] = withGst(int(600, 2400), 18); addExp('Transport', 'Freight / delivery charges', a, g, 'Cash', 'Local transporter'); }
  if (dom === 22 && rand() < 0.35) { const [a, g] = withGst(int(800, 3500), 18); addExp('Repairs & Maintenance', pick(['AC servicing', 'Shop lighting repair', 'Billing printer repair']), a, g, 'Cash', 'Local vendor'); }
  if (dom === 3 && rand() < 0.5) addExp('Miscellaneous', pick(['Tea & snacks', 'Cleaning supplies', 'Stationery']), int(300, 1400), 0, 'Cash', 'Local shop');
}

// Trim: items sold in fixed final state — ensure a few items genuinely low/out for demo alerts
items.find((i) => i.name.startsWith('Usha Room Heater'));
const forceLow = { 'Sony SRS-XB100 Speaker': 2, 'WD 1TB Portable HDD': 0, 'Logitech K230 Wireless Keyboard': 3 };
// (stock changes are applied by retroactively adding sales on the last days so the ledger stays consistent)
for (const [name, target] of Object.entries(forceLow)) {
  const it = items.find((i) => i.name === name);
  while (it.stock > target) {
    const qty = Math.min(it.stock - target, 2);
    const date = '2026-11-' + String(int(24, 28));
    const lines = [taxLine({ ...it, gstRate: 0 }, qty, it.sellPrice, false)];
    sCounter++;
    sales.push({ id: `sal_${String(sCounter).padStart(4, '0')}`, type: 'sale', date,
      invoiceNo: `DEC/2026-27/${String(sCounter).padStart(4, '0')}`, partyId: null, partyName: 'Walk-in Customer',
      partyGstin: null, interState: false, lines, ...totals(lines), paymentMode: 'UPI', status: 'paid' });
    it.stock -= qty;
  }
}
sales.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
// renumber for chronological consistency
sales.forEach((s, i) => { s.id = `sal_${String(i + 1).padStart(4, '0')}`; s.invoiceNo = `DEC/${s.invoiceNo.split('/')[1]}/${String(i + 1).padStart(4, '0')}`; });
purchases.sort((a, b) => a.date.localeCompare(b.date));
purchases.forEach((p, i) => { p.id = `pur_${String(i + 1).padStart(4, '0')}`; });
expenses.sort((a, b) => a.date.localeCompare(b.date));
expenses.forEach((e, i) => { e.id = `exp_${String(i + 1).padStart(4, '0')}`; });

// ---- GST filings (Composition Scheme: Quarterly CMP-08) ----
const gstFilings = [];
const quarters = [
  { period: '2026-Q1', due: '2026-04-18', filed: true, filedOn: '2026-04-15' },
  { period: '2026-Q2', due: '2026-07-18', filed: true, filedOn: '2026-07-14' },
  { period: '2026-Q3', due: '2026-10-18', filed: true, filedOn: '2026-10-16' },
  { period: '2026-Q4', due: '2027-01-18', filed: false, filedOn: null },
];
for (const q of quarters) {
  const ym = q.due.slice(0, 7);
  gstFilings.push({
    id: `ret_CMP08_${q.period}`, type: 'CMP-08', period: q.period, dueDate: q.due,
    status: q.filed ? 'filed' : 'pending',
    filedOn: q.filedOn,
    arn: q.filed ? `AA${business.stateCode}${ym.slice(2, 4)}${ym.slice(5, 7)}${String(int(1000000, 9999999))}C` : null,
  });
}

const reminders = [
  { id: 'rem_1', title: 'File CMP-08 for Oct–Dec 2026', description: 'Quarterly Composition statement & 1% turnover tax payment.', dueDate: '2027-01-18', type: 'gst', done: false },
  { id: 'rem_2', title: 'Review turnover vs ₹1.5 Cr Composition limit', description: 'Confirm annual outward turnover remains within Composition threshold.', dueDate: '2026-12-15', type: 'gst', done: false },
  { id: 'rem_3', title: 'Reorder low-stock items', description: '5 items are at or below their reorder level (WD 1TB HDD is out of stock).', dueDate: '2026-12-01', type: 'stock', done: false },
  { id: 'rem_4', title: 'Pay Metro Audio Traders', description: 'Pending supplier payment. Clear before the credit period ends.', dueDate: '2026-12-03', type: 'payment', done: false },
  { id: 'rem_5', title: 'Pay shop rent', description: '₹45,000 to Suresh Realty.', dueDate: '2026-12-01', type: 'payment', done: false },
  { id: 'rem_6', title: 'Collect pending payment – TechNest Solutions', description: 'Follow up on Bill of Supply outstanding from last week.', dueDate: '2026-12-05', type: 'payment', done: false },
  { id: 'rem_7', title: 'Staff salary disbursal', description: 'Monthly salaries for 2 staff.', dueDate: '2026-12-28', type: 'payment', done: false },
  { id: 'rem_8', title: 'Prepare annual GSTR-4 summary', description: 'Keep purchase & outward bills ready for FY 2026-27 annual return (due 30 Apr).', dueDate: '2026-12-20', type: 'gst', done: false },
  { id: 'rem_9', title: 'File CMP-08 for Jul–Sep 2026', description: 'Filed on time.', dueDate: '2026-10-18', type: 'gst', done: true },
  { id: 'rem_10', title: 'Physical stock audit', description: 'Quarterly count of shelf vs system stock.', dueDate: '2026-12-31', type: 'stock', done: false },
];

const db = {
  meta: { generatedFor: 'Decibel Electronics demo', asOf: TODAY, from: '2026-01-01', currency: 'INR' },
  business,
  parties: [...suppliers, ...b2bCustomers],
  items,
  sales,
  purchases,
  expenses,
  gstFilings,
  reminders,
};
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(db));
const sum = (a, f) => r2(a.reduce((x, y) => x + f(y), 0));
console.log({ business: business.gstin, items: items.length, sales: sales.length, purchases: purchases.length,
  expenses: expenses.length, salesTotal: sum(sales, (s) => s.total), purchaseTotal: sum(purchases, (s) => s.total),
  expenseTotal: sum(expenses, (e) => e.amount), lowStock: items.filter((i) => i.stock <= i.reorderLevel).map((i) => `${i.name}:${i.stock}`) });
