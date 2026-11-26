import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { wishlistItems } from "@/db/schema";
import { getVisitorId } from "./visitor";

/** Move a guest wishlist onto the user's account after login. */
export async function mergeVisitorWishlist(userId: string) {
  const vid = await getVisitorId(false);
  if (!vid) return;
  const guest = await db.select().from(wishlistItems).where(eq(wishlistItems.visitorId, vid));
  const mine = await db.select({ productId: wishlistItems.productId }).from(wishlistItems).where(eq(wishlistItems.userId, userId));
  const have = new Set(mine.map((m) => m.productId));
  for (const g of guest) {
    if (have.has(g.productId)) await db.delete(wishlistItems).where(eq(wishlistItems.id, g.id));
    else await db.update(wishlistItems).set({ userId, visitorId: null }).where(eq(wishlistItems.id, g.id));
  }
}
