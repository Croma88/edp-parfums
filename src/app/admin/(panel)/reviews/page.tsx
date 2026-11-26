import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { products, reviews } from "@/db/schema";
import { ActionForm, Submit, type ActionResult } from "@/components/admin/ui";
import { Card, Empty, PageHeader } from "@/components/admin/server-ui";
import { cn, formatDate } from "@/lib/utils";
import { requireStaff } from "@/server/auth";
import { audit } from "@/server/security";

export const metadata = { title: "Reviews" };

async function refreshRating(productId: string | null) {
  if (!productId) return;
  await db.execute(sql`
    update products set
      rating_avg = coalesce((select round(avg(rating)::numeric, 2) from reviews where product_id = ${productId} and status = 'approved'), 0),
      rating_count = (select count(*) from reviews where product_id = ${productId} and status = 'approved')
    where id = ${productId}`);
}

async function moderate(fd: FormData) {
  "use server";
  const u = await requireStaff();
  const id = String(fd.get("id"));
  const op = String(fd.get("op"));
  const [r] = await db.select().from(reviews).where(eq(reviews.id, id));
  if (!r) return;
  if (op === "delete") await db.delete(reviews).where(eq(reviews.id, id));
  else if (op === "feature") await db.update(reviews).set({ isFeatured: !r.isFeatured, status: "approved" }).where(eq(reviews.id, id));
  else if (op === "approve" || op === "reject") await db.update(reviews).set({ status: op === "approve" ? "approved" : "rejected", isFeatured: op === "reject" ? false : r.isFeatured }).where(eq(reviews.id, id));
  await refreshRating(r.productId);
  await audit(u, `review.${op}`, "review", id);
  revalidatePath("/", "layout");
}

async function createTestimonial(_: ActionResult, fd: FormData): Promise<ActionResult> {
  "use server";
  const u = await requireStaff("admin");
  const parsed = z
    .object({ authorName: z.string().trim().min(2, "Name required"), authorLocation: z.string().trim().optional(), rating: z.coerce.number().int().min(1).max(5), body: z.string().trim().min(10, "Write the testimonial."), productId: z.string().optional() })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const d = parsed.data;
  await db.insert(reviews).values({ ...d, authorLocation: d.authorLocation || null, productId: d.productId || null, status: "approved", isFeatured: true, isVerified: false });
  await refreshRating(d.productId || null);
  await audit(u, "review.create_testimonial", "review", null, { author: d.authorName });
  revalidatePath("/", "layout");
  return { ok: "Testimonial added and featured on the home page." };
}

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const status = (["pending", "approved", "rejected"].includes(sp.status ?? "") ? sp.status : "pending") as "pending" | "approved" | "rejected";
  const [rows, prods, counts] = await Promise.all([
    db.select({ r: reviews, product: products.name }).from(reviews).leftJoin(products, eq(products.id, reviews.productId)).where(eq(reviews.status, status)).orderBy(desc(reviews.createdAt)).limit(100),
    db.select({ id: products.id, name: products.name }).from(products).orderBy(products.name),
    db.select({ s: reviews.status, n: sql<number>`count(*)::int` }).from(reviews).groupBy(reviews.status),
  ]);
  const count = (s: string) => counts.find((c) => c.s === s)?.n ?? 0;
  return (
    <>
      <PageHeader title="Reviews" subtitle="Verified-purchase reviews wait here for approval. Featured reviews appear in the home page testimonials." />
      <div className="mb-5 flex gap-1 text-[13px]">
        {(["pending", "approved", "rejected"] as const).map((s) => (
          <Link key={s} href={`/admin/reviews?status=${s}`} className={cn("px-3 py-1.5 capitalize", s === status ? "bg-white/10 text-ivory" : "text-stone-400 hover:text-ivory")}>
            {s} ({count(s)})
          </Link>
        ))}
      </div>
      <div className="grid gap-3 xl:grid-cols-[2fr_1fr]">
        <div className="space-y-3">
          {rows.map(({ r, product }) => (
            <div key={r.id} className="a-card p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-[12.5px] text-stone-400">
                <span>
                  <span className="text-gold-light">{r.rating} of 5</span>
                  <span className="ml-3 text-ivory">{r.authorName}</span>
                  {r.isVerified ? <span className="ml-2">Verified purchase</span> : <span className="ml-2">Added by staff</span>}
                  {r.isFeatured ? <span className="ml-2 text-gold-light">Featured</span> : null}
                </span>
                <span>{product ?? "General testimonial"}, {formatDate(r.createdAt)}</span>
              </div>
              {r.title ? <p className="mt-3 font-serif text-[19px] text-ivory">{r.title}</p> : null}
              <p className="mt-2 text-[14px] leading-relaxed text-stone-300">{r.body}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {(status !== "approved" ? ["approve"] : []).concat(status !== "rejected" ? ["reject"] : [], status === "approved" ? ["feature"] : [], ["delete"]).map((op) => (
                  <form key={op} action={moderate}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="op" value={op} />
                    <Submit variant={op === "delete" || op === "reject" ? "danger" : op === "approve" ? "primary" : "ghost"} pendingText="..." confirm={op === "delete" ? "Delete this review?" : undefined}>
                      {op === "feature" ? (r.isFeatured ? "Remove from home page" : "Feature on home page") : op.charAt(0).toUpperCase() + op.slice(1)}
                    </Submit>
                  </form>
                ))}
              </div>
            </div>
          ))}
          {!rows.length ? <div className="a-card"><Empty>No {status} reviews.</Empty></div> : null}
        </div>
        <Card title="Add a testimonial">
          <ActionForm action={createTestimonial} className="space-y-3" resetOnSuccess>
            <input name="authorName" className="a-input" placeholder="Client name" />
            <input name="authorLocation" className="a-input" placeholder="Location (optional), e.g. Karen" />
            <select name="rating" className="a-input" defaultValue="5">
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>{n} stars</option>
              ))}
            </select>
            <select name="productId" className="a-input" defaultValue="">
              <option value="">Not about a specific product</option>
              {prods.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <textarea name="body" className="a-input min-h-[110px]" placeholder="What they said" />
            <Submit className="w-full">Add testimonial</Submit>
          </ActionForm>
          <p className="mt-3 text-[11.5px] text-stone-500">Only publish words a real client said, with their permission.</p>
        </Card>
      </div>
    </>
  );
}
