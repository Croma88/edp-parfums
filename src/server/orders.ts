import "server-only";
import { and, desc, eq, gt, inArray, ne, sql } from "drizzle-orm";
import { db, type Tx } from "@/db";
import {
  carts,
  cartItems,
  orderEvents,
  orderItems,
  orders,
  payments,
  productVariants,
  products,
  promotionRedemptions,
  promotions,
  refunds,
  stockMovements,
} from "@/db/schema";
import { normalizeKenyanPhone } from "@/lib/utils";
import type { SessionUser } from "./auth";
import { getCart } from "./cart";
import { getRate } from "./delivery";
import { callbackMeta, describeResult, mpesaConfigured, stkPush, stkQuery, type StkCallback } from "./mpesa";
import { sendLowStockAlert, sendOrderConfirmation, sendStatusUpdate } from "./notify";
import { HttpError, randomToken, safeEqual } from "./security";
import { getSettings } from "./settings";

export type OrderStatus = (typeof orders.$inferSelect)["status"];

/* ───────────── Create order ───────────── */

export type CheckoutInput = {
  fullName: string;
  email: string;
  phone: string;
  county: string;
  town: string;
  area: string;
  addressLine: string;
  instructions?: string;
  deliveryRateId: string;
  isGift?: boolean;
  giftWrap?: boolean;
  giftMessage?: string;
  recipientName?: string;
  recipientPhone?: string;
  marketingConsent?: boolean;
  reminderConsent?: boolean;
};

export async function createOrder(input: CheckoutInput, user: SessionUser | null) {
  try {
    const phone = normalizeKenyanPhone(input.phone);
    if (!phone) throw new HttpError(400, "Please enter a valid Kenyan mobile number, e.g. 0712 345 678.");
    const email = input.email.trim().toLowerCase();
    const cart = await getCart({ customer: { userId: user?.id, email, phone }, strict: true });
    if (!cart.id || !cart.lines.length) throw new HttpError(400, "Your bag is empty.");
    if (cart.hasIssues) throw new HttpError(409, "Some items in your bag are no longer available in the requested quantity. Please review your bag.");
    if (cart.couponCode && cart.couponError) throw new HttpError(400, `Coupon ${cart.couponCode}: ${cart.couponError}`);

    const rate = await getRate(input.deliveryRateId, input.county, cart.total);
    if (!rate) throw new HttpError(400, "Please choose a delivery option for your county.");
    const settings = await getSettings();
    const giftWrapFee = input.isGift && input.giftWrap ? settings.checkout.giftWrapFee : 0;
    const total = cart.total + rate.fee + giftWrapFee;
    if (total < 1) throw new HttpError(400, "Order total must be at least KES 1.");

    const recipientPhone = input.isGift && input.recipientPhone ? normalizeKenyanPhone(input.recipientPhone) ?? input.recipientPhone : null;

    const order = await db.transaction(async (tx) => {
      await tx
        .update(orders)
        .set({ status: "cancelled", cancelledAt: new Date(), updatedAt: new Date() })
        .where(and(eq(orders.cartId, cart.id!), inArray(orders.status, ["pending_payment", "payment_failed"]), ne(orders.paymentStatus, "pending")));

      const seq = await tx.execute<{ n: string }>(sql`select nextval('order_number_seq') as n`);
      const orderNumber = `AM${seq.rows[0]!.n}`;
      const [o] = await tx
        .insert(orders)
        .values({
          orderNumber,
          accessToken: randomToken(18),
          userId: user?.id ?? null,
          cartId: cart.id,
          email,
          phone,
          fullName: input.fullName.trim(),
          county: input.county,
          town: input.town.trim(),
          area: input.area.trim(),
          addressLine: input.addressLine.trim(),
          instructions: input.instructions?.trim() || null,
          deliveryRateId: rate.id,
          deliveryMethod: rate.name,
          deliveryEta: rate.etaLabel,
          deliveryFee: rate.fee,
          isGift: !!input.isGift,
          giftWrap: !!(input.isGift && input.giftWrap),
          giftWrapFee,
          giftMessage: input.isGift ? input.giftMessage?.trim().slice(0, 400) || null : null,
          recipientName: input.isGift ? input.recipientName?.trim() || null : null,
          recipientPhone,
          subtotal: cart.subtotal,
          discountTotal: cart.discountTotal,
          total,
          couponCode: cart.discounts.find((d) => d.code)?.code ?? null,
          discounts: cart.discounts,
          marketingConsent: !!input.marketingConsent,
        })
        .returning();
      await tx.insert(orderItems).values(
        cart.lines.map((l) => ({
          orderId: o!.id,
          productId: l.productId,
          variantId: l.variantId,
          productName: l.name,
          variantLabel: `${l.concentration}, ${l.label}`,
          sku: l.sku,
          image: l.image,
          unitPrice: l.unitPrice,
          quantity: l.quantity,
          lineTotal: l.lineTotal,
        })),
      );
      await tx.insert(orderEvents).values({ orderId: o!.id, status: "pending_payment", note: "Order placed, awaiting M-Pesa payment." });
      await tx
        .update(carts)
        .set({ email, phone, name: input.fullName.trim(), reminderConsent: !!input.reminderConsent, userId: user?.id ?? undefined, updatedAt: new Date() })
        .where(eq(carts.id, cart.id!));
      return o!;
    });

    return order;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    const { sbCreateOrder } = await import("./sb-cart");
    return await sbCreateOrder(input, user ? { id: user.id } : null);
  }
}

