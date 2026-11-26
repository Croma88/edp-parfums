import "server-only";
import { cookies } from "next/headers";
import { supabase } from "@/db/supabase";
import { getCurrentUser } from "./auth";
import { loadCatalog } from "./catalog";
import { sbLoadCatalog } from "./sb-catalog";
import { type Promotion } from "./pricing";
import { HttpError, randomToken } from "./security";
import { normalizeKenyanPhone } from "@/lib/utils";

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
  discounts: { promotionId: string; name: string; amount: number; code: string | null }[];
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

type RawCart = {
  id: string;
  user_id: string | null;
  email: string | null;
  phone: string | null;
  name: string | null;
  coupon_code: string | null;
  status: string;
};

type RawCartItem = {
  id: string;
  cart_id: string;
  variant_id: string;
  quantity: number;
};

type RawPromotion = {
  id: string;
  name: string;
  code: string | null;
  type: string;
  value: number;
  scope: string;
  product_ids: string[] | null;
  category_ids: string[] | null;
  min_subtotal: number;
  max_discount: number | null;
  usage_limit: number | null;
  usage_count: number;
  per_customer_limit: number | null;
  first_order_only: boolean;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  show_badge: boolean;
  badge_label: string | null;
};

type RawDeliveryZone = {
  id: string;
  name: string;
  counties: string[];
  is_active: boolean;
  sort_order: number;
};

type RawDeliveryRate = {
  id: string;
  zone_id: string;
  name: string;
  description: string | null;
  fee: number;
  free_over: number | null;
  eta_label: string;
  is_active: boolean;
  sort_order: number;
};

async function cookieCartId() {
  const v = (await cookies()).get(CART_COOKIE)?.value;
  return v && UUID_RE.test(v) ? v : null;
}

