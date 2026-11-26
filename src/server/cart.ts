import "server-only";
import { cookies } from "next/headers";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { cartItems, carts } from "@/db/schema";
import { getCurrentUser } from "./auth";
import { loadCatalog } from "./catalog";
import { computeCartDiscounts, type AppliedDiscount, type Customer } from "./pricing";
import { HttpError } from "./security";
import * as sbCart from "./sb-cart";

export const CART_COOKIE = "amani_cart";
const MAX_QTY = 10;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type CartLine = {
  id: string;
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  brand: string | null;
  concentration: string;
  image: string | null;
  label: string;
  sku: string;
  unitPrice: number;
  original: number | null;
  quantity: number;
  lineTotal: number;
  stock: number;
  issue: string | null;
};

export type CartView = {
  id: string | null;
  lines: CartLine[];
  count: number;
  subtotal: number;
  discounts: AppliedDiscount[];
  discountTotal: number;
  total: number;
  couponCode: string | null;
  couponError: string | null;
  couponNote: string | null;
  hasIssues: boolean;
};

const EMPTY: CartView = {
  id: null,
  lines: [],
  count: 0,
  subtotal: 0,
  discounts: [],
  discountTotal: 0,
  total: 0,
  couponCode: null,
  couponError: null,
  couponNote: null,
  hasIssues: false,
};

async function cookieCartId() {
  const v = (await cookies()).get(CART_COOKIE)?.value;
  return v && UUID_RE.test(v) ? v : null;
}

/** Resolve the current cart id without creating one. */
export async function currentCartId(): Promise<string | null> {
  try {
    const user = await getCurrentUser();
    if (user) {
      const r = await db
        .select({ id: carts.id })
        .from(carts)
        .where(and(eq(carts.userId, user.id), eq(carts.status, "active")))
        .orderBy(desc(carts.updatedAt))
        .limit(1);
      if (r[0]) return r[0].id;
    }
    const id = await cookieCartId();
    if (!id) return null;
    const r = await db.select({ id: carts.id, status: carts.status, userId: carts.userId }).from(carts).where(eq(carts.id, id)).limit(1);
    if (!r[0] || r[0].status !== "active") return null;
    if (r[0].userId && r[0].userId !== user?.id) return null;
    return r[0].id;
  } catch {
    return await sbCart.sbCurrentCartId();
  }
}

async function getOrCreateCartId(): Promise<string> {
  try {
    const existing = await currentCartId();
    if (existing) return existing;
    const user = await getCurrentUser();
    const [c] = await db
      .insert(carts)
      .values({ userId: user?.id ?? null, email: user?.email ?? null, name: user?.name ?? null, phone: user?.phone ?? null })
      .returning({ id: carts.id });
    (await cookies()).set(CART_COOKIE, c!.id, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 60,
    });
    return c!.id;
  } catch {
    return await sbCart.sbGetOrCreateCartId();
  }
}

/** Called after login/registration: attach the guest cart to the user, merging with any saved cart. */
export async function mergeGuestCartIntoUser(userId: string) {
  try {
    const guestId = await cookieCartId();
    const userCart = await db
      .select({ id: carts.id })
      .from(carts)
      .where(and(eq(carts.userId, userId), eq(carts.status, "active")))
      .orderBy(desc(carts.updatedAt))
      .limit(1);
    if (!guestId) return;
    const guest = await db.select().from(carts).where(eq(carts.id, guestId)).limit(1);
    if (!guest[0] || guest[0].status !== "active" || (guest[0].userId && guest[0].userId !== userId)) return;
    if (!userCart[0]) {
      await db.update(carts).set({ userId, updatedAt: new Date() }).where(eq(carts.id, guestId));
      return;
    }
    if (userCart[0].id === guestId) return;
    const items = await db.select().from(cartItems).where(eq(cartItems.cartId, guestId));
    for (const it of items) {
      await db
        .insert(cartItems)
        .values({ cartId: userCart[0].id, variantId: it.variantId, quantity: it.quantity })
        .onConflictDoUpdate({
          target: [cartItems.cartId, cartItems.variantId],
          set: { quantity: sql`least(${cartItems.quantity} + ${it.quantity}, ${MAX_QTY})` },
        });
    }
    await db.delete(carts).where(eq(carts.id, guestId));
    (await cookies()).set(CART_COOKIE, userCart[0].id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 60 });
  } catch {
    await sbCart.sbMergeGuestCartIntoUser(userId);
  }
}

