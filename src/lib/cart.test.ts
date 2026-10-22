import { addToCart, itemCount, reconcile, removeLine, setQty, stockProblems, subtotal } from "./cart";
import { readStock, writeStock } from "./inventory";
import type { CartLine } from "./types";

describe("cart", () => {
  it("adds, merges the same product and size, and keeps sizes apart", () => {
    let r = addToCart([], "kumudini-indigo", "M");
    r = addToCart(r.lines, "kumudini-indigo", "M");
    r = addToCart(r.lines, "kumudini-indigo", "L");
    expect(r.lines).toEqual([
      { productId: "kumudini-indigo", size: "M", qty: 2 },
      { productId: "kumudini-indigo", size: "L", qty: 1 },
    ]);
    expect(itemCount(r.lines)).toBe(3);
  });

  it("never lets the bag hold more than is in stock", () => {
    // forest Anarkali has one piece per size
    const first = addToCart([], "kumudini-forest", "S");
    expect(first.capped).toBe(false);
    const second = addToCart(first.lines, "kumudini-forest", "S");
    expect(second.added).toBe(0);
    expect(second.capped).toBe(true);
    expect(second.lines).toEqual(first.lines);
  });

  it("refuses sold-out sizes", () => {
    const r = addToCart([], "kumudini-rose", "S");
    expect(r.lines).toEqual([]);
    expect(r.capped).toBe(true);
  });

  it("clamps quantity edits to stock and removes at zero", () => {
    const lines: CartLine[] = [{ productId: "kumudini-indigo", size: "XL", qty: 1 }];
    expect(setQty(lines, "kumudini-indigo", "XL", 9)[0].qty).toBe(1);
    expect(setQty(lines, "kumudini-indigo", "XL", 0)).toEqual([]);
    expect(removeLine(lines, "kumudini-indigo", "XL")).toEqual([]);
  });

  it("totals the price, and ignores unknown products", () => {
    const lines: CartLine[] = [
      { productId: "kumudini-indigo", size: "M", qty: 2 },
      { productId: "kumudini-mustard", size: "M", qty: 1 },
      { productId: "gone", size: "M", qty: 1 },
    ];
    expect(subtotal(lines)).toBe(3450 * 2 + 2890);
  });

  it("notices and trims lines when stock drops after they were added", () => {
    const lines: CartLine[] = [{ productId: "kumudini-ivory", size: "S", qty: 3 }];
    const stock = readStock();
    stock["kumudini-ivory"].S = 1;
    writeStock(stock);
    expect(stockProblems(lines)).toEqual([{ line: lines[0], available: 1 }]);
    expect(reconcile(lines)).toEqual([{ productId: "kumudini-ivory", size: "S", qty: 1 }]);
    stock["kumudini-ivory"].S = 0;
    writeStock(stock);
    expect(reconcile(lines)).toEqual([]);
  });
});
