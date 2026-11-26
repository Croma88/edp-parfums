/**
 * End-to-end test of the customer journey and payment edge cases against a running server.
 * Requires: the app on APP_URL and `npm run mock:daraja` with MPESA_BASE_URL pointing at it.
 *
 *   npm run test:e2e
 */
import "dotenv/config";
import { Pool } from "pg";

const BASE = process.env.E2E_URL || process.env.APP_URL || "http://localhost:3000";
const url = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;
const pool = new Pool({ connectionString: url });
let passed = 0;
const failures: string[] = [];

function check(cond: unknown, label: string) {
  if (cond) {
    passed++;
    console.log(`  ✓ ${label}`);
  } else {
    failures.push(label);
    console.log(`  ✗ ${label}`);
  }
}

class Client {
  jar = new Map<string, string>();
  async req(path: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers);
    headers.set("Origin", BASE);
    if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    headers.set("Cookie", [...this.jar].map(([k, v]) => `${k}=${v}`).join("; "));
    const res = await fetch(BASE + path, { ...init, headers, redirect: "manual" });
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(";");
      const [k, v] = kv!.split("=");
      this.jar.set(k!.trim(), v ?? "");
    }
    return res;
  }
  async json<T = any>(path: string, init?: RequestInit): Promise<{ status: number; body: T }> {
    const r = await this.req(path, init);
    return { status: r.status, body: (await r.json().catch(() => ({}))) as T };
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const q = async (sql: string, params: unknown[] = []) => (await pool.query(sql, params)).rows;

async function variantOf(c: Client, slug: string, label?: string) {
  const { body } = await c.json(`/api/quick-view?slug=${slug}`);
  const v = label ? body.product.variants.find((x: any) => x.label === label) : body.product.variants[0];
  return v as { id: string; price: number; stock: number; label: string };
}

async function checkout(c: Client, email: string, extra: Record<string, unknown> = {}) {
  const rates = await c.json(`/api/delivery?county=Nairobi`);
  const rate = rates.body.rates[0];
  return c.json("/api/checkout", {
    method: "POST",
    body: JSON.stringify({
      fullName: "Test Customer",
      email,
      phone: "0712345670",
      county: "Nairobi",
      town: "Nairobi",
      area: "Kilimani",
      addressLine: "Argwings Kodhek Rd, Apt 4B",
      deliveryRateId: rate.id,
      reminderConsent: true,
      ...extra,
    }),
  });
}

async function waitFor(c: Client, orderId: string, token: string, until: (b: any) => boolean, ms = 40_000) {
  const end = Date.now() + ms;
  let last: any;
  while (Date.now() < end) {
    last = (await c.json(`/api/payments/mpesa/status?orderId=${orderId}&token=${token}`)).body;
    if (until(last)) return last;
    await sleep(1500);
  }
  return last;
}

async function main() {
  const run = Date.now().toString(36);
  console.log(`\nE2E against ${BASE}\n`);

  /* 1. Discovery */
  console.log("Product discovery");
  const c = new Client();
  check((await c.req("/")).status === 200, "home page renders");
  const shop = await c.req("/shop?gender=men&sort=price-asc");
  check(shop.status === 200 && (await shop.text()).includes("Karura Vetiver"), "shop filters by gender and lists products from the database");
  const search = await c.json("/api/search?q=oud");
  check(search.body.results.length >= 2, `search for "oud" returns ${search.body.results.length} results`);
  check((await c.req("/products/karura-vetiver")).status === 200, "product page renders");

  /* 2. Cart */
  console.log("\nCart");
  const v = await variantOf(c, "karura-vetiver", "50 ml");
  const stockBefore = (await q(`select stock from product_variants where id=$1`, [v.id]))[0].stock;
  let cart = await c.json("/api/cart", { method: "POST", body: JSON.stringify({ variantId: v.id, quantity: 2 }) });
  check(cart.status === 200 && cart.body.count === 2, "add to cart updates count to 2");
  check(cart.body.subtotal === v.price * 2, `subtotal computed on the server (KES ${cart.body.subtotal})`);
  cart = await c.json("/api/cart", { method: "PATCH", body: JSON.stringify({ lineId: cart.body.lines[0].id, quantity: 1 }) });
  check(cart.body.count === 1, "decrease quantity");
  const cx = new Client();
  const scarce = await variantOf(cx, "karura-vetiver", "100 ml");
  const tooMany = await cx.json("/api/cart", { method: "POST", body: JSON.stringify({ variantId: scarce.id, quantity: scarce.stock + 1 }) });
  check(tooMany.status === 409, `adding more than available stock is refused ("${tooMany.body.error}")`);
  const bad = await c.json("/api/cart/coupon", { method: "POST", body: JSON.stringify({ code: "NOPE123" }) });
  check(bad.status === 400, `unknown coupon rejected ("${bad.body.error}")`);
  const coupon = await c.json("/api/cart/coupon", { method: "POST", body: JSON.stringify({ code: "karibu10" }) });
  const expectedDiscount = Math.min(3000, Math.round(v.price * 0.1));
  check(coupon.status === 200 && coupon.body.discountTotal === expectedDiscount, `KARIBU10 applies 10% (KES ${coupon.body.discountTotal})`);
  const persisted = await c.json("/api/cart");
  check(persisted.body.count === 1 && persisted.body.couponCode === "KARIBU10", "cart persists across requests via cookie");
  const xsite = await fetch(BASE + "/api/cart", { method: "POST", headers: { Origin: "https://evil.example", "Content-Type": "application/json", Cookie: [...c.jar].map(([k, val]) => `${k}=${val}`).join("; ") }, body: JSON.stringify({ variantId: v.id, quantity: 1 }) });
  check(xsite.status === 403, "cross-origin POST is blocked");

  /* 3. Checkout + M-Pesa success */
  console.log("\nCheckout and M-Pesa (success)");
  const email = `e2e-${run}@example.com`;
  const co = await checkout(c, email, { isGift: true, giftWrap: true, giftMessage: "Happy birthday", recipientName: "Achieng" });
  check(co.status === 200 && co.body.orderNumber?.startsWith("AM"), `order created ${co.body.orderNumber}`);
  const [o1] = await q(`select * from orders where id=$1`, [co.body.orderId]);
  check(o1.status === "pending_payment" && o1.payment_status === "unpaid", "order starts as PENDING PAYMENT, not paid");
  check(o1.total === v.price - expectedDiscount + o1.delivery_fee + o1.gift_wrap_fee, `total validated on server (KES ${o1.total} incl. delivery ${o1.delivery_fee}, gift wrap ${o1.gift_wrap_fee})`);
  const badPhone = await c.json("/api/payments/mpesa/stk", { method: "POST", body: JSON.stringify({ orderId: co.body.orderId, token: co.body.token, phone: "12345" }) });
  check(badPhone.status === 400, "invalid M-Pesa number rejected");
  const wrongToken = await c.json("/api/payments/mpesa/stk", { method: "POST", body: JSON.stringify({ orderId: co.body.orderId, token: "x".repeat(24), phone: "0712345670" }) });
  check(wrongToken.status === 404, "payment cannot be started without the order's access token");
  const stk = await c.json("/api/payments/mpesa/stk", { method: "POST", body: JSON.stringify({ orderId: co.body.orderId, token: co.body.token, phone: "0712345670" }) });
  check(stk.status === 200 && stk.body.status === "pending", "STK push sent, order awaiting confirmation");
  const dup = await c.json("/api/payments/mpesa/stk", { method: "POST", body: JSON.stringify({ orderId: co.body.orderId, token: co.body.token, phone: "0712345670" }) });
  check(dup.body.paymentId === stk.body.paymentId, "double-clicking Pay Now does not send a second prompt");
  const [mid] = await q(`select status from orders where id=$1`, [co.body.orderId]);
  check(mid.status === "pending_payment", "still not paid before Safaricom's callback");
  const st = await waitFor(c, co.body.orderId, co.body.token, (b) => b.paid);
  check(st?.paid === true, "callback received, order marked PAID");
  const [o2] = await q(`select * from orders where id=$1`, [co.body.orderId]);
  const [p2] = await q(`select * from payments where order_id=$1 and status='success'`, [co.body.orderId]);
  check(o2.status === "paid" && o2.paid_at, "order status PAID with timestamp");
  check(p2?.mpesa_receipt?.length === 10, `M-Pesa receipt stored (${p2?.mpesa_receipt})`);
  const stockAfter = (await q(`select stock from product_variants where id=$1`, [v.id]))[0].stock;
  check(stockAfter === stockBefore - 1, `stock reduced after confirmed payment (${stockBefore} → ${stockAfter})`);
  const red = await q(`select * from promotion_redemptions where order_id=$1`, [co.body.orderId]);
  check(red.length === 1, "coupon redemption recorded");
  const cartAfter = await c.json("/api/cart");
  check(cartAfter.body.count === 0, "bag emptied after payment");
  const conf = await c.req(`/order/${o2.order_number}?t=${co.body.token}`);
  const confHtml = await conf.text();
  check(conf.status === 200 && confHtml.includes(p2.mpesa_receipt) && confHtml.includes("Thank you"), "confirmation page shows order and M-Pesa reference");
  const notify = await q(`select * from notification_log where recipient=$1`, [email]);
  check(notify.some((n) => n.template === "order_confirmation"), "order confirmation email queued");

  /* 4. Callback security + idempotency */
  console.log("\nCallback security");
  const replay = await fetch(`${BASE}/api/payments/mpesa/callback/${process.env.MPESA_CALLBACK_SECRET}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ Body: { stkCallback: p2.raw_callback } }) });
  check(replay.status === 200, "replayed callback acknowledged");
  const stockReplay = (await q(`select stock from product_variants where id=$1`, [v.id]))[0].stock;
  check(stockReplay === stockAfter, "replayed callback does not double-process (stock unchanged)");
  const forged = await fetch(`${BASE}/api/payments/mpesa/callback/wrong-secret`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ Body: { stkCallback: p2.raw_callback } }) });
  check(forged.status === 404, "callback with wrong secret path rejected");
  const reuse = await c.json("/api/payments/mpesa/stk", { method: "POST", body: JSON.stringify({ orderId: co.body.orderId, token: co.body.token, phone: "0712345670" }) });
  check(reuse.body.status === "paid", "paid order cannot be charged again");

  /* 5. Failure, retry */
  console.log("\nCancelled payment, then retry");
  const c2 = new Client();
  const v2 = await variantOf(c2, "lamu-tide", "50 ml");
  await c2.json("/api/cart", { method: "POST", body: JSON.stringify({ variantId: v2.id, quantity: 1 }) });
  const co2 = await checkout(c2, `e2e-cancel-${run}@example.com`);
  await c2.json("/api/payments/mpesa/stk", { method: "POST", body: JSON.stringify({ orderId: co2.body.orderId, token: co2.body.token, phone: "0712345672" }) });
  const st2 = await waitFor(c2, co2.body.orderId, co2.body.token, (b) => b.lastPayment?.status === "cancelled");
  check(st2?.lastPayment?.status === "cancelled" && st2.orderStatus === "payment_failed", "user cancellation recorded as PAYMENT FAILED, not paid");
  check(/cancelled/i.test(st2?.lastPayment?.message ?? ""), `customer sees a clear message ("${st2?.lastPayment?.message}")`);
  check((await c2.json("/api/cart")).body.count === 1, "bag is kept after a failed payment");
  await sleep(500);
  const retry = await c2.json("/api/payments/mpesa/stk", { method: "POST", body: JSON.stringify({ orderId: co2.body.orderId, token: co2.body.token, phone: "0712345670" }) });
  check(retry.status === 200, "retry payment allowed");
  const st2b = await waitFor(c2, co2.body.orderId, co2.body.token, (b) => b.paid);
  check(st2b?.paid, "retry succeeds and order is PAID");

  /* 6. Insufficient funds + wrong amount */
  console.log("\nInsufficient funds and amount tampering");
  const c3 = new Client();
  const v3 = await variantOf(c3, "bergamo-1907", "100 ml");
  await c3.json("/api/cart", { method: "POST", body: JSON.stringify({ variantId: v3.id, quantity: 1 }) });
  const co3 = await checkout(c3, `e2e-funds-${run}@example.com`);
  await c3.json("/api/payments/mpesa/stk", { method: "POST", body: JSON.stringify({ orderId: co3.body.orderId, token: co3.body.token, phone: "0712345671" }) });
  const st3 = await waitFor(c3, co3.body.orderId, co3.body.token, (b) => b.lastPayment?.status === "failed");
  check(st3?.lastPayment?.status === "failed" && /insufficient/i.test(st3.lastPayment.message), "insufficient balance handled");
  await sleep(500);
  await c3.json("/api/payments/mpesa/stk", { method: "POST", body: JSON.stringify({ orderId: co3.body.orderId, token: co3.body.token, phone: "0712345675" }) });
  await sleep(5000);
  const [o3] = await q(`select payment_status from orders where id=$1`, [co3.body.orderId]);
  const notes = await q(`select note from order_events where order_id=$1 and is_internal`, [co3.body.orderId]);
  check(o3.payment_status !== "paid", "callback with the wrong amount does NOT mark the order paid");
  check(notes.some((n) => /amount mismatch/i.test(n.note)), "amount mismatch flagged for manual review");

  /* 7. Lost callback → STK query reconciliation */
  console.log("\nLost callback, recovered with STK Query (takes ~30 s)");
  const c4 = new Client();
  const v4 = await variantOf(c4, "fico-verde", "50 ml");
  await c4.json("/api/cart", { method: "POST", body: JSON.stringify({ variantId: v4.id, quantity: 1 }) });
  const co4 = await checkout(c4, `e2e-lost-${run}@example.com`);
  await c4.json("/api/payments/mpesa/stk", { method: "POST", body: JSON.stringify({ orderId: co4.body.orderId, token: co4.body.token, phone: "0712345674" }) });
  const st4 = await waitFor(c4, co4.body.orderId, co4.body.token, (b) => b.paid, 60_000);
  check(st4?.paid, "order confirmed via server-side STK Query when no callback arrives");

  /* 8. Tracking, cron, admin protection */
  console.log("\nTracking and protection");
  const track = await c.req(`/track-order?number=${o2.order_number}&contact=${encodeURIComponent(email)}`);
  check((await track.text()).includes("Paid"), "order tracking by number and email");
  const wrongTrack = await c.req(`/track-order?number=${o2.order_number}&contact=someone@else.com`);
  check(!(await wrongTrack.text()).includes("Argwings"), "tracking does not leak orders to the wrong contact");
  const cron = await fetch(`${BASE}/api/cron/maintenance`, { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } });
  check(cron.status === 200, "maintenance task runs with the cron secret");
  check((await fetch(`${BASE}/api/cron/maintenance`)).status === 401, "cron endpoints reject unauthenticated calls");
  const adm = await fetch(`${BASE}/admin/orders`, { redirect: "manual" });
  check(adm.status === 307 || adm.status === 308 || adm.status === 302, "admin pages redirect anonymous visitors to sign-in");
  const exp = await fetch(`${BASE}/api/admin/export?type=orders`);
  check(exp.status === 401, "admin export requires authentication");

  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length) console.log("Failed:\n - " + failures.join("\n - "));
  await pool.end();
  process.exit(failures.length ? 1 : 0);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
