import { getOrder, normalisePhone, placeOrder, validateForm } from "./checkout";
import { readStock } from "./inventory";
import type { CartLine, CustomerForm } from "./types";

const good: CustomerForm = {
  name: "Nila Rahman", phone: "01712-345678", email: "", district: "Dhaka city",
  address: "House 4, Road 7, Dhanmondi", note: "",
};
const thu = new Date("2026-10-22T04:00:00Z");

describe("validation", () => {
  it("accepts a normal guest form with no email", () => {
    expect(validateForm(good)).toEqual({});
  });

  it("accepts +88 and 88 prefixed numbers and rejects landlines and short numbers", () => {
    expect(normalisePhone("+880 1712 345678")).toBe("01712345678");
    expect(validateForm({ ...good, phone: "8801712345678" }).phone).toBeUndefined();
    expect(validateForm({ ...good, phone: "0212345678" }).phone).toBeDefined();
    expect(validateForm({ ...good, phone: "0171234" }).phone).toBeDefined();
    expect(validateForm({ ...good, phone: "01012345678" }).phone).toBeDefined(); // 010 is not a mobile prefix
  });

  it("flags every missing field at once", () => {
    const e = validateForm({ name: "", phone: "", email: "nope", district: "", address: "short", note: "" });
    expect(Object.keys(e).sort()).toEqual(["address", "district", "email", "name", "phone"]);
  });
});

describe("placing an order", () => {
  const ivory: CartLine[] = [{ productId: "kumudini-ivory", size: "M", qty: 2 }];

  it("takes stock, prices the order with delivery, and stores it", async () => {
    const r = await placeOrder(ivory, good, thu);
    if (!r.ok) throw new Error("expected success");
    expect(r.order.subtotal).toBe(6380);
    expect(r.order.delivery.fee).toBe(0); // over 5000
    expect(r.order.total).toBe(6380);
    expect(r.order.payment).toBe("cod");
    expect(r.order.customer.phone).toBe("01712345678");
    expect(readStock()["kumudini-ivory"].M).toBe(2);
    expect(getOrder(r.order.id)?.id).toBe(r.order.id);
  });

  it("adds the delivery fee below the free threshold", async () => {
    const r = await placeOrder([{ productId: "kumudini-mustard", size: "M", qty: 1 }], { ...good, district: "Sylhet" }, thu);
    if (!r.ok) throw new Error("expected success");
    expect(r.order.total).toBe(2890 + 130);
  });

  it("does not touch stock when the form is invalid or the bag is empty", async () => {
    const before = JSON.stringify(readStock());
    expect((await placeOrder(ivory, { ...good, phone: "1" }, thu)).ok).toBe(false);
    expect((await placeOrder([], good, thu))).toEqual({ ok: false, kind: "empty" });
    expect(JSON.stringify(readStock())).toBe(before);
  });

  it("two shoppers racing for the last piece: exactly one gets it", async () => {
    const last: CartLine[] = [{ productId: "kumudini-ink", size: "S", qty: 1 }]; // one in stock
    const results = await Promise.all([placeOrder(last, good, thu), placeOrder(last, { ...good, name: "Other Buyer" }, thu)]);
    const wins = results.filter((r) => r.ok);
    const losses = results.filter((r) => !r.ok);
    expect(wins).toHaveLength(1);
    expect(losses).toHaveLength(1);
    expect(losses[0]).toMatchObject({ ok: false, kind: "stock", problems: [{ available: 0 }] });
    expect(readStock()["kumudini-ink"].S).toBe(0);
  });

  it("many concurrent buyers never oversell", async () => {
    const one: CartLine[] = [{ productId: "kumudini-forest", size: "L", qty: 1 }]; // one in stock
    const results = await Promise.all(Array.from({ length: 25 }, () => placeOrder(one, good, thu)));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(readStock()["kumudini-forest"].L).toBe(0);
  });

  it("reports which line is short and takes nothing from the others", async () => {
    const mixed: CartLine[] = [
      { productId: "kumudini-ivory", size: "S", qty: 1 },
      { productId: "kumudini-ink", size: "M", qty: 2 }, // only 1 in stock
    ];
    const r = await placeOrder(mixed, good, thu);
    expect(r).toMatchObject({ ok: false, kind: "stock" });
    expect(readStock()["kumudini-ivory"].S).toBe(4);
  });

  it("uses the Web Locks API when the browser has it", async () => {
    const calls: string[] = [];
    Object.defineProperty(navigator, "locks", {
      configurable: true,
      value: { request: (name: string, cb: () => unknown) => { calls.push(name); return Promise.resolve(cb()); } },
    });
    try {
      const r = await placeOrder(ivory, good, thu);
      expect(r.ok).toBe(true);
      expect(calls).toEqual(["nk-checkout"]);
    } finally {
      Reflect.deleteProperty(navigator, "locks");
    }
  });
});
