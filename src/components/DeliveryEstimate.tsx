import { CUTOFF_HOUR, DISTRICTS, FREE_DELIVERY_FROM, formatRange, formatTaka, quoteDelivery } from "../lib/delivery";

interface Props {
  district: string;
  onDistrict: (d: string) => void;
  subtotal: number;
  now?: Date;
  selectId?: string;
}

/** Fee, date range and what happens next, shown before the shopper commits to anything. */
export function DeliveryEstimate({ district, onDistrict, subtotal, now, selectId = "delivery-area" }: Props) {
  const quote = district ? quoteDelivery(district, subtotal, now) : null;
  const toFree = Math.max(0, FREE_DELIVERY_FROM - subtotal);
  return (
    <section className="box" aria-labelledby={selectId + "-h"}>
      <h2 id={selectId + "-h"}>Delivery</h2>
      <label className="field">
        <span>Deliver to</span>
        <select id={selectId} value={district} onChange={(e) => onDistrict(e.target.value)}>
          <option value="">Choose your area</option>
          {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
        </select>
      </label>
      {quote ? (
        <dl className="facts" aria-live="polite">
          <div><dt>Delivery fee</dt><dd>{quote.freeApplied ? "Free" : formatTaka(quote.fee)}</dd></div>
          <div><dt>Arrives</dt><dd>{formatRange(quote)}</dd></div>
          <div><dt>Zone</dt><dd>{quote.zoneLabel}</dd></div>
        </dl>
      ) : (
        <p className="hint">Pick your area to see the fee and the arrival dates.</p>
      )}
      <ul className="hint list">
        <li>Order before {CUTOFF_HOUR - 12}:00 pm Dhaka time and we hand it to the courier the same day, otherwise the next working day.</li>
        <li>Couriers do not deliver on Fridays, so the dates skip them.</li>
        <li>{toFree > 0 ? `Add ${formatTaka(toFree)} more for free delivery (orders from ${formatTaka(FREE_DELIVERY_FROM)}).` : "Your order qualifies for free delivery."}</li>
        <li>Cash on delivery only: you pay the courier when the parcel arrives.</li>
      </ul>
    </section>
  );
}
