import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { orders, payments } from "@/db/schema";
import { getCurrentUser } from "@/server/auth";
import { describeResult } from "@/server/mpesa";
import { reconcilePayment } from "@/server/orders";
import { safeEqual } from "@/server/security";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const orderId = url.searchParams.get("orderId") ?? "";
  const token = url.searchParams.get("token") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return Response.json({ error: "Not found" }, { status: 404 });
  const [o] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  const user = await getCurrentUser();
  if (!o || !((token && safeEqual(token, o.accessToken)) || (user && user.id === o.userId))) return Response.json({ error: "Not found" }, { status: 404 });

  if (o.paymentStatus === "pending") await reconcilePayment(o.id);

  const [fresh] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  const [last] = await db.select().from(payments).where(eq(payments.orderId, orderId)).orderBy(desc(payments.createdAt)).limit(1);
  const failure = last && ["failed", "cancelled", "timeout"].includes(last.status) ? describeResult(last.resultCode).message : null;
  return Response.json({
    orderStatus: fresh!.status,
    paymentStatus: fresh!.paymentStatus,
    paid: fresh!.paymentStatus === "paid",
    lastPayment: last ? { status: last.status, receipt: last.mpesaReceipt, message: failure } : null,
  });
}
