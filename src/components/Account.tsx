import { ordersFor } from "../lib/checkout";
import { formatRange, formatTaka } from "../lib/delivery";

export function Account({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const orders = ordersFor(email);
  return (
    <section aria-labelledby="ac-h">
      <h1 id="ac-h">Your account</h1>
      <p>Signed in as <strong>{email}</strong>. <button className="btn link" type="button" onClick={onSignOut}>Sign out</button></p>
      <h2>Orders</h2>
      {orders.length === 0 ? <p className="hint">No orders yet. Orders placed while you are signed in appear here.</p> : (
        <ul className="lines">
          {orders.map((o) => (
            <li key={o.id} className="line orderrow">
              <a href={"#/order/" + o.id}>{o.id}</a>
              <span>{o.lines.reduce((n, l) => n + l.qty, 0)} items · arrives {formatRange(o.delivery)}</span>
              <span className="amount">{formatTaka(o.total)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
