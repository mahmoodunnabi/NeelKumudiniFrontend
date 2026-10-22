import { useState } from "react";
import { emptyForm, placeOrder, validateForm, type FormErrors } from "../lib/checkout";
import { stockProblems, subtotal } from "../lib/cart";
import { formatTaka, quoteDelivery } from "../lib/delivery";
import { findProduct } from "../lib/inventory";
import type { CartLine, CustomerForm } from "../lib/types";
import { DeliveryEstimate } from "./DeliveryEstimate";

interface Props {
  email?: string;
  lines: CartLine[];
  district: string;
  onDistrict: (d: string) => void;
  onPlaced: (orderId: string) => void;
  refresh: () => void;
}

export function Checkout({ email = "", lines, district, onDistrict, onPlaced, refresh }: Props) {
  const [form, setForm] = useState<CustomerForm>({ ...emptyForm, email });
  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState("");

  if (lines.length === 0) return <section><h1>Checkout</h1><p>Your bag is empty. <a href="#/">Keep shopping</a></p></section>;

  const f = { ...form, district };
  const sub = subtotal(lines);
  const quote = district ? quoteDelivery(district, sub) : null;
  const set = (k: keyof CustomerForm) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const errs = validateForm(f);
    setErrors(errs);
    if (Object.keys(errs).length) { setBanner("Please fix the highlighted fields."); return; }
    setBusy(true); setBanner("");
    const r = await placeOrder(lines, f);
    setBusy(false);
    if (r.ok) { refresh(); onPlaced(r.order.id); return; }
    if (r.kind === "stock") {
      refresh();
      setBanner(r.problems.map((p) => `${p.name} (${p.line.size}): ${p.available === 0 ? "just sold out" : `only ${p.available} left`}.`).join(" ") + " Nothing was charged. Check your bag.");
    } else if (r.kind === "invalid") setErrors(r.errors);
  }

  const err = (k: keyof CustomerForm) => errors[k] ? <span className="error" id={"e-" + k}>{errors[k]}</span> : null;
  const aria = (k: keyof CustomerForm) => ({ "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? "e-" + k : undefined });
  const blocked = stockProblems(lines).length > 0;

  return (
    <section aria-labelledby="co-h">
      <h1 id="co-h">Checkout</h1>
      <p className="hint">No account needed. We use these details only to deliver this order.</p>
      {banner && <p className="warn" role="alert">{banner}</p>}
      <form onSubmit={submit} noValidate className="form">
        <label className="field"><span>Full name</span><input autoComplete="name" value={form.name} onChange={set("name")} {...aria("name")} />{err("name")}</label>
        <label className="field"><span>Mobile number</span><input inputMode="tel" autoComplete="tel" placeholder="01712 345678" value={form.phone} onChange={set("phone")} {...aria("phone")} />
          <small className="hint">The courier calls this number before delivery.</small>{err("phone")}</label>
        <label className="field"><span>Email (optional)</span><input type="email" autoComplete="email" value={form.email} onChange={set("email")} {...aria("email")} /><small className="hint">Add it to get your order confirmation by email.</small>{err("email")}</label>
        <DeliveryEstimate district={district} onDistrict={onDistrict} subtotal={sub} selectId="co-area" />
        {errors.district && <span className="error">{errors.district}</span>}
        <label className="field"><span>Full address</span><textarea rows={3} autoComplete="street-address" placeholder="House, road, area" value={form.address} onChange={set("address")} {...aria("address")} />{err("address")}</label>
        <label className="field"><span>Note for the courier (optional)</span><input value={form.note} onChange={set("note")} /></label>

        <section className="box totals" aria-label="Order summary">
          {lines.map((l) => <div key={l.productId + l.size}><span>{findProduct(l.productId)?.name}, size {l.size} × {l.qty}</span><span>{formatTaka((findProduct(l.productId)?.price ?? 0) * l.qty)}</span></div>)}
          <div><span>Items</span><span>{formatTaka(sub)}</span></div>
          <div><span>Delivery</span><span>{quote ? (quote.freeApplied ? "Free" : formatTaka(quote.fee)) : "Choose your area"}</span></div>
          <div className="grand"><span>Pay the courier</span><span>{quote ? formatTaka(sub + quote.fee) : "—"}</span></div>
        </section>
        <p className="hint">Payment is cash on delivery. Nothing is charged now.</p>
        <button className="btn primary" type="submit" disabled={busy || blocked}>{busy ? "Placing your order…" : "Place order"}</button>
        {blocked && <p className="warn">Some items are out of stock. <a href="#/cart">Go back to your bag</a>.</p>}
      </form>
    </section>
  );
}