/* ───────────── Access helpers ───────────── */

export async function getOrderForCustomer(orderNumberOrId: string, token: string | null, user: SessionUser | null) {
  const isUuid = /^[0-9a-f-]{36}$/i.test(orderNumberOrId);
  const o = await db.query.orders.findFirst({
    where: isUuid ? eq(orders.id, orderNumberOrId) : eq(orders.orderNumber, orderNumberOrId.toUpperCase()),
    with: { items: true, payments: { orderBy: [desc(payments.createdAt)] }, events: { orderBy: [desc(orderEvents.createdAt)] } },
  });
  if (!o) return null;
  const owns = (user && o.userId === user.id) || (user && user.role !== "customer") || (token && safeEqual(token, o.accessToken));
  return owns ? o : null;
}

/* ───────────── Payment initiation ───────────── */

export async function initiateMpesaPayment(orderId: string, token: string, phoneRaw: string, user: SessionUser | null) {
  if (!mpesaConfigured()) throw new HttpError(503, "M-Pesa payments are temporarily unavailable. Please contact us to complete your order.");
  const phone = normalizeKenyanPhone(phoneRaw);
  if (!phone) throw new HttpError(400, "Please enter a valid M-Pesa number, e.g. 0712 345 678.");
  const order = await db.query.orders.findFirst({ where: eq(orders.id, orderId), with: { items: true } });
  if (!order || !(safeEqual(token, order.accessToken) || (user && order.userId === user.id))) throw new HttpError(404, "Order not found.");
  if (order.paymentStatus === "paid") return { status: "paid" as const, orderNumber: order.orderNumber };
  if (!["pending_payment", "payment_failed"].includes(order.status)) throw new HttpError(409, "This order can no longer be paid. Please place a new order.");

  // duplicate guard: if a prompt was sent < 60 s ago and is still open, don't send another
  const recent = await db
    .select()
    .from(payments)
    .where(and(eq(payments.orderId, order.id), eq(payments.status, "pending"), gt(payments.createdAt, new Date(Date.now() - 60_000))))
    .limit(1);
  if (recent[0]) return { status: "pending" as const, paymentId: recent[0].id, message: "A payment request was just sent to your phone. Please check it." };

  // stock re-check before taking money
  const variantIds = order.items.map((i) => i.variantId).filter((x): x is string => !!x);
  const stock = variantIds.length ? await db.select({ id: productVariants.id, stock: productVariants.stock }).from(productVariants).where(inArray(productVariants.id, variantIds)) : [];
  for (const it of order.items) {
    const s = stock.find((x) => x.id === it.variantId);
    if (!s || s.stock < it.quantity) throw new HttpError(409, `Sorry, ${it.productName} (${it.variantLabel}) has just sold out. Please update your bag.`);
  }

  const [payment] = await db.insert(payments).values({ orderId: order.id, phone, amount: order.total, status: "initiated" }).returning();
  let result;
  try {
    result = await stkPush({ amount: order.total, phone, accountReference: order.orderNumber, description: `Order ${order.orderNumber}` });
  } catch (e) {
    await db.update(payments).set({ status: "failed", resultDesc: String(e).slice(0, 300), updatedAt: new Date() }).where(eq(payments.id, payment!.id));
    console.error("STK push error", e);
    throw new HttpError(502, "We couldn't reach M-Pesa just now. Please try again in a moment.");
  }
  if (!result.ok) {
    await db
      .update(payments)
      .set({ status: "failed", rawResponse: result.data, resultDesc: result.data.errorMessage || result.data.ResponseDescription || "Rejected", updatedAt: new Date() })
      .where(eq(payments.id, payment!.id));
    throw new HttpError(502, result.data.errorMessage?.includes("Invalid PhoneNumber") ? "M-Pesa rejected that phone number. Please check it and try again." : "M-Pesa could not start the payment. Please try again.");
  }
  await db.transaction(async (tx) => {
    await tx
      .update(payments)
      .set({
        status: "pending",
        merchantRequestId: result.data.MerchantRequestID,
        checkoutRequestId: result.data.CheckoutRequestID,
        rawResponse: result.data,
        updatedAt: new Date(),
      })
      .where(eq(payments.id, payment!.id));
    await tx.update(orders).set({ paymentStatus: "pending", status: "pending_payment", updatedAt: new Date() }).where(eq(orders.id, order.id));
    await tx.insert(orderEvents).values({ orderId: order.id, note: `M-Pesa prompt sent to ${phone}.`, isInternal: true });
  });
  return { status: "pending" as const, paymentId: payment!.id, message: result.data.CustomerMessage ?? "Check your phone and enter your M-Pesa PIN." };
}

