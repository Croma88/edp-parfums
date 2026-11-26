import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, products, promotions } from "@/db/schema";
import { Submit } from "@/components/admin/ui";
import { PageHeader } from "@/components/admin/server-ui";
import { toEatInput } from "@/lib/utils";
import { requireStaffPage } from "@/server/auth";
import { deletePromotionAction } from "../actions";
import { PromotionForm } from "./PromotionForm";

export const metadata = { title: "Promotion" };

export default async function PromotionEdit({ params }: { params: Promise<{ id: string }> }) {
  await requireStaffPage("admin");
  const { id } = await params;
  const isNew = id === "new";
  const p = isNew ? null : (await db.select().from(promotions).where(eq(promotions.id, id)).limit(1))[0];
  if (!isNew && !p) notFound();
  const [prods, cats] = await Promise.all([
    db.select({ id: products.id, name: products.name }).from(products).orderBy(asc(products.name)),
    db.select({ id: categories.id, name: categories.name }).from(categories).orderBy(asc(categories.sortOrder)),
  ]);
  return (
    <>
      <Link href="/admin/promotions" className="text-[12.5px] text-stone-400 hover:text-ivory">All promotions</Link>
      <PageHeader title={p ? p.name : "New promotion"} />
      <PromotionForm
        products={prods}
        categories={cats}
        data={
          p
            ? { ...p, startsAt: toEatInput(p.startsAt), endsAt: toEatInput(p.endsAt) }
            : { name: "", description: "", code: "", type: "percentage", value: 10, scope: "store", productIds: [], categoryIds: [], minSubtotal: 0, maxDiscount: null, usageLimit: null, perCustomerLimit: null, firstOrderOnly: false, startsAt: "", endsAt: "", isActive: true, showBadge: true, badgeLabel: "" }
        }
      />
      {p ? (
        <form action={deletePromotionAction} className="mt-8">
          <input type="hidden" name="id" value={p.id} />
          <Submit variant="danger" confirm="Delete this promotion? Redemption history will also be removed.">Delete promotion</Submit>
        </form>
      ) : null}
    </>
  );
}
