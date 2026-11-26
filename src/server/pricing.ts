import "server-only";
import { cache } from "react";
import { and, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { orders, promotionRedemptions, promotions } from "@/db/schema";

/*
 * PRICING MODEL (all server-side; the browser never decides a price)
 *
 * 1. Variant base price: `price`, replaced by `salePrice` while its schedule
 *    (saleStartsAt → saleEndsAt) is live. `compareAtPrice` is the "original" price.
 * 2. Automatic item promotions (no code, percentage/fixed, no minimum, not first-order)
 *    reduce the displayed unit price and show a badge on product cards.
 * 3. Cart-level promotions: automatic BOGO / minimum-spend / first-order offers, plus at
 *    most one coupon code. Each respects scope, dates, usage limits and max discount.
 */

export type Promotion = typeof promotions.$inferSelect;
export type Customer = { userId?: string | null; email?: string | null; phone?: string | null };

type VariantPricing = {
  price: number;
  compareAtPrice: number | null;
  salePrice: number | null;
  saleStartsAt: Date | null;
  saleEndsAt: Date | null;
};

export function isSaleLive(v: VariantPricing, now = new Date()) {
  return (
    v.salePrice != null &&
    v.salePrice < v.price &&
    (!v.saleStartsAt || v.saleStartsAt <= now) &&
    (!v.saleEndsAt || v.saleEndsAt > now)
  );
}

export function basePrice(v: VariantPricing, now = new Date()) {
  const current = isSaleLive(v, now) ? v.salePrice! : v.price;
  const reference = Math.max(v.compareAtPrice ?? 0, v.price);
  return { current, original: reference > current ? reference : null };
}

export function isPromoLive(p: Promotion, now = new Date()) {
  return (
    p.isActive &&
    (!p.startsAt || p.startsAt <= now) &&
    (!p.endsAt || p.endsAt > now) &&
    (p.usageLimit == null || p.usageCount < p.usageLimit)
  );
}

export function promoApplies(p: Promotion, productId: string, categoryIds: string[]) {
  if (p.scope === "store") return true;
  if (p.scope === "product") return p.productIds.includes(productId);
  return p.categoryIds.some((c) => categoryIds.includes(c));
}

function isItemLevelAuto(p: Promotion) {
  return !p.code && (p.type === "percentage" || p.type === "fixed") && p.minSubtotal === 0 && !p.firstOrderOnly;
}

export const getLivePromotions = cache(async (): Promise<Promotion[]> => {
  try {
    const rows = await db
      .select()
      .from(promotions)
      .where(
        and(
          eq(promotions.isActive, true),
          sql`(${promotions.startsAt} is null or ${promotions.startsAt} <= now())`,
          sql`(${promotions.endsAt} is null or ${promotions.endsAt} > now())`,
        ),
      );
    return rows.filter((p) => isPromoLive(p));
  } catch {
    const { supabase } = await import("@/db/supabase");
    if (!supabase) return [];
    const { data } = await supabase.from("promotions").select("*").eq("is_active", true);
    const now = new Date();
    return ((data as { id: string; name: string; code: string | null; type: string; value: number; scope: string; product_ids: string[] | null; category_ids: string[] | null; min_subtotal: number; max_discount: number | null; usage_limit: number | null; usage_count: number; per_customer_limit: number | null; first_order_only: boolean; starts_at: string | null; ends_at: string | null; is_active: boolean; show_badge: boolean; badge_label: string | null }[] | null) ?? [])
      .filter((p) => {
        const startsOk = !p.starts_at || new Date(p.starts_at) <= now;
        const endsOk = !p.ends_at || new Date(p.ends_at) > now;
        const usageOk = p.usage_limit == null || p.usage_count < p.usage_limit;
        return startsOk && endsOk && usageOk;
      })
      .map((p) => ({
        id: p.id,
        name: p.name,
        description: null,
        code: p.code,
        type: p.type as Promotion["type"],
        value: p.value,
        scope: p.scope as Promotion["scope"],
        productIds: p.product_ids ?? [],
        categoryIds: p.category_ids ?? [],
        minSubtotal: p.min_subtotal,
        maxDiscount: p.max_discount,
        usageLimit: p.usage_limit,
        usageCount: p.usage_count,
        perCustomerLimit: p.per_customer_limit,
        firstOrderOnly: p.first_order_only,
        startsAt: p.starts_at ? new Date(p.starts_at) : null,
        endsAt: p.ends_at ? new Date(p.ends_at) : null,
        isActive: p.is_active,
        showBadge: p.show_badge,
        badgeLabel: p.badge_label,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));
  }
});

function unitDiscount(p: Promotion, unit: number) {
  let d = p.type === "percentage" ? Math.round((unit * p.value) / 100) : Math.min(p.value, unit);
  if (p.maxDiscount != null) d = Math.min(d, p.maxDiscount);
  return Math.max(0, d);
}

export type DisplayPrice = {
  price: number;
  original: number | null;
  badge: string | null;
  promotionId: string | null;
};

export function priceVariant(
  v: VariantPricing,
  productId: string,
  categoryIds: string[],
  promos: Promotion[],
  now = new Date(),
): DisplayPrice {
  const base = basePrice(v, now);
  let best: { p: Promotion; d: number } | null = null;
  let bogo: Promotion | null = null;
  for (const p of promos) {
    if (!promoApplies(p, productId, categoryIds)) continue;
    if (isItemLevelAuto(p)) {
      const d = unitDiscount(p, base.current);
      if (d > 0 && (!best || d > best.d)) best = { p, d };
    } else if (!p.code && p.type === "bogo" && p.showBadge && !bogo) {
      bogo = p;
    }
  }
  const price = base.current - (best?.d ?? 0);
  const refOriginal = base.original ?? (price < base.current ? base.current : null);
  let badge: string | null = null;
  if (best && best.p.showBadge) badge = best.p.badgeLabel || (best.p.type === "percentage" ? `−${best.p.value}%` : "Offer");
  else if (refOriginal && refOriginal > price) badge = `−${Math.round(((refOriginal - price) / refOriginal) * 100)}%`;
  if (!badge && bogo) badge = bogo.badgeLabel || "Buy one, get one";
  return { price, original: refOriginal && refOriginal > price ? refOriginal : null, badge, promotionId: best?.p.id ?? null };
}

/* ───────────── Cart-level discounts ───────────── */

export type PricedLine = {
  productId: string;
  categoryIds: string[];
  unitPrice: number;
  quantity: number;
};

export type AppliedDiscount = { promotionId: string; name: string; amount: number; code: string | null };

async function hasPaidOrder(c: Customer) {
  try {
    const conds = [];
    if (c.userId) conds.push(eq(orders.userId, c.userId));
    if (c.email) conds.push(sql`lower(${orders.email}) = ${c.email.toLowerCase()}`);
    if (c.phone) conds.push(eq(orders.phone, c.phone));
    if (!conds.length) return false;
    const r = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(orders)
      .where(and(or(...conds), inArray(orders.paymentStatus, ["paid", "refunded", "partially_refunded"])));
    return (r[0]?.n ?? 0) > 0;
  } catch {
    return false;
  }
}

async function customerRedemptions(promotionId: string, c: Customer) {
  try {
    const conds = [];
    if (c.userId) conds.push(eq(promotionRedemptions.userId, c.userId));
    if (c.email) conds.push(sql`lower(${promotionRedemptions.email}) = ${c.email.toLowerCase()}`);
    if (c.phone) conds.push(eq(promotionRedemptions.phone, c.phone));
    if (!conds.length) return 0;
    const r = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(promotionRedemptions)
      .where(and(eq(promotionRedemptions.promotionId, promotionId), or(...conds)));
    return r[0]?.n ?? 0;
  } catch {
    return 0;
  }
}

function promoAmount(p: Promotion, lines: PricedLine[]) {
  const eligible = lines.filter((l) => promoApplies(p, l.productId, l.categoryIds));
  if (!eligible.length) return 0;
  let amount = 0;
  if (p.type === "bogo") {
    const units = eligible.flatMap((l) => Array.from({ length: l.quantity }, () => l.unitPrice)).sort((a, b) => b - a);
    for (let i = 1; i < units.length; i += 2) amount += units[i]!;
  } else {
    const eligibleSubtotal = eligible.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
    amount = p.type === "percentage" ? Math.round((eligibleSubtotal * p.value) / 100) : Math.min(p.value, eligibleSubtotal);
  }
  if (p.maxDiscount != null) amount = Math.min(amount, p.maxDiscount);
  return Math.max(0, amount);
}

export async function computeCartDiscounts(opts: {
  lines: PricedLine[];
  couponCode?: string | null;
  customer?: Customer | null;
  /** strict = at checkout: identity-based rules are enforced. Otherwise they are previewed. */
  strict?: boolean;
}) {
  const { lines, customer, strict } = opts;
  const promos = await getLivePromotions();
  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const discounts: AppliedDiscount[] = [];
  let couponError: string | null = null;
  let couponNote: string | null = null;
  const hasIdentity = !!(customer?.userId || customer?.email || customer?.phone);

  const passesCustomerRules = async (p: Promotion): Promise<string | null> => {
    if (p.firstOrderOnly) {
      if (!hasIdentity) return strict ? "This offer is for first orders only." : "pending";
      if (await hasPaidOrder(customer!)) return "This offer is only available on your first order.";
    }
    if (p.perCustomerLimit != null) {
      if (!hasIdentity) return strict ? "This offer has a per-customer limit." : "pending";
      if ((await customerRedemptions(p.id, customer!)) >= p.perCustomerLimit) return "You have already used this offer.";
    }
    return null;
  };

  // automatic cart-level promotions
  for (const p of promos) {
    if (p.code || isItemLevelAuto(p)) continue;
    if (subtotal < p.minSubtotal) continue;
    const rule = await passesCustomerRules(p);
    if (rule) continue;
    const amount = promoAmount(p, lines);
    if (amount > 0) discounts.push({ promotionId: p.id, name: p.name, amount, code: null });
  }

  // coupon
  const code = opts.couponCode?.trim().toUpperCase();
  if (code) {
    const p = promos.find((x) => x.code?.toUpperCase() === code);
    if (!p) {
      let exists: { id: string }[] = [];
    try {
      exists = await db.select({ id: promotions.id }).from(promotions).where(sql`upper(${promotions.code}) = ${code}`).limit(1);
    } catch {
      exists = [];
    }
      couponError = exists.length ? "This code has expired or is no longer available." : "We don't recognise that code.";
    } else if (subtotal < p.minSubtotal) {
      couponError = `Spend KES ${p.minSubtotal.toLocaleString("en-KE")} or more to use this code.`;
    } else {
      const rule = await passesCustomerRules(p);
      if (rule && rule !== "pending") couponError = rule;
      else {
        const amount = promoAmount(p, lines);
        if (amount <= 0) couponError = "This code doesn't apply to the items in your bag.";
        else {
          discounts.push({ promotionId: p.id, name: p.name, amount, code: p.code });
          if (rule === "pending") couponNote = "Eligibility is confirmed at checkout.";
        }
      }
    }
  }

  let discountTotal = discounts.reduce((s, d) => s + d.amount, 0);
  if (discountTotal > subtotal) {
    // scale the last discount down so the total never goes negative
    const excess = discountTotal - subtotal;
    discounts[discounts.length - 1]!.amount -= excess;
    discountTotal = subtotal;
  }
  return { subtotal, discounts, discountTotal, couponError, couponNote };
}