/* ───────────── Payment confirmation (callback / query) ───────────── */

export async function handleStkCallback(cb: StkCallback) {
  const [payment] = await db.select().from(payments).where(eq(payments.checkoutRequestId, cb.CheckoutRequestID)).limit(1);
  if (!payment) {
    console.warn("STK callback for unknown CheckoutRequestID", cb.CheckoutRequestID);
    return;
  }
  if (payment.status === "success") return; // idempotent: already processed

  await db.update(payments).set({ rawCallback: cb, updatedAt: new Date() }).where(eq(payments.id, payment.id));

  if (Number(cb.ResultCode) === 0) {
    const meta = callbackMeta(cb);
    if (meta.amount == null || meta.amount !== payment.amount) {
      await db.update(payments).set({ status: "failed", resultCode: 0, resultDesc: `Amount mismatch: expected ${payment.amount}, got ${meta.amount}`, mpesaReceipt: meta.receipt, updatedAt: new Date() }).where(eq(payments.id, payment.id));
      await db.insert(orderEvents).values({ orderId: payment.orderId, isInternal: true, note: `Attention: M-Pesa amount mismatch (expected ${payment.amount}, received ${meta.amount}, receipt ${meta.receipt}). Manual review required.` });
      return;
    }
    await confirmPayment(payment.id, { receipt: meta.receipt, amount: meta.amount, phone: meta.phone, transactionDate: meta.transactionDate, resultDesc: cb.ResultDesc });
  } else {
    await failPayment(payment.id, Number(cb.ResultCode), cb.ResultDesc);
  }
}

