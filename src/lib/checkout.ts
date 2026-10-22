import type { CartLine, CustomerForm, Order } from "./types";
import { findProduct, readStock, writeStock } from "./inventory";
import { subtotal } from "./cart";
import { quoteDelivery, zoneFor } from "./delivery";
import { currentUser } from "./auth";
import { orderConfirmationMail, sendMail } from "./email";

const ORDERS_KEY = "nk.orders.v1";

export const emptyForm: CustomerForm = { name: "", phone: "", email: "", district: "", address: "", note: "" };

export type FormErrors = Partial<Record<keyof CustomerForm, string>>;

/** Bangladeshi mobile: 01[3-9] plus eight digits, optionally written with +88 or 88 in front. */
export const normalisePhone = (raw: string) => raw.replace(/[\s-]/g, "").replace(/^(\+?88)/, "");

export function validateForm(f: CustomerForm): FormErrors {
  const e: FormErrors = {};
  if (f.name.trim().length < 2) e.name = "Enter your full name.";
  if (!/^01[3-9]\d{8}$/.test(normalisePhone(f.phone))) e.phone = "Enter an 11-digit mobile number such as 01712 345678.";
  if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = "That email address does not look right.";
  if (!zoneFor(f.district)) e.district = "Choose where we are delivering to.";
  if (f.address.trim().length < 10) e.address = "Add house, road and area so the courier can find you.";
  return e;
}

export type PlaceResult =
  | { ok: true; order: Order }
  | { ok: false; kind: "invalid"; errors: FormErrors }
  | { ok: false; kind: "empty" }
  | { ok: false; kind: "stock"; problems: Array<{ line: CartLine; name: string; available: number }> };

function readOrders(): Order[] {
  try { return JSON.parse(localStorage.getItem(ORDERS_KEY) ?? "[]") as Order[]; } catch { return []; }
}

export const ordersFor = (email: string) => readOrders().filter((o) => o.accountEmail === email).reverse();

export const getOrder = (id: string) => readOrders().find((o) => o.id === id);

function newOrderId(now: Date): string {
  const d = now.toISOString().slice(2, 10).replace(/-/g, "");
  const r = crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().padStart(6, "0").slice(-5);
  return `NK-${d}-${r}`;
}

/** Check and take stock in one synchronous step, so two calls in one tab can never both take the last piece. */
function placeNow(lines: CartLine[], form: CustomerForm, now: Date): PlaceResult {
  if (lines.length === 0) return { ok: false, kind: "empty" };
  const errors = validateForm(form);
  if (Object.keys(errors).length) return { ok: false, kind: "invalid", errors };

  const stock = readStock();
  const problems = lines.flatMap((l) => {
    const available = stock[l.productId]?.[l.size] ?? 0;
    return l.qty > available ? [{ line: l, name: findProduct(l.productId)?.name ?? l.productId, available }] : [];
  });
  if (problems.length) return { ok: false, kind: "stock", problems };

  for (const l of lines) stock[l.productId][l.size] -= l.qty;

  const sub = subtotal(lines);
  const delivery = quoteDelivery(form.district, sub, now)!;
  const order: Order = {
    id: newOrderId(now),
    placedAt: now.toISOString(),
    lines: lines.map((l) => ({ ...l, name: findProduct(l.productId)!.name, unitPrice: findProduct(l.productId)!.price })),
    customer: { ...form, phone: normalisePhone(form.phone), name: form.name.trim(), address: form.address.trim() },
    subtotal: sub,
    delivery,
    total: sub + delivery.fee,
    payment: "cod",
    accountEmail: currentUser() ?? undefined,
  };
  writeStock(stock);
  try { localStorage.setItem(ORDERS_KEY, JSON.stringify([...readOrders(), order])); } catch { /* order is still returned to the page */ }
  const mail = orderConfirmationMail(order);
  if (mail) sendMail(mail, now);
  return { ok: true, order };
}

/**
 * Place a guest order. Across browser tabs the Web Locks API serialises the check-and-take step;
 * where it is missing (old browsers, tests) the step still runs without an await in the middle.
 * This is a stand-in for a server call: real stock must be held server-side.
 */
export function placeOrder(lines: CartLine[], form: CustomerForm, now: Date = new Date()): Promise<PlaceResult> {
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  if (locks) return locks.request("nk-checkout", () => placeNow(lines, form, now));
  return Promise.resolve().then(() => placeNow(lines, form, now));
}
