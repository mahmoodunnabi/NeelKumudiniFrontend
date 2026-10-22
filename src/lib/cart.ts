import type { CartLine, Size } from "./types";
import { findProduct, stockOf } from "./inventory";

export interface AddResult {
  lines: CartLine[];
  /** How many units were actually added. */
  added: number;
  /** True when the request was cut down to what is in stock. */
  capped: boolean;
}

const same = (l: CartLine, id: string, size: Size) => l.productId === id && l.size === size;

export function addToCart(lines: CartLine[], productId: string, size: Size, qty = 1, available = stockOf(productId, size)): AddResult {
  const have = lines.find((l) => same(l, productId, size))?.qty ?? 0;
  const room = Math.max(0, available - have);
  const added = Math.min(qty, room);
  const next = added === 0 ? lines : have
    ? lines.map((l) => (same(l, productId, size) ? { ...l, qty: l.qty + added } : l))
    : [...lines, { productId, size, qty: added }];
  return { lines: next, added, capped: added < qty };
}

export function setQty(lines: CartLine[], productId: string, size: Size, qty: number, available = stockOf(productId, size)): CartLine[] {
  const q = Math.min(Math.max(0, Math.floor(qty)), available);
  return q === 0
    ? lines.filter((l) => !same(l, productId, size))
    : lines.map((l) => (same(l, productId, size) ? { ...l, qty: q } : l));
}

export const removeLine = (lines: CartLine[], productId: string, size: Size) => setQty(lines, productId, size, 0);

export const itemCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.qty, 0);

export function subtotal(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + (findProduct(l.productId)?.price ?? 0) * l.qty, 0);
}

/** Lines whose quantity now exceeds stock (someone else bought it, or the stock was corrected). */
export function stockProblems(lines: CartLine[]) {
  return lines.flatMap((l) => {
    const have = stockOf(l.productId, l.size);
    return l.qty > have ? [{ line: l, available: have }] : [];
  });
}

/** Drop or trim lines to what is in stock. */
export function reconcile(lines: CartLine[]): CartLine[] {
  return lines
    .map((l) => ({ ...l, qty: Math.min(l.qty, stockOf(l.productId, l.size)) }))
    .filter((l) => l.qty > 0 && findProduct(l.productId));
}
