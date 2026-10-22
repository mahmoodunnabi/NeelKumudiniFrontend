import type { Product } from "../lib/types";

export const PRODUCTS: Product[] = [
  { id: "kumudini-indigo", name: "Indigo Wrap Dress", price: 3450, colour: "Indigo", swatch: "#28357a",
    blurb: "Cotton-silk wrap with a tie waist. Falls just below the knee.", stock: { S: 3, M: 4, L: 2, XL: 1 } },
  { id: "kumudini-mustard", name: "Mustard Kurta Dress", price: 2890, colour: "Mustard", swatch: "#d9a21b",
    blurb: "Straight-cut kurta dress in handloom cotton, side slits.", stock: { S: 2, M: 5, L: 5, XL: 2 } },
  { id: "kumudini-rose", name: "Rose Block-Print Midi", price: 3990, colour: "Rose", swatch: "#c2576f",
    blurb: "Hand block-printed midi with pockets. Mid-calf length.", stock: { S: 0, M: 2, L: 3, XL: 0 } },
  { id: "kumudini-forest", name: "Forest Anarkali", price: 5290, colour: "Forest green", swatch: "#2f5d46",
    blurb: "Flared Anarkali with a gathered skirt. Ankle length.", stock: { S: 1, M: 1, L: 1, XL: 1 } },
  { id: "kumudini-ivory", name: "Ivory Shirt Dress", price: 3190, colour: "Ivory", swatch: "#efe7d4",
    blurb: "Button-through shirt dress in light muslin.", stock: { S: 4, M: 4, L: 4, XL: 4 } },
  { id: "kumudini-ink", name: "Ink Evening Gown", price: 7490, colour: "Ink black", swatch: "#161827",
    blurb: "Floor-length gown, one piece in stock per size.", stock: { S: 1, M: 1, L: 0, XL: 0 } },
];
