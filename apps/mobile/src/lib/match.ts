import type { Item } from '@/types';

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
const STOP = new Set(['the', 'a', 'an', 'of', 'for', 'to', 'in', 'and', 'with', 'pcs', 'pack']);
const toks = (s: string) => norm(s).split(' ').filter((t) => t && !STOP.has(t));

export function scoreItem(query: string, item: Item): number {
  const q = toks(query); const n = norm(item.name); const nt = toks(item.name);
  if (!q.length) return 0;
  if (n.includes(norm(query))) return 2 + norm(query).length / n.length;
  let hit = 0;
  for (const t of q) {
    if (nt.includes(t)) hit += 1;
    else if (nt.some((x) => x.startsWith(t) || (t.length > 3 && x.includes(t)))) hit += 0.6;
    else if (norm(item.category).includes(t)) hit += 0.3;
  }
  return hit / Math.max(q.length, 1);
}
export function findItem(query: string, items: Item[], min = 0.5): Item | null {
  let best: Item | null = null, bs = 0;
  for (const i of items) { const s = scoreItem(query, i); if (s > bs) { bs = s; best = i; } }
  return bs >= min ? best : null;
}
export function searchItems(query: string, items: Item[]): Item[] {
  const q = query.trim();
  if (!q) return items;
  return items.map((i) => ({ i, s: scoreItem(q, i) + (i.sku.toLowerCase().includes(q.toLowerCase()) ? 2 : 0) + (i.hsn.startsWith(q) ? 2 : 0) }))
    .filter((x) => x.s > 0.25).sort((a, b) => b.s - a.s).map((x) => x.i);
}