export async function confirmPayment(
  paymentId: string,
  info: { receipt: string | null; amount: number | null; phone?: string | null; transactionDate?: string | null; resultDesc?: string; manualBy?: SessionUser },
) {
  const result = await db.transaction(async (tx) => {
    const [payment] = await tx.select().from(payments).where(eq(payments.id, paymentId)).for("update");
    if (!payment || payment.status === "success") return null;
    const lockRes = await tx.select().from(orders).where(eq(orders.id, payment.orderId)).for("update");
    const order = lockRes[0]!;

    await tx
      .update(payments)
      .set({
        status: "success",
        resultCode: 0,
        resultDesc: info.resultDesc ?? "The service request is processed successfully.",
        mpesaReceipt: info.receipt ?? payment.mpesaReceipt,
        paidAmount: info.amount ?? payment.amount,
        paidPhone: info.phone ?? null,
        transactionDate: info.transactionDate ?? null,
        updatedAt: new Date(),
      })
      .where(eq(payments.id, payment.id));

    if (order.paymentStatus === "paid") {
      await tx.insert(orderEvents).values({ orderId: order.id, isInternal: true, note: `Attention: Second successful M-Pesa payment received (${info.receipt ?? "no receipt"}). Refund the duplicate.` });
      return null;
    }

    await tx
      .update(orders)
      .set({ status: "paid", paymentStatus: "paid", paidAt: new Date(), updatedAt: new Date(), cancelledAt: null })
      .where(eq(orders.id, order.id));

    const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    const low = await commitStock(tx, order.id, order.orderNumber, items);

    for (const d of order.discounts) {
      await tx.insert(promotionRedemptions).values({ promotionId: d.promotionId, orderId: order.id, userId: order.userId, email: order.email, phone: order.phone, amount: d.amount });
      await tx.update(promotions).set({ usageCount: sql`${promotions.usageCount} + 1` }).where(eq(promotions.id, d.promotionId));
    }
    if (order.cartId) {
      await tx.delete(cartItems).where(eq(cartItems.cartId, order.cartId));
      await tx.update(carts).set({ status: "converted", couponCode: null, recoveredAt: sql`case when ${carts.reminderSentAt} is not null then now() else null end`, updatedAt: new Date() }).where(eq(carts.id, order.cartId));
    }
    await tx.insert(orderEvents).values({
      orderId: order.id,
      status: "paid",
      note: info.manualBy ? `Payment confirmed manually by ${info.manualBy.email} (M-Pesa ${info.receipt}).` : `M-Pesa payment confirmed${info.receipt ? `, ${info.receipt}` : ""}.`,
    });
    return { orderId: order.id, low };
  });

  if (result) {
    const full = await db.query.orders.findFirst({ where: eq(orders.id, result.orderId), with: { items: true } });
    if (full) await sendOrderConfirmation({ ...full, receipt: info.receipt }).catch((e) => console.error(e));
    if (result.low.length) await sendLowStockAlert(result.low).catch(() => {});
  }
  return !!result;
}

async function commitStock(tx: Tx, orderId: string, orderNumber: string, items: (typeof orderItems.$inferSelect)[]) {
  const low: { name: string; label: string; sku: string; stock: number }[] = [];
  let issue = false;
  for (const it of items) {
    if (!it.variantId) continue;
    const upd = await tx
      .update(productVariants)
      .set({ stock: sql`${productVariants.stock} - ${it.quantity}`, updatedAt: new Date() })
      .where(and(eq(productVariants.id, it.variantId), sql`${productVariants.stock} >= ${it.quantity}`))
      .returning({ stock: productVariants.stock, threshold: productVariants.lowStockThreshold });
    if (!upd[0]) {
      issue = true;
      continue;
    }
    await tx.insert(stockMovements).values({ variantId: it.variantId, change: -it.quantity, balanceAfter: upd[0].stock, reason: "sale", reference: orderNumber });
    if (upd[0].stock <= upd[0].threshold) low.push({ name: it.productName, label: it.variantLabel, sku: it.sku, stock: upd[0].stock });
    if (it.productId) await tx.update(products).set({ soldCount: sql`${products.soldCount} + ${it.quantity}` }).where(eq(products.id, it.productId));
  }
  await tx.update(orders).set({ stockCommitted: true, stockIssue: issue }).where(eq(orders.id, orderId));
  if (issue) await tx.insert(orderEvents).values({ orderId, isInternal: true, note: "Attention: Paid, but at least one item had insufficient stock at confirmation. Check inventory before dispatch." });
  return low;
}

