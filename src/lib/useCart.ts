import { useCallback, useEffect, useState } from "react";
import type { CartLine, Size } from "./types";
import { addToCart, removeLine, setQty as setLineQty } from "./cart";
import { findProduct } from "./inventory";

const KEY = "nk.cart.v1";

function load(): CartLine[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    // Lines over stock are kept on purpose: the bag and checkout show which ones are short instead of silently emptying.
    const valid = (l: unknown): l is CartLine =>
      !!l && typeof (l as CartLine).productId === "string" && ["S", "M", "L", "XL"].includes((l as CartLine).size) &&
      Number.isInteger((l as CartLine).qty) && (l as CartLine).qty > 0;
    return parsed.filter(valid).filter((l) => findProduct(l.productId));
  } catch { return []; }
}

function save(lines: CartLine[]) {
  try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* cart then lasts for this page only */ }
}

/** Guest cart kept in localStorage and kept in step across tabs. */
export function useCart() {
  const [lines, setLines] = useState<CartLine[]>(load);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === KEY || e.key === null || e.key === "nk.inventory.v1") setLines(load()); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const apply = useCallback((fn: (cur: CartLine[]) => CartLine[]) => {
    const next = fn(load());
    save(next);
    setLines(next);
  }, []);

  return {
    lines,
    add: (id: string, size: Size, qty = 1) => {
      let capped = false;
      apply((cur) => { const r = addToCart(cur, id, size, qty); capped = r.capped; return r.lines; });
      return { capped };
    },
    setQty: (id: string, size: Size, qty: number) => apply((cur) => setLineQty(cur, id, size, qty)),
    remove: (id: string, size: Size) => apply((cur) => removeLine(cur, id, size)),
    clear: () => apply(() => []),
    refresh: () => setLines(load()),
  };
}