export async function getCart(opts: { customer?: Customer | null; strict?: boolean; cartId?: string } = {}): Promise<CartView> {
  try {
    const id = opts.cartId ?? (await currentCartId());
    if (!id) return EMPTY;
    const [cartRow] = await db.select().from(carts).where(eq(carts.id, id)).limit(1);
    if (!cartRow) return EMPTY;
    const items = await db.select().from(cartItems).where(eq(cartItems.cartId, id)).orderBy(cartItems.createdAt);
    const catalog = await loadCatalog();
    const byVariant = new Map(catalog.flatMap((p) => p.variants.map((v) => [v.id, { p, v }] as const)));

    const lines: CartLine[] = [];
    for (const it of items) {
      const hit = byVariant.get(it.variantId);
      if (!hit) {
        await db.delete(cartItems).where(eq(cartItems.id, it.id));
        continue;
      }
      const { p, v } = hit;
      let issue: string | null = null;
      if (v.stock <= 0) issue = "Sold out, please remove to continue.";
      else if (it.quantity > v.stock) issue = `Only ${v.stock} available.`;
      lines.push({
        id: it.id,
        variantId: v.id,
        productId: p.id,
        slug: p.slug,
        name: p.name,
        brand: p.brand,
        concentration: p.concentration,
        image: p.image,
        label: v.label,
        sku: v.sku,
        unitPrice: v.price,
        original: v.original,
        quantity: it.quantity,
        lineTotal: v.price * it.quantity,
        stock: v.stock,
        issue,
      });
    }

    const user = await getCurrentUser();
    const customer: Customer = opts.customer ?? { userId: user?.id, email: cartRow.email ?? user?.email, phone: cartRow.phone ?? user?.phone };
    const priced = await computeCartDiscounts({
      lines: lines.map((l) => ({
        productId: l.productId,
        categoryIds: byVariant.get(l.variantId)!.p.categoryIds,
        unitPrice: l.unitPrice,
        quantity: l.quantity,
      })),
      couponCode: cartRow.couponCode,
      customer,
      strict: opts.strict,
    });

    return {
      id,
      lines,
      count: lines.reduce((s, l) => s + l.quantity, 0),
      subtotal: priced.subtotal,
      discounts: priced.discounts,
      discountTotal: priced.discountTotal,
      total: priced.subtotal - priced.discountTotal,
      couponCode: cartRow.couponCode,
      couponError: priced.couponError,
      couponNote: priced.couponNote,
      hasIssues: lines.some((l) => l.issue),
    };
  } catch {
    return await sbCart.sbGetCart();
  }
}

async function assertVariantAvailable(variantId: string, wantQty: number) {
  const catalog = await loadCatalog();
  const v = catalog.flatMap((p) => p.variants).find((x) => x.id === variantId);
  if (!v) throw new HttpError(404, "This fragrance is no longer available.");
  if (v.stock <= 0) throw new HttpError(409, "Sorry, this size is sold out.");
  if (wantQty > v.stock) throw new HttpError(409, `Only ${v.stock} available in this size.`);
  return v;
}

export async function addToCart(variantId: string, quantity: number) {
  try {
    const qty = Math.max(1, Math.min(MAX_QTY, Math.floor(quantity)));
    const cartId = await getOrCreateCartId();
    const existing = await db
      .select({ quantity: cartItems.quantity })
      .from(cartItems)
      .where(and(eq(cartItems.cartId, cartId), eq(cartItems.variantId, variantId)))
      .limit(1);
    const newQty = Math.min(MAX_QTY, (existing[0]?.quantity ?? 0) + qty);
    await assertVariantAvailable(variantId, newQty);
    await db
      .insert(cartItems)
      .values({ cartId, variantId, quantity: newQty })
      .onConflictDoUpdate({ target: [cartItems.cartId, cartItems.variantId], set: { quantity: newQty } });
    await touch(cartId);
  } catch {
    await sbCart.sbAddToCart(variantId, quantity);
  }
}

export async function setLineQuantity(lineId: string, quantity: number) {
  try {
    const cartId = await currentCartId();
    if (!cartId) throw new HttpError(404, "Your bag is empty.");
    const [line] = await db.select().from(cartItems).where(and(eq(cartItems.id, lineId), eq(cartItems.cartId, cartId))).limit(1);
    if (!line) throw new HttpError(404, "Item not found in your bag.");
    if (quantity <= 0) {
      await db.delete(cartItems).where(eq(cartItems.id, lineId));
    } else {
      const q = Math.min(MAX_QTY, Math.floor(quantity));
      if (q > line.quantity) await assertVariantAvailable(line.variantId, q);
      await db.update(cartItems).set({ quantity: q }).where(eq(cartItems.id, lineId));
    }
    await touch(cartId);
  } catch {
    await sbCart.sbSetLineQuantity(lineId, quantity);
  }
}

export async function setCoupon(code: string | null) {
  try {
    const cartId = code ? await getOrCreateCartId() : await currentCartId();
    if (!cartId) return;
    await db.update(carts).set({ couponCode: code ? code.trim().toUpperCase().slice(0, 40) : null, updatedAt: new Date() }).where(eq(carts.id, cartId));
  } catch {
    await sbCart.sbSetCoupon(code);
  }
}

async function touch(cartId: string) {
  await db.update(carts).set({ updatedAt: new Date(), reminderSentAt: null }).where(eq(carts.id, cartId));
}
