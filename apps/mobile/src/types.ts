export type PaymentMode = 'Cash' | 'UPI' | 'Card' | 'Bank Transfer' | 'Credit';

export interface Business {
  id: string; name: string; legalName?: string; ownerName?: string; gstin: string; pan?: string;
  state: string; stateCode: string; address?: string; phone?: string; email?: string;
  filingFrequency: 'monthly' | 'quarterly'; registeredOn?: string;
  gstScheme?: 'regular' | 'composition'; compositionRate?: number;
}
export interface Party { id: string; name: string; type: 'supplier' | 'customer'; gstin?: string | null; stateCode?: string }
export interface Item {
  id: string; sku: string; name: string; category: string; hsn: string; gstRate: number; unit: string;
  costPrice: number; sellPrice: number; openingStock: number; stock: number; reorderLevel: number;
  supplierId?: string; createdAt: string;
}
export interface TxnLine {
  itemId: string; name: string; hsn: string; qty: number; rate: number; gstRate: number;
  taxable: number; cgst: number; sgst: number; igst: number;
}
export interface Txn {
  id: string; type: 'sale' | 'purchase'; date: string; invoiceNo: string; partyId?: string | null;
  partyName: string; partyGstin?: string | null; interState: boolean; lines: TxnLine[];
  taxable: number; cgst: number; sgst: number; igst: number; total: number;
  paymentMode: PaymentMode | string; status: 'paid' | 'pending';
}
export interface Expense {
  id: string; date: string; category: string; description: string; amount: number; gstAmount: number;
  paymentMode: PaymentMode | string; vendor?: string;
}
export interface GstFiling {
  id: string; type: 'GSTR-1' | 'GSTR-3B' | 'CMP-08'; period: string; dueDate: string; status: 'filed' | 'pending';
  filedOn: string | null; arn: string | null;
}
export interface Reminder {
  id: string; title: string; description?: string; dueDate: string; type: 'gst' | 'payment' | 'stock' | 'other'; done: boolean;
}
export interface Db {
  meta: { asOf: string; from: string; currency: string; generatedFor?: string };
  business: Business; parties: Party[]; items: Item[]; sales: Txn[]; purchases: Txn[]; expenses: Expense[];
  gstFilings: GstFiling[]; reminders: Reminder[];
}
export type AnyTxn = (Txn & { kind: 'sale' | 'purchase' }) | (Expense & { kind: 'expense'; total: number; partyName: string });

export interface Intent {
  intent: 'add_sale' | 'add_purchase' | 'add_expense' | 'add_item' | 'adjust_stock' | 'add_reminder' | 'gst_file' | 'navigate' | 'query' | 'unknown';
  reply: string;
  party?: string | null;
  lines?: { item: string; qty: number; rate?: number | null }[];
  paymentMode?: string | null;
  expense?: { category: string; description: string; amount: number; vendor?: string | null } | null;
  item?: { name: string; category?: string | null; hsn?: string | null; gstRate?: number | null; costPrice?: number | null; sellPrice?: number | null; stock?: number | null; unit?: string | null } | null;
  adjust?: { item: string; delta: number } | null;
  reminder?: { title: string; dueDate: string } | null;
  gst?: { returnType?: 'GSTR-1' | 'GSTR-3B' | 'CMP-08' | null; period?: string | null; confirm?: boolean } | null;
  target?: 'home' | 'inventory' | 'transactions' | 'gst' | 'reminders' | null;
  source?: 'gemini' | 'harness' | 'local';
}
