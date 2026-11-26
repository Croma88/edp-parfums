import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { wishlistItems } from "@/db/schema";
import { getCurrentUser } from "@/server/auth";
import { assertSameOrigin, jsonError } from "@/server/security";
import { getVisitorId } from "@/server/visitor";

export const dynamic = "force-dynamic";

async function owner(create: boolean) {
  const user = await getCurrentUser();
  if (user) return { col: wishlistItems.userId, val: user.id, userId: user.id, visitorId: null };
  const vid = await getVisitorId(create);
  return vid ? { col: wishlistItems.visitorId, val: vid, userId: null, visitorId: vid } : null;
}

export async function GET() {
  const o = await owner(false);
  if (!o) return Response.json({ ids: [] });
  const rows = await db.select({ productId: wishlistItems.productId }).from(wishlistItems).where(eq(o.col, o.val));
  return Response.json({ ids: rows.map((r) => r.productId) });
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const { productId } = z.object({ productId: z.string().uuid() }).parse(await req.json());
    const o = (await owner(true))!;
    const existing = await db.select({ id: wishlistItems.id }).from(wishlistItems).where(and(eq(o.col, o.val), eq(wishlistItems.productId, productId))).limit(1);
    if (existing[0]) await db.delete(wishlistItems).where(eq(wishlistItems.id, existing[0].id));
    else await db.insert(wishlistItems).values({ productId, userId: o.userId, visitorId: o.visitorId });
    const rows = await db.select({ productId: wishlistItems.productId }).from(wishlistItems).where(eq(o.col, o.val));
    return Response.json({ ids: rows.map((r) => r.productId), added: !existing[0] });
  } catch (e) {
    return jsonError(e);
  }
}

