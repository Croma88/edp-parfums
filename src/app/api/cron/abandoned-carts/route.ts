import { and, eq, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { cartItems, carts, productVariants, products } from "@/db/schema";
import { sendAbandonedCart } from "@/server/notify";
import { getSettings } from "@/server/settings";
import { cronAuthorized } from "../auth";

export const dynamic = "force-dynamic";

/** Sends one reminder per abandoned bag, only where the shopper consented at checkout. */
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return new Response("Unauthorized", { status: 401 });
  const s = await getSettings();
  const cutoff = new Date(Date.now() - s.checkout.abandonedCartHours * 3600_000);
  const oldest = new Date(Date.now() - 7 * 24 * 3600_000);
  const due = await db
    .select()
    .from(carts)
    .where(
      and(
        eq(carts.status, "active"),
        eq(carts.reminderConsent, true),
        isNull(carts.reminderSentAt),
        lt(carts.updatedAt, cutoff),
        sql`${carts.updatedAt} > ${oldest}`,
        or(isNotNull(carts.email), isNotNull(carts.phone)),
      ),
    )
    .limit(200);
  let sent = 0;
  for (const c of due) {
    const items = await db
      .select({ name: products.name, label: productVariants.label })
      .from(cartItems)
      .innerJoin(productVariants, eq(productVariants.id, cartItems.variantId))
      .innerJoin(products, eq(products.id, productVariants.productId))
      .where(eq(cartItems.cartId, c.id));
    if (!items.length) continue;
    await sendAbandonedCart({ email: c.email, phone: c.phone, name: c.name }, items);
    await db.update(carts).set({ reminderSentAt: new Date() }).where(eq(carts.id, c.id));
    sent++;
  }
  return Response.json({ checked: due.length, sent });
}
