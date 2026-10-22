# Neel Kumudini storefront: Phase 2

A guest-checkout storefront for Neel Kumudini dresses: guest cart, checkout without an account, and clear delivery information before the shopper commits.

Built fresh in this repo (React 19, TypeScript, Vite, Vitest). There is no backend: the catalogue is in `src/data/products.ts`, and the cart, stock and orders live in the browser's `localStorage`.

## What is in Phase 2

- **Guest cart.** Add by size, edit quantities, remove. Kept in `localStorage`, shared across tabs. A line can never exceed stock, and sold-out sizes cannot be chosen.
- **Guest checkout.** No account. Name, Bangladeshi mobile number (validated, `+88` accepted), optional email, area, full address, courier note. Payment is cash on delivery and the page says so at every step.
- **Delivery clarity.** The shopper picks an area in the bag and sees, before checkout: the fee, the arrival date range, the zone, the order cutoff, that Fridays are skipped, how far they are from free delivery, and the cash-on-delivery rule. The confirmation page repeats the dates and what happens next.
- **Stock races.** Checking and taking stock is one synchronous step, serialised across tabs with the Web Locks API where the browser has it. If someone else takes the last piece, the shopper is told which line is short, nothing is taken, and the bag keeps the lines so they can fix them.

## Delivery rules (assumptions to confirm)

These numbers are placeholders chosen for the build. Edit `src/lib/delivery.ts` to match the real courier terms.

| Zone | Areas | Fee | Working days after dispatch |
| --- | --- | --- | --- |
| Inside Dhaka city | Dhaka city | ৳60 | 1 to 2 |
| Greater Dhaka | Savar/Keraniganj/Dohar/Nawabganj, Gazipur, Narayanganj, Munshiganj, Narsingdi, Manikganj | ৳100 | 2 to 3 |
| Outside Dhaka | all other districts | ৳130 | 3 to 5 |

- Free delivery from ৳5,000 of items.
- Orders before 2:00 pm Dhaka time are dispatched that day, later ones the next working day. Friday is not a working day.

The catalogue (six dresses, prices, stock) is sample data. Replace it with the real range.

## Limits you should know about

`localStorage` stock is per browser. The race protection above makes two tabs in one browser behave, but it cannot stop two different shoppers on two devices buying the same last piece. That needs a server that owns stock and takes it inside a database transaction. `placeOrder` in `src/lib/checkout.ts` is the single function to replace with an API call.

## Run it

```
npm install
npm run dev      # local dev server
npm test         # 25 tests: delivery dates, cart limits, validation, concurrent buyers, guest flow
npm run build    # typecheck + production build
```
