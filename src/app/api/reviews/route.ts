import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { orderItems, orders, reviews } from "@/db/schema";
import { getCurrentUser } from "@/server/auth";
import { assertSameOrigin, HttpError, jsonError, rateLimit } from "@/server/security";

const schema = z.object({
  productId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional(),
  body: z.string().trim().min(10, "Please write at least a sentence.").max(2000),
});

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Please sign in to leave a review.");
    await rateLimit(`review:${user.id}`, 10, 3600);
    const input = schema.parse(await req.json());
    const bought = await db
      .select({ orderId: orders.id })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(eq(orders.userId, user.id), eq(orderItems.productId, input.productId), inArray(orders.paymentStatus, ["paid", "partially_refunded"])))
      .limit(1);
    if (!bought[0]) throw new HttpError(403, "Reviews are open to clients who have purchased this fragrance.");
    const dup = await db.select({ n: sql<number>`count(*)::int` }).from(reviews).where(and(eq(reviews.userId, user.id), eq(reviews.productId, input.productId)));
    if ((dup[0]?.n ?? 0) > 0) throw new HttpError(409, "You have already reviewed this fragrance.");
    await db.insert(reviews).values({
      productId: input.productId,
      userId: user.id,
      orderId: bought[0].orderId,
      authorName: user.name,
      rating: input.rating,
      title: input.title || null,
      body: input.body,
      isVerified: true,
      status: "pending",
    });
    return Response.json({ ok: true, message: "Thank you. Your review will appear once it has been approved." });
  } catch (e) {
    return jsonError(e);
  }
}