async function sbGetLivePromotions(): Promise<Promotion[]> {
  if (!supabase) return [];
  const { data } = await supabase.from("promotions").select("*").eq("is_active", true);
  const now = new Date();
  return ((data as RawPromotion[] | null) ?? [])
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

function isItemLevelAuto(p: Promotion) {
  return !p.code && (p.type === "percentage" || p.type === "fixed") && p.minSubtotal === 0 && !p.firstOrderOnly;
}

function promoApplies(p: Promotion, productId: string, categoryIds: string[]) {
  if (p.scope === "store") return true;
  if (p.scope === "product") return p.productIds.includes(productId);
  return p.categoryIds.some((c) => categoryIds.includes(c));
}

function unitDiscount(p: Promotion, unit: number) {
  let d = p.type === "percentage" ? Math.round((unit * p.value) / 100) : Math.min(p.value, unit);
  if (p.maxDiscount != null) d = Math.min(d, p.maxDiscount);
  return Math.max(0, d);
}

function promoAmount(p: Promotion, lines: { productId: string; categoryIds: string[]; unitPrice: number; quantity: number }[]) {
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

async function sbComputeCartDiscounts(opts: {
  lines: { productId: string; categoryIds: string[]; unitPrice: number; quantity: number }[];
  couponCode?: string | null;
}): Promise<{
  subtotal: number;
  discounts: { promotionId: string; name: string; amount: number; code: string | null }[];
  discountTotal: number;
  couponError: string | null;
  couponNote: string | null;
}> {
  const promos = await sbGetLivePromotions();
  const subtotal = opts.lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const discounts: { promotionId: string; name: string; amount: number; code: string | null }[] = [];
  let couponError: string | null = null;

  for (const p of promos) {
    if (p.code || isItemLevelAuto(p)) continue;
    if (subtotal < p.minSubtotal) continue;
    const amount = promoAmount(p, opts.lines);
    if (amount > 0) discounts.push({ promotionId: p.id, name: p.name, amount, code: null });
  }

  const code = opts.couponCode?.trim().toUpperCase();
  if (code) {
    const p = promos.find((x) => x.code?.toUpperCase() === code);
    if (!p) {
      couponError = "We don't recognise that code.";
    } else if (subtotal < p.minSubtotal) {
      couponError = `Spend KES ${p.minSubtotal.toLocaleString("en-KE")} or more to use this code.`;
    } else {
      const amount = promoAmount(p, opts.lines);
      if (amount <= 0) couponError = "This code doesn't apply to the items in your bag.";
      else discounts.push({ promotionId: p.id, name: p.name, amount, code: p.code });
    }
  }

  let discountTotal = discounts.reduce((s, d) => s + d.amount, 0);
  if (discountTotal > subtotal) {
    const excess = discountTotal - subtotal;
    discounts[discounts.length - 1]!.amount -= excess;
    discountTotal = subtotal;
  }
  return { subtotal, discounts, discountTotal, couponError, couponNote: null };
}

export async function sbCurrentCartId(): Promise<string | null> {
  if (!supabase) return null;
  const user = await getCurrentUser();
  if (user) {
    const { data } = await supabase
      .from("carts")
      .select("id")
      .eq("user_id", user.id)
      .eq("status", "active")
      .order("updated_at", { ascending: false })
      .limit(1);
    if (data && data[0]) return data[0].id as string;
  }
  const id = await cookieCartId();
  if (!id) return null;
  const { data } = await supabase
    .from("carts")
    .select("id,status,user_id")
    .eq("id", id)
    .limit(1)
    .maybeSingle();
  const c = data as RawCart | null;
  if (!c || c.status !== "active") return null;
  if (c.user_id && c.user_id !== user?.id) return null;
  return c.id;
}

export async function sbGetOrCreateCartId(): Promise<string> {
  if (!supabase) throw new HttpError(503, "Database is not available.");
  const existing = await sbCurrentCartId();
  if (existing) return existing;
  const user = await getCurrentUser();
  const { data, error } = await supabase
    .from("carts")
    .insert({
      user_id: user?.id ?? null,
      email: user?.email ?? null,
      name: user?.name ?? null,
      status: "active",
    })
    .select("id")
    .single();
  if (error || !data) throw new HttpError(500, "Could not create cart.");
  const cartId = data.id as string;
  (await cookies()).set(CART_COOKIE, cartId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 60,
  });
  return cartId;
}

export async function sbGetCart(): Promise<CartView> {
  if (!supabase) return EMPTY;
  const id = await sbCurrentCartId();
  if (!id) return EMPTY;
  const { data: cartRow } = await supabase
    .from("carts")
    .select("*")
    .eq("id", id)
    .limit(1)
    .maybeSingle();
  const cart = cartRow as RawCart | null;
  if (!cart || cart.status !== "active") return EMPTY;

  const { data: itemsData } = await supabase
    .from("cart_items")
    .select("*")
    .eq("cart_id", id)
    .order("created_at", { ascending: true });
  const items = (itemsData as RawCartItem[] | null) ?? [];

  const catalog = await sbLoadCatalog();
  const byVariant = new Map(catalog.flatMap((p) => p.variants.map((v) => [v.id, { p, v }] as const)));

  const lines: CartLine[] = [];
  for (const it of items) {
    const hit = byVariant.get(it.variant_id);
    if (!hit) {
      await supabase.from("cart_items").delete().eq("id", it.id);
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

  const priced = await sbComputeCartDiscounts({
    lines: lines.map((l) => ({
      productId: l.productId,
      categoryIds: byVariant.get(l.variantId)!.p.categoryIds,
      unitPrice: l.unitPrice,
      quantity: l.quantity,
    })),
    couponCode: cart.coupon_code,
  });

  return {
    id,
    lines,
    count: lines.reduce((s, l) => s + l.quantity, 0),
    subtotal: priced.subtotal,
    discounts: priced.discounts,
    discountTotal: priced.discountTotal,
    total: priced.subtotal - priced.discountTotal,
    couponCode: cart.coupon_code,
    couponError: priced.couponError,
    couponNote: priced.couponNote,
    hasIssues: lines.some((l) => l.issue),
  };
}

export async function sbAddToCart(variantId: string, quantity: number): Promise<void> {
  if (!supabase) throw new HttpError(503, "Database is not available.");
  const qty = Math.max(1, Math.min(MAX_QTY, Math.floor(quantity)));
  const cartId = await sbGetOrCreateCartId();
  const { data: existing } = await supabase
    .from("cart_items")
    .select("quantity")
    .eq("cart_id", cartId)
    .eq("variant_id", variantId)
    .limit(1)
    .maybeSingle();
  const newQty = Math.min(MAX_QTY, ((existing as { quantity: number } | null)?.quantity ?? 0) + qty);

  const catalog = await sbLoadCatalog();
  const v = catalog.flatMap((p) => p.variants).find((x) => x.id === variantId);
  if (!v) throw new HttpError(404, "This fragrance is no longer available.");
  if (v.stock <= 0) throw new HttpError(409, "Sorry, this size is sold out.");
  if (newQty > v.stock) throw new HttpError(409, `Only ${v.stock} available in this size.`);

  const { error } = await supabase
    .from("cart_items")
    .upsert(
      { cart_id: cartId, variant_id: variantId, quantity: newQty },
      { onConflict: "cart_id,variant_id" },
    );
  if (error) {
    const { error: insErr } = await supabase
      .from("cart_items")
      .insert({ cart_id: cartId, variant_id: variantId, quantity: newQty });
    if (insErr) throw new HttpError(500, "Could not add item to cart.");
  }
  await supabase.from("carts").update({ updated_at: new Date().toISOString() }).eq("id", cartId);
}

export async function sbSetLineQuantity(lineId: string, quantity: number): Promise<void> {
  if (!supabase) throw new HttpError(503, "Database is not available.");
  const cartId = await sbCurrentCartId();
  if (!cartId) throw new HttpError(404, "Your bag is empty.");
  const { data: line } = await supabase
    .from("cart_items")
    .select("id,variant_id,quantity")
    .eq("id", lineId)
    .eq("cart_id", cartId)
    .limit(1)
    .maybeSingle();
  const l = line as { id: string; variant_id: string; quantity: number } | null;
  if (!l) throw new HttpError(404, "Item not found in your bag.");
  if (quantity <= 0) {
    await supabase.from("cart_items").delete().eq("id", lineId);
  } else {
    const q = Math.min(MAX_QTY, Math.floor(quantity));
    if (q > l.quantity) {
      const catalog = await sbLoadCatalog();
      const v = catalog.flatMap((p) => p.variants).find((x) => x.id === l.variant_id);
      if (!v || v.stock < q) throw new HttpError(409, `Only ${v?.stock ?? 0} available.`);
    }
    await supabase.from("cart_items").update({ quantity: q }).eq("id", lineId);
  }
  await supabase.from("carts").update({ updated_at: new Date().toISOString() }).eq("id", cartId);
}

export async function sbSetCoupon(code: string | null): Promise<void> {
  if (!supabase) return;
  if (code) {
    const cartId = await sbGetOrCreateCartId();
    await supabase
      .from("carts")
      .update({ coupon_code: code.trim().toUpperCase().slice(0, 40), updated_at: new Date().toISOString() })
      .eq("id", cartId);
  } else {
    const cartId = await sbCurrentCartId();
    if (!cartId) return;
    await supabase
      .from("carts")
      .update({ coupon_code: null, updated_at: new Date().toISOString() })
      .eq("id", cartId);
  }
}

export async function sbMergeGuestCartIntoUser(userId: string): Promise<void> {
  if (!supabase) return;
  const guestId = await cookieCartId();
  if (!guestId) return;
  const { data: userCart } = await supabase
    .from("carts")
    .select("id")
    .eq("user_id", userId)
    .eq("status", "active")
    .order("updated_at", { ascending: false })
    .limit(1);
  const { data: guest } = await supabase
    .from("carts")
    .select("*")
    .eq("id", guestId)
    .limit(1)
    .maybeSingle();
  const g = guest as RawCart | null;
  if (!g || g.status !== "active" || (g.user_id && g.user_id !== userId)) return;

  const userCartId = (userCart as { id: string }[] | null)?.[0]?.id;
  if (!userCartId) {
    await supabase.from("carts").update({ user_id: userId, updated_at: new Date().toISOString() }).eq("id", guestId);
    return;
  }
  if (userCartId === guestId) return;

  const { data: items } = await supabase.from("cart_items").select("*").eq("cart_id", guestId);
  for (const it of (items as RawCartItem[] | null) ?? []) {
    const { data: existing } = await supabase
      .from("cart_items")
      .select("quantity")
      .eq("cart_id", userCartId)
      .eq("variant_id", it.variant_id)
      .limit(1)
      .maybeSingle();
    const curQty = (existing as { quantity: number } | null)?.quantity ?? 0;
    const newQty = Math.min(MAX_QTY, curQty + it.quantity);
    await supabase
      .from("cart_items")
      .upsert({ cart_id: userCartId, variant_id: it.variant_id, quantity: newQty }, { onConflict: "cart_id,variant_id" });
  }
  await supabase.from("carts").delete().eq("id", guestId);
  (await cookies()).set(CART_COOKIE, userCartId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 60,
  });
}

export type RateOption = {
  id: string;
  name: string;
  description: string | null;
  baseFee: number;
  fee: number;
  freeOver: number | null;
  etaLabel: string;
  zone: string;
};

export async function sbGetRatesForCounty(county: string, orderValue: number): Promise<RateOption[]> {
  if (!supabase) return [];
  const [{ data: zonesData }, { data: ratesData }] = await Promise.all([
    supabase.from("delivery_zones").select("*").eq("is_active", true).order("sort_order"),
    supabase.from("delivery_rates").select("*").eq("is_active", true).order("sort_order"),
  ]);
  const zones = (zonesData as RawDeliveryZone[] | null) ?? [];
  const rates = (ratesData as RawDeliveryRate[] | null) ?? [];
  const c = county.trim().toLowerCase();
  const zone =
    zones.find((z) => z.counties.some((x) => x.toLowerCase() === c)) ?? zones.find((z) => z.counties.length === 0);
  if (!zone) return [];
  const zoneRates = rates.filter((r) => r.zone_id === zone.id);
  return zoneRates.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    baseFee: r.fee,
    fee: r.free_over != null && orderValue >= r.free_over ? 0 : r.fee,
    freeOver: r.free_over,
    etaLabel: r.eta_label,
    zone: zone.name,
  }));
}

