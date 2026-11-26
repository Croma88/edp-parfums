import Link from "next/link";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { promotions } from "@/db/schema";
import { Submit } from "@/components/admin/ui";
import { Empty, PageHeader } from "@/components/admin/server-ui";
import { formatDate, formatKES } from "@/lib/utils";
import { requireStaffPage } from "@/server/auth";
import { isPromoLive } from "@/server/pricing";
import { togglePromotionAction } from "./actions";

export const metadata = { title: "Promotions" };

function describe(p: typeof promotions.$inferSelect) {
  const what = p.type === "percentage" ? `${p.value}% off` : p.type === "fixed" ? `${formatKES(p.value)} off` : "Buy one, get one free";
  const where = p.scope === "store" ? "everything" : p.scope === "category" ? `${p.categoryIds.length} categories` : `${p.productIds.length} products`;
  return `${what} ${where}${p.minSubtotal ? `, min spend ${formatKES(p.minSubtotal)}` : ""}${p.firstOrderOnly ? ", first order only" : ""}`;
}

export default async function PromotionsPage() {
  await requireStaffPage("admin");
  const rows = await db.select().from(promotions).orderBy(desc(promotions.createdAt));
  const now = new Date();
  return (
    <>
      <PageHeader title="Promotions" subtitle="Automatic offers apply without a code. Coupon offers apply when the customer enters the code." actions={<Link href="/admin/promotions/new" className="a-btn-primary">New promotion</Link>} />
      <div className="a-card overflow-x-auto">
        <table className="w-full min-w-[880px]">
          <thead>
            <tr>
              <th className="a-th">Promotion</th>
              <th className="a-th">Code</th>
              <th className="a-th">Runs</th>
              <th className="a-th">Used</th>
              <th className="a-th">State</th>
              <th className="a-th"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const live = isPromoLive(p, now);
              const state = !p.isActive ? "Paused" : p.endsAt && p.endsAt <= now ? "Expired" : p.startsAt && p.startsAt > now ? "Scheduled" : p.usageLimit != null && p.usageCount >= p.usageLimit ? "Limit reached" : "Running";
              return (
                <tr key={p.id} className="hover:bg-white/[0.02]">
                  <td className="a-td">
                    <Link href={`/admin/promotions/${p.id}`} className="text-ivory hover:underline">{p.name}</Link>
                    <span className="block text-[12px] text-stone-500">{describe(p)}</span>
                  </td>
                  <td className="a-td font-medium tracking-wide">{p.code ?? <span className="text-stone-500">Automatic</span>}</td>
                  <td className="a-td text-[12.5px] text-stone-400">
                    {p.startsAt ? formatDate(p.startsAt) : "Now"} to {p.endsAt ? formatDate(p.endsAt) : "open-ended"}
                  </td>
                  <td className="a-td text-[12.5px]">
                    {p.usageCount}
                    {p.usageLimit != null ? ` of ${p.usageLimit}` : ""}
                  </td>
                  <td className={`a-td text-[12.5px] ${live ? "text-emerald-200" : "text-stone-400"}`}>{state}</td>
                  <td className="a-td text-right">
                    <form action={togglePromotionAction}>
                      <input type="hidden" name="id" value={p.id} />
                      <Submit variant="ghost" pendingText="...">{p.isActive ? "Pause" : "Activate"}</Submit>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!rows.length ? <Empty>No promotions yet.</Empty> : null}
      </div>
      <p className="mt-4 text-[12px] text-stone-500">Expired promotions stop applying immediately and are switched off automatically by the scheduled maintenance task.</p>
    </>
  );
}