export async function failPayment(paymentId: string, code: number, desc: string) {
  const r = describeResult(code);
  await db.transaction(async (tx) => {
    const [payment] = await tx.select().from(payments).where(eq(payments.id, paymentId)).for("update");
    if (!payment || payment.status === "success") return;
    await tx.update(payments).set({ status: r.status === "success" ? "failed" : r.status, resultCode: code, resultDesc: desc, updatedAt: new Date() }).where(eq(payments.id, paymentId));
    const [order] = await tx.select().from(orders).where(eq(orders.id, payment.orderId)).for("update");
    if (!order || order.paymentStatus === "paid") return;
    const otherPending = await tx.select({ id: payments.id }).from(payments).where(and(eq(payments.orderId, order.id), eq(payments.status, "pending"), ne(payments.id, paymentId))).limit(1);
    if (otherPending.length) return;
    if (order.status === "cancelled") return;
    await tx.update(orders).set({ status: "payment_failed", paymentStatus: "failed", updatedAt: new Date() }).where(eq(orders.id, order.id));
    await tx.insert(orderEvents).values({ orderId: order.id, status: "payment_failed", note: `M-Pesa: ${desc} (code ${code}).` });
  });
}

/**
 * Called while the customer waits. If the callback hasn't arrived, ask Daraja directly
 * (STK Push Query) so a lost callback never leaves an order stuck. Throttled per payment.
 */
export async function reconcilePayment(orderId: string) {
  const pending = await db.select().from(payments).where(and(eq(payments.orderId, orderId), eq(payments.status, "pending"))).orderBy(desc(payments.createdAt));
  for (const p of pending) {
    if (!p.checkoutRequestId) continue;
    const age = Date.now() - p.createdAt.getTime();
    const sinceTouch = Date.now() - p.updatedAt.getTime();
    if (age < 25_000 || sinceTouch < 12_000) continue;
    await db.update(payments).set({ updatedAt: new Date() }).where(eq(payments.id, p.id));
    try {
      const q = await stkQuery(p.checkoutRequestId);
      if (q.ResultCode != null && q.ResultCode !== "") {
        const code = Number(q.ResultCode);
        if (code === 0) await confirmPayment(p.id, { receipt: null, amount: p.amount, resultDesc: q.ResultDesc });
        else await failPayment(p.id, code, q.ResultDesc ?? "Failed");
      } else if (age > 180_000) {
        await failPayment(p.id, 1037, "No response from customer's phone (timed out).");
      }
    } catch (e) {
      console.error("STK query failed", e);
      if (age > 240_000) await failPayment(p.id, 1037, "Payment timed out.");
    }
  }
}

/* ───────────── Admin lifecycle ───────────── */

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ["cancelled"],
  payment_failed: ["cancelled"],
  paid: ["processing", "dispatched", "cancelled"],
  processing: ["dispatched", "cancelled"],
  dispatched: ["delivered"],
  delivered: [],
  cancelled: [],
  refunded: [],
};

export function allowedNextStatuses(s: OrderStatus) {
  return TRANSITIONS[s] ?? [];
}

