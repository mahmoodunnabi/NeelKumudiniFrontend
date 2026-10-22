import { getOrder } from "../lib/checkout";
import { formatRange, formatTaka } from "../lib/delivery";

export function Confirmation({ id }: { id: string }) {
  const o = getOrder(id);
  if (!o) return <section><h1>Order not found</h1><p>We could not find that order on this device. <a href="#/">Back to the shop</a></p></section>;
  return (
    <section aria-labelledby="ok-h">
      <h1 id="ok-h">Thank you, {o.customer.name.split(" ")[0]}</h1>
      <p>Your order <strong>{o.id}</strong> is placed.</p>
      <dl className="facts">
        <div><dt>Arrives</dt><dd>{formatRange(o.delivery)}</dd></div>
        <div><dt>To</dt><dd>{o.customer.address}, {o.customer.district}</dd></div>
        <div><dt>Pay the courier</dt><dd>{formatTaka(o.total)} in cash</dd></div>
        <div><dt>What happens next</dt><dd>The courier phones {o.customer.phone} before delivery. Keep the cash ready.</dd></div>
      </dl>
      <ul className="lines">
        {o.lines.map((l) => <li key={l.productId + l.size} className="line"><span /><span>{l.name} · size {l.size} × {l.qty}</span><span /><span className="amount">{formatTaka(l.unitPrice * l.qty)}</span></li>)}
      </ul>
      <p className="hint">Items {formatTaka(o.subtotal)} + delivery {o.delivery.fee ? formatTaka(o.delivery.fee) : "free"}.</p>
      <a className="btn" href="#/">Keep shopping</a>
    </section>
  );
}
