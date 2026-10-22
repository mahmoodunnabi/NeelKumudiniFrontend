import { findProduct, stockOf } from "../lib/inventory";
import { stockProblems, subtotal } from "../lib/cart";
import { formatTaka, quoteDelivery } from "../lib/delivery";
import type { CartLine, Size } from "../lib/types";
import { DeliveryEstimate } from "./DeliveryEstimate";

interface Props {
  lines: CartLine[];
  district: string;
  onDistrict: (d: string) => void;
  setQty: (id: string, size: Size, qty: number) => void;
  remove: (id: string, size: Size) => void;
}

export function Cart({ lines, district, onDistrict, setQty, remove }: Props) {
  if (lines.length === 0) {
    return (
      <section>
        <h1>Your bag</h1>
        <p>Your bag is empty. <a href="#/">Keep shopping</a></p>
      </section>
    );
  }
  const sub = subtotal(lines);
  const quote = district ? quoteDelivery(district, sub) : null;
  const problems = stockProblems(lines);
  return (
    <section aria-labelledby="cart-h">
      <h1 id="cart-h">Your bag</h1>
      {problems.length > 0 && (
        <p className="warn" role="alert">
          Some items are no longer available in the quantity you chose. Lower the quantity or remove them to continue.
        </p>
      )}
      <ul className="lines">
        {lines.map((l) => {
          const p = findProduct(l.productId)!;
          const have = stockOf(l.productId, l.size);
          return (
            <li key={l.productId + l.size} className="line">
              <span className="swatch sm" style={{ background: p.swatch }} aria-hidden="true" />
              <div>
                <strong>{p.name}</strong>
                <div className="hint">Size {l.size} · {formatTaka(p.price)} each</div>
                {l.qty > have && <div className="warn">Only {have} left.</div>}
              </div>
              <label className="qty">
                <span className="sr">Quantity for {p.name}, size {l.size}</span>
                <input type="number" min={1} max={have} value={l.qty}
                  onChange={(e) => setQty(l.productId, l.size, Number(e.target.value))} />
              </label>
              <span className="amount">{formatTaka(p.price * l.qty)}</span>
              <button className="btn link" type="button" onClick={() => remove(l.productId, l.size)}
                aria-label={`Remove ${p.name}, size ${l.size}`}>Remove</button>
            </li>
          );
        })}
      </ul>
      <DeliveryEstimate district={district} onDistrict={onDistrict} subtotal={sub} />
      <section className="box totals" aria-label="Order total">
        <div><span>Items</span><span>{formatTaka(sub)}</span></div>
        <div><span>Delivery</span><span>{quote ? (quote.freeApplied ? "Free" : formatTaka(quote.fee)) : "Choose your area"}</span></div>
        <div className="grand"><span>Pay on delivery</span><span>{quote ? formatTaka(sub + quote.fee) : "—"}</span></div>
      </section>
      <p>
        {problems.length > 0 || !quote ? (
          <button className="btn primary" type="button" disabled>{!quote ? "Choose your delivery area to continue" : "Fix quantities to continue"}</button>
        ) : (
          <a className="btn primary" href="#/checkout">Checkout as guest</a>
        )}
      </p>
    </section>
  );
}
