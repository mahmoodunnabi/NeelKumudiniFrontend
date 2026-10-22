# Neel Kumudini storefront: Phases 2 and 3

A storefront for Neel Kumudini dresses. Phase 2: guest cart, checkout without an account, and clear delivery information. Phase 3: order confirmation emails, optional accounts, and password reset.

Built fresh in this repo (React 19, TypeScript, Vite, Vitest). There is no backend: the catalogue is in `src/data/products.ts`, and the cart, stock and orders live in the browser's `localStorage`.

## What is in Phase 2

- **Guest cart.** Add by size, edit quantities, remove. Kept in `localStorage`, shared across tabs. A line can never exceed stock, and sold-out sizes cannot be chosen.
- **Guest checkout.** No account. Name, Bangladeshi mobile number (validated, `+88` accepted), optional email, area, full address, courier note. Payment is cash on delivery and the page says so at every step.
- **Delivery clarity.** The shopper picks an area in the bag and sees, before checkout: the fee, the arrival date range, the zone, the order cutoff, that Fridays are skipped, how far they are from free delivery, and the cash-on-delivery rule. The confirmation page repeats the dates and what happens next.
- **Stock races.** Checking and taking stock is one synchronous step, serialised across tabs with the Web Locks API where the browser has it. If someone else takes the last piece, the shopper is told which line is short, nothing is taken, and the bag keeps the lines so they can fix them.

## What is in Phase 3

- **Order confirmation email.** Sent when the shopper gave an email address and the order was placed. It carries the items, delivery fee, total to pay the courier, arrival dates, address and the courier's phone call. Anything the shopper typed is HTML-escaped. Failed orders send nothing.
- **Optional accounts.** Register and sign in with email and password. Orders placed while signed in appear under Account, and the checkout email is prefilled. Guest orders are never attached to an account, so registering later with the same email does not reveal them.
- **Password reset.**
  - The reset form gives the same answer whether or not the email has an account, so it cannot be used to find out who is registered.
  - The token is 256 random bits, works once, and expires after 30 minutes. Only its SHA-256 hash is stored.
  - At most 3 reset emails an hour per address.
  - Using a link retires every other open link for that account. A successful reset signs out every browser that was signed in, clears any sign-in lockout, and sends a "password changed" email.
  - Expired, used and made-up links all show the same page.
- **Sign-in protection.** The same error for a wrong password and an unknown email, and a 15 minute lockout after 5 wrong passwords.
- **Mailbox.** There is no mail server, so "sent" emails appear at `#/mailbox` (linked in the footer). That is where you click the reset link during development.

## Read this before going live

Phase 3 runs entirely in the browser, which is fine for building and demoing and **not safe for real customers**:

- Accounts, password hashes (PBKDF2-SHA256, 210,000 rounds), reset tokens and the lockout counter live in the visitor's own `localStorage`. Anyone with the browser can read or change them, and a reset requested on one device cannot be completed on another.
- No real email leaves the page. `sendMail` in `src/lib/email.ts` only fills the mailbox.
- Nothing proves an email address belongs to the person who typed it (no verification step).

For production, move these behind a server: `register`, `signIn`, `requestPasswordReset`, `resetPassword` (`src/lib/auth.ts`) and `sendMail`. The rules above (token lifetime, single use, hashing the token, same answer for unknown emails, rate limits, session invalidation) are the behaviour to keep. The email templates can stay as they are.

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
npm test         # 51 tests: delivery, cart, checkout races, emails, accounts, password reset
npm run build    # typecheck + production build
```
