# AMANI Parfums: luxury perfume e-commerce for Kenya

One Next.js application and one PostgreSQL database serve the storefront, the admin back office and M-Pesa payments. A price changed, an image uploaded or a discount created in the admin is live on the store as soon as you press Save.

The brand name, every image and all copy are placeholders, editable in **Admin > Website content**. The catalogue is seeded with fictional houses and illustrated bottles so you can see the whole flow before you add real stock and photography.

---

## What is included

**Storefront**
- Home page with announcement bar, sticky header, hero, category arches, bestsellers, two promotional banners, benefits, brand story, testimonials and newsletter. Every section is editable in the admin.
- Shop and collection pages, filterable by gender, family, price, concentration, house, occasion and availability, with six sort orders, search and pagination.
- Product pages with gallery (zoom and full-screen viewer), sizes, live stock, KES pricing with original price and badges, top/heart/base notes pyramid, longevity and sillage, occasions, verified-purchase reviews, related fragrances, and Product + Breadcrumb schema.
- Bag drawer and bag page: quantities, coupon codes, free-delivery progress, stock validation. The bag persists across sessions and devices (it moves to the account on sign-in).
- Checkout with county-based delivery options, gift mode (wrap fee, handwritten message, different recipient), consent for reminders and marketing, and guest checkout.
- M-Pesa STK Push payment with live waiting screen, clear failure messages and retry.
- Order confirmation, order tracking by number and email or phone, customer accounts (register, sign in, reset password, profile, saved addresses, order history with M-Pesa references), wishlist (also for guests), Fragrance Finder quiz, About, Contact, Shipping, Returns, FAQ, Privacy and Terms pages.
- SEO: per-page titles and descriptions, canonical URLs, Open Graph, XML sitemap, robots.txt, image alt text, clean URLs.

**Admin** (`/admin`)
- Overview: sales today, this month and all-time, average order value, revenue chart (daily, weekly, monthly), order counts by status, repeat-customer rate, bestsellers, low stock, discount performance, abandoned-bag recovery.
- Orders: search and filter, full detail, M-Pesa transaction log, lifecycle (Pending payment > Paid > Processing > Dispatched > Delivered, plus Payment failed, Cancelled and Refunded), courier and rider details, internal and customer-visible notes, refunds, manual payment confirmation, CSV export. Customers get an email and optional SMS at each step.
- Products: create, edit, delete, hide; multiple sizes each with SKU, price, original price, scheduled sale price, stock and low-stock threshold; image upload (auto-converted to WebP), alt text and ordering; notes, family, longevity, sillage, occasions, tags, categories, SEO fields, and featured, bestseller and new flags. Bulk pricing tool: % or KES off (optionally scheduled), end sale, raise prices.
- Inventory: stock by size, low and out-of-stock views, receive stock, corrections and returns, full movement history.
- Promotions: percentage, fixed, buy-one-get-one; store, category or product scope; coupon or automatic; start and expiry dates; minimum spend; maximum discount; total and per-customer limits; first-order-only; product badges. All discounts are calculated on the server.
- Also: customers (spend, repeat buyers, guests, disable account), reviews (approve, reject, feature, add testimonials), categories and houses, website content, delivery zones and rates, subscribers and contact messages, team (admin and staff roles) and audit log.

---

## How M-Pesa payment works

1. The customer submits checkout. The server re-prices the bag, re-checks stock, applies discounts and delivery, and creates the order as **Pending payment**.
2. The order page asks the server to start an STK Push. The server calls Daraja with credentials that never leave the server. A second prompt is not sent while one is still open.
3. The customer enters their PIN. Safaricom posts the result to `/api/payments/mpesa/callback/<MPESA_CALLBACK_SECRET>`.
4. The callback is checked. The secret path is compared in constant time, an optional IP allowlist is applied, the payload is validated, the CheckoutRequestID must match a payment we started, and the amount must equal the order total. Only then is the order marked **Paid**. In the same database transaction, the receipt is stored, stock is reduced, coupon use is recorded and the bag is emptied. Repeated callbacks are ignored.
5. If the callback never arrives, the waiting page triggers a server-side **STK Push Query**, so a lost callback never leaves an order stuck. Stale requests time out automatically.
6. A cancelled, failed or timed-out payment sets the order to **Payment failed**. The customer sees why, keeps their bag and can retry. Pressing Pay now never marks an order as paid.

---

## Run it locally

Requirements: Node 20+ and PostgreSQL 14+.

```bash
npm install
cp .env.example .env.local        # fill DATABASE_URL, CRON_SECRET, MPESA_*
cp .env.local .env                # scripts read .env
npm run db:setup                  # creates tables, seeds catalogue and the first admin
npm run dev                       # http://localhost:3000, admin at /admin
```

