import { useState } from "react";
import { PRODUCTS } from "../data/products";
import { SIZES, readStock } from "../lib/inventory";
import { formatTaka } from "../lib/delivery";
import type { Product, Size } from "../lib/types";

interface Props { onAdd: (id: string, size: Size) => { capped: boolean } }

function Card({ p, onAdd }: { p: Product; onAdd: Props["onAdd"] }) {
  const stock = readStock()[p.id] ?? p.stock;
  const firstInStock = SIZES.find((s) => stock[s] > 0);
  const [size, setSize] = useState<Size | "">(firstInStock ?? "");
  const [msg, setMsg] = useState("");
  const left = size ? stock[size] : 0;
  return (
    <article className="card">
      <div className="swatch" style={{ background: p.swatch }} role="img" aria-label={`${p.colour} swatch`} />
      <h3>{p.name}</h3>
      <p className="hint">{p.blurb}</p>
      <p className="price">{formatTaka(p.price)}</p>
      <fieldset className="sizes">
        <legend>Size</legend>
        {SIZES.map((s) => (
          <label key={s} className={stock[s] === 0 ? "out" : ""}>
            <input type="radio" name={"size-" + p.id} value={s} disabled={stock[s] === 0}
              checked={size === s} onChange={() => { setSize(s); setMsg(""); }} />
            <span>{s}{stock[s] === 0 ? " (sold out)" : ""}</span>
          </label>
        ))}
      </fieldset>
      {size && left <= 2 && <p className="warn">Only {left} left in {size}.</p>}
      <button className="btn primary" type="button" disabled={!size}
        onClick={() => { if (!size) return; const r = onAdd(p.id, size); setMsg(r.capped ? `No more ${size} in stock: your bag already has them all.` : "Added to your bag."); }}>
        {size ? "Add to bag" : "Sold out"}
      </button>
      <p className="hint" role="status">{msg}</p>
    </article>
  );
}

export function Shop({ onAdd }: Props) {
  return (
    <section aria-labelledby="shop-h">
      <h1 id="shop-h">New in</h1>
      <div className="grid">{PRODUCTS.map((p) => <Card key={p.id} p={p} onAdd={onAdd} />)}</div>
    </section>
  );
}