export async function updateOrderStatus(
  orderId: string,
  next: OrderStatus,
  actor: SessionUser,
  opts: { note?: string; courierName?: string; riderPhone?: string; trackingRef?: string; restock?: boolean; notify?: boolean } = {},
) {
  const updated = await db.transaction(async (tx) => {
    const [o] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
    if (!o) throw new HttpError(404, "Order not found");
    if (!allowedNextStatuses(o.status).includes(next)) throw new HttpError(400, `Cannot move an order from ${o.status} to ${next}.`);
    const now = new Date();
    const patch: Partial<typeof orders.$inferInsert> = { status: next, updatedAt: now };
    if (next === "dispatched") {
      patch.dispatchedAt = now;
      if (opts.courierName !== undefined) patch.courierName = opts.courierName || null;
      if (opts.riderPhone !== undefined) patch.riderPhone = opts.riderPhone || null;
      if (opts.trackingRef !== undefined) patch.trackingRef = opts.trackingRef || null;
    }
    if (next === "delivered") patch.deliveredAt = now;
    if (next === "cancelled") patch.cancelledAt = now;
    await tx.update(orders).set(patch).where(eq(orders.id, orderId));
    if (next === "cancelled" && o.stockCommitted && opts.restock !== false) await restockOrder(tx, o.id, o.orderNumber, actor.id, "cancellation");
    await tx.insert(orderEvents).values({ orderId, status: next, note: opts.note || null, userId: actor.id });
    return { ...o, ...patch };
  });
  if (opts.notify !== false && ["processing", "dispatched", "delivered", "cancelled"].includes(next) && updated.paymentStatus !== "unpaid") {
    await sendStatusUpdate(updated as typeof orders.$inferSelect, next).catch((e) => console.error(e));
  }
}

async function restockOrder(tx: Tx, orderId: string, orderNumber: string, userId: string, reason: "cancellation" | "return") {
  const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  for (const it of items) {
    if (!it.variantId) continue;
    const r = await tx
      .update(productVariants)
      .set({ stock: sql`${productVariants.stock} + ${it.quantity}`, updatedAt: new Date() })
      .where(eq(productVariants.id, it.variantId))
      .returning({ stock: productVariants.stock });
    if (r[0]) await tx.insert(stockMovements).values({ variantId: it.variantId, change: it.quantity, balanceAfter: r[0].stock, reason, reference: orderNumber, userId });
    if (it.productId) await tx.update(products).set({ soldCount: sql`greatest(${products.soldCount} - ${it.quantity}, 0)` }).where(eq(products.id, it.productId));
  }
  await tx.update(orders).set({ stockCommitted: false }).where(eq(orders.id, orderId));
}

export async function recordRefund(orderId: string, actor: SessionUser, input: { amount: number; reason: string; reference?: string; method?: string; restock?: boolean }) {
  await db.transaction(async (tx) => {
    const [o] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
    if (!o) throw new HttpError(404, "Order not found");
    if (!["paid", "partially_refunded"].includes(o.paymentStatus)) throw new HttpError(400, "Only paid orders can be refunded.");
    const prev = await tx.select({ s: sql<number>`coalesce(sum(${refunds.amount}),0)::int` }).from(refunds).where(eq(refunds.orderId, orderId));
    const already = prev[0]?.s ?? 0;
    if (input.amount <= 0 || input.amount + already > o.total) throw new HttpError(400, `Refund must be between 1 and ${o.total - already}.`);
    await tx.insert(refunds).values({ orderId, amount: input.amount, reason: input.reason, reference: input.reference || null, method: input.method || "M-Pesa reversal", restock: !!input.restock, userId: actor.id });
    const full = input.amount + already >= o.total;
    await tx
      .update(orders)
      .set({ paymentStatus: full ? "refunded" : "partially_refunded", status: full ? "refunded" : o.status, updatedAt: new Date() })
      .where(eq(orders.id, orderId));
    if (input.restock && o.stockCommitted) await restockOrder(tx, o.id, o.orderNumber, actor.id, "return");
    await tx.insert(orderEvents).values({ orderId, status: full ? "refunded" : null, note: `Refund of KES ${input.amount.toLocaleString()} recorded, ${input.reason}${input.reference ? ` (ref ${input.reference})` : ""}.`, userId: actor.id });
  });
}
