import type { Metadata } from "next";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { wishlistItems } from "@/db/schema";
import { ProductCard } from "@/components/shop/ProductCard";
import { getCurrentUser } from "@/server/auth";
import { loadCatalog } from "@/server/catalog";
import { getVisitorId } from "@/server/visitor";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function WishlistPage() {
  const user = await getCurrentUser();
  const vid = user ? null : await getVisitorId(false);
  let rows: typeof wishlistItems.$inferSelect[] = [];
  try {
    rows = user
      ? await db.select().from(wishlistItems).where(eq(wishlistItems.userId, user.id))
      : vid
        ? await db.select().from(wishlistItems).where(eq(wishlistItems.visitorId, vid))
        : [];
  } catch {
    rows = [];
  }
  const ids = new Set(rows.map((r) => r.productId));
  const items = (await loadCatalog()).filter((p) => ids.has(p.id));
  return (
    <div className="container-site pb-24 pt-12 sm:pt-16">
      <h1 className="text-[48px] sm:text-[64px]">Wishlist</h1>
      {!user ? (
        <p className="mt-3 max-w-xl text-[14.5px] text-stone-600">
          Saved on this device. <Link href="/account/login?next=/wishlist" className="underline underline-offset-4">Sign in</Link> to keep your wishlist on every device.
        </p>
      ) : null}
      {items.length ? (
        <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-6 md:grid-cols-3 xl:grid-cols-4">
          {items.map((p) => (
            <ProductCard key={p.id} p={p} />
          ))}
        </div>
      ) : (
        <div className="mt-10">
          <p className="text-[15px] text-stone-600">Tap the heart on any fragrance to save it here.</p>
          <Link href="/shop" className="btn-dark mt-8">Explore the collection</Link>
        </div>
      )}
    </div>
  );
}