export async function sbGetRate(rateId: string, county: string, orderValue: number): Promise<RateOption | null> {
  const rates = await sbGetRatesForCounty(county, orderValue);
  return rates.find((r) => r.id === rateId) ?? null;
}

export async function sbFreeDeliveryThreshold(): Promise<number | null> {
  if (!supabase) return null;
  const [{ data: ratesData }, { data: zonesData }] = await Promise.all([
    supabase.from("delivery_rates").select("free_over,zone_id").eq("is_active", true),
    supabase.from("delivery_zones").select("id").eq("is_active", true),
  ]);
  const zoneIds = new Set(((zonesData as { id: string }[] | null) ?? []).map((z) => z.id));
  const vals = ((ratesData as { free_over: number | null; zone_id: string }[] | null) ?? [])
    .filter((r) => zoneIds.has(r.zone_id))
    .map((r) => r.free_over)
    .filter((x): x is number => x != null && x > 0);
  return vals.length ? Math.min(...vals) : null;
}

export async function sbCreateOrder(
  input: {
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
  },
  user: { id: string } | null,
): Promise<{ id: string; orderNumber: string; accessToken: string; total: number; phone: string }> {
  if (!supabase) throw new HttpError(503, "Database is not available.");
  const phone = normalizeKenyanPhone(input.phone);
  if (!phone) throw new HttpError(400, "Please enter a valid Kenyan mobile number, e.g. 0712 345 678.");
  const email = input.email.trim().toLowerCase();

  const cart = await sbGetCart();
  if (!cart.id || !cart.lines.length) throw new HttpError(400, "Your bag is empty.");
  if (cart.hasIssues) throw new HttpError(409, "Some items in your bag are no longer available in the requested quantity. Please review your bag.");
  if (cart.couponCode && cart.couponError) throw new HttpError(400, `Coupon ${cart.couponCode}: ${cart.couponError}`);

  const rate = await sbGetRate(input.deliveryRateId, input.county, cart.total);
  if (!rate) throw new HttpError(400, "Please choose a delivery option for your county.");
  const giftWrapFee = input.isGift && input.giftWrap ? 0 : 0;
  const total = cart.total + rate.fee + giftWrapFee;
  if (total < 1) throw new HttpError(400, "Order total must be at least KES 1.");

  const recipientPhone = input.isGift && input.recipientPhone ? normalizeKenyanPhone(input.recipientPhone) ?? input.recipientPhone : null;
  const orderNumber = `AM${Date.now().toString().slice(-8)}${Math.floor(Math.random() * 100).toString().padStart(2, "0")}`;
  const accessToken = randomToken(18);

  const { data: orderData, error: orderErr } = await supabase
    .from("orders")
    .insert({
      order_number: orderNumber,
      access_token: accessToken,
      user_id: user?.id ?? null,
      cart_id: cart.id,
      status: "pending_payment",
      payment_status: "unpaid",
      email,
      phone,
      full_name: input.fullName.trim(),
      county: input.county,
      town: input.town.trim(),
      area: input.area.trim(),
      address_line: input.addressLine.trim(),
      instructions: input.instructions?.trim() || null,
      delivery_rate_id: rate.id,
      delivery_method: rate.name,
      delivery_eta: rate.etaLabel,
      delivery_fee: rate.fee,
      is_gift: !!input.isGift,
      gift_wrap: !!(input.isGift && input.giftWrap),
      gift_wrap_fee: giftWrapFee,
      gift_message: input.isGift ? input.giftMessage?.trim().slice(0, 400) || null : null,
      recipient_name: input.isGift ? input.recipientName?.trim() || null : null,
      recipient_phone: recipientPhone,
      subtotal: cart.subtotal,
      discount_total: cart.discountTotal,
      total,
      coupon_code: cart.discounts.find((d) => d.code)?.code ?? null,
      discounts: cart.discounts,
      marketing_consent: !!input.marketingConsent,
      stock_committed: false,
      stock_issue: false,
    })
    .select("id")
    .single();

  if (orderErr || !orderData) throw new HttpError(500, "Could not create order.");
  const orderId = orderData.id as string;

  const orderItemsRows = cart.lines.map((l) => ({
    order_id: orderId,
    product_id: l.productId,
    variant_id: l.variantId,
    product_name: l.name,
    variant_label: `${l.concentration}, ${l.label}`,
    sku: l.sku,
    image: l.image,
    unit_price: l.unitPrice,
    quantity: l.quantity,
    line_total: l.lineTotal,
  }));
  await supabase.from("order_items").insert(orderItemsRows);

  await supabase.from("order_events").insert({
    order_id: orderId,
    status: "pending_payment",
    note: "Order placed, awaiting M-Pesa payment.",
  });

  await supabase
    .from("carts")
    .update({
      email,
      phone,
      name: input.fullName.trim(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", cart.id);

  return { id: orderId, orderNumber, accessToken, total, phone };
}