### Testing payments without a phone

`scripts/mock-daraja.ts` is a local stand-in for Safaricom with the same API contract. It sends a real-format callback back to your app.

```bash
# .env.local:  MPESA_BASE_URL=http://localhost:4010   (development only)
npm run mock:daraja               # terminal 1
npm run dev                       # terminal 2
npm run test:e2e                  # terminal 3: 47 automated checks
```

The last digit of the phone number picks the outcome: `0` success, `1` insufficient funds, `2` cancelled, `3` timeout, `4` lost callback (recovered by STK Query), `5` wrong amount (rejected).

### Testing against the real Daraja sandbox

1. Create an app at https://developer.safaricom.co.ke with **M-Pesa Express** enabled. Copy the Consumer Key and Secret.
2. On the test credentials page, note the sandbox shortcode **174379** and its passkey.
3. Safaricom must be able to reach your callback, so expose your machine with a tunnel (`ngrok http 3000`) and set `MPESA_CALLBACK_BASE_URL` to the https tunnel URL.
4. Remove `MPESA_BASE_URL`, set `MPESA_ENV=sandbox`, restart, and pay with your Safaricom number. The sandbox sends a real prompt; no money moves.

---

## Go live

1. **Database:** create a Supabase (or Neon) project and copy its connection string into `DATABASE_URL`. Run `npm run db:setup` once from your computer against it, with `ADMIN_EMAIL` and `ADMIN_PASSWORD` set.
2. **Images:** create a Cloudinary account (or a public Supabase Storage bucket) and set its keys. Uploads are not stored on disk on Vercel.
3. **Email:** create a Resend account, verify your domain, and set `RESEND_API_KEY` and `EMAIL_FROM`. Without a key, emails are only logged.
4. **Hosting:** import the repository into Vercel, add every variable from `.env.example`, and deploy. Add your domain under Project > Domains; HTTPS is automatic. `vercel.json` schedules the reminder and housekeeping tasks. The Hobby plan only runs daily schedules, so use Pro, or call the two `/api/cron/*` URLs from any scheduler with header `Authorization: Bearer <CRON_SECRET>`.
5. **M-Pesa production:** in the Daraja portal, use **Go Live** to link your Paybill or Till. Safaricom emails the production passkey. Set `MPESA_ENV=production`, the production key and secret, `MPESA_SHORTCODE`, `MPESA_PASSKEY` and, for a Till, `MPESA_TRANSACTION_TYPE=CustomerBuyGoodsOnline` and `MPESA_PARTY_B`. Make sure `MPESA_BASE_URL` is **not** set. Place a KES 10 test order and refund it.
6. **Content:** sign in at `/admin`, change the admin password (Team), then replace the brand name, logo, hero, banners, story, contact details, policies and products. The seeded fictional products can be hidden or deleted.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Develop, build, serve |
| `npm run db:generate` | Create a migration after editing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Seed starter data (safe to re-run) |
| `npm run admin:create -- email "Name" password` | Create or promote an administrator |
| `npm run mock:daraja` | Local M-Pesa test double |
| `npm run test:e2e` | End-to-end customer and payment tests |
| `npx tsx scripts/generate-images.ts` | Regenerate the placeholder illustrations |

## Security notes

- Passwords hashed with bcrypt (cost 12). Sessions are opaque random tokens stored hashed, in httpOnly SameSite cookies. Admin sessions expire after 12 hours.
- Roles: `customer`, `staff` (orders, inventory, customers, reviews) and `admin` (everything). Checked on every admin page, server action and API route, not only in middleware.
- Prices, discounts, delivery fees and stock are always computed on the server. JSON APIs reject cross-site requests by checking the Origin header; server actions have Next.js's built-in protection.
- Postgres-backed rate limits apply to sign-in, registration, password reset, coupons, checkout, payment start and contact forms.
- All queries are parameterised (Drizzle ORM). React escapes output, and CSV exports neutralise spreadsheet formulas.
- An audit log records sign-ins, price, stock, promotion, content, refund and role changes.
- Before launch, consider adding a Content-Security-Policy suited to your analytics and chat tools.

## Project layout

```
src/app/(shop)/          storefront pages
src/app/admin/           back office
src/app/api/             cart, checkout, payments, search, cron, exports
src/server/              auth, pricing, cart, orders, M-Pesa, email/SMS, storage, analytics
src/db/schema.ts         the relational schema (products, variants, orders, payments, ...)
drizzle/                 SQL migrations
scripts/                 migrate, seed, create-admin, mock-daraja, e2e, image generator
```
