export type Size = "S" | "M" | "L" | "XL";

export interface Product {
  id: string;
  name: string;
  /** Price in BDT (taka), whole numbers. */
  price: number;
  colour: string;
  /** CSS colour used as the card swatch. */
  swatch: string;
  blurb: string;
  stock: Record<Size, number>;
}

export interface CartLine {
  productId: string;
  size: Size;
  qty: number;
}

export interface DeliveryQuote {
  zone: ZoneId;
  zoneLabel: string;
  fee: number;
  freeApplied: boolean;
  /** Earliest and latest delivery dates, ISO yyyy-mm-dd. */
  from: string;
  to: string;
}

export type ZoneId = "dhaka" | "dhaka-near" | "outside";

export interface CustomerForm {
  name: string;
  phone: string;
  email: string;
  district: string;
  address: string;
  note: string;
}

export interface Order {
  id: string;
  placedAt: string;
  lines: Array<CartLine & { name: string; unitPrice: number }>;
  customer: CustomerForm;
  subtotal: number;
  delivery: DeliveryQuote;
  total: number;
  payment: "cod";
  /** Set only when the shopper was signed in at checkout. Guest orders are not linked to any account. */
  accountEmail?: string;
}
