import { and, eq, inArray, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { orders, payments, promotions, rateLimits, sessions } from "@/db/schema";
import { failPayment } from "@/server/orders";
import { cronAuthorized } from "../auth";

export const dynamic = "force-dynamic";

/** Housekeeping: retire expired promotions, time out stale M-Pesa requests, purge old sessions. */
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return new Response("Unauthorized", { status: 401 });
  const expired = await db
    .update(promotions)
    .set({ isActive: false, updatedAt: new Date() })
    .where(and(eq(promotions.isActive, true), lt(promotions.endsAt, new Date())))
    .returning({ id: promotions.id });

  const stale = await db
    .select({ id: payments.id })
    .from(payments)
    .where(and(eq(payments.status, "pending"), lt(payments.createdAt, new Date(Date.now() - 10 * 60_000))));
  for (const p of stale) await failPayment(p.id, 1037, "No confirmation received from M-Pesa (timed out).");

  // unpaid orders older than 3 days are cancelled so they don't clutter the queue
  const old = await db
    .update(orders)
    .set({ status: "cancelled", cancelledAt: new Date(), updatedAt: new Date() })
    .where(and(inArray(orders.status, ["pending_payment", "payment_failed"]), sql`${orders.paymentStatus} <> 'pending'`, lt(orders.createdAt, new Date(Date.now() - 3 * 86400_000))))
    .returning({ id: orders.id });

  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  await db.delete(rateLimits).where(lt(rateLimits.resetAt, new Date()));
  return Response.json({ promotionsExpired: expired.length, paymentsTimedOut: stale.length, ordersCancelled: old.length });
}
