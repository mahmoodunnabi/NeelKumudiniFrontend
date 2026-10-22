import { PRODUCTS } from "../data/products";
import type { Product, Size } from "./types";

const KEY = "nk.inventory.v1";
export const SIZES: Size[] = ["S", "M", "L", "XL"];

type Stock = Record<string, Record<Size, number>>;

const seed = (): Stock =>
  Object.fromEntries(PRODUCTS.map((p) => [p.id, { ...p.stock }]));

export function readStock(): Stock {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...seed(), ...(JSON.parse(raw) as Stock) };
  } catch { /* unreadable storage: fall back to the catalogue numbers */ }
  return seed();
}

export function writeStock(s: Stock) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: stock then lives only for this page */ }
}

export const stockOf = (productId: string, size: Size, s: Stock = readStock()) =>
  s[productId]?.[size] ?? 0;

export const findProduct = (id: string): Product | undefined => PRODUCTS.find((p) => p.id === id);
