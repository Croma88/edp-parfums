import Link from "next/link";
import { and, asc, desc, eq, ilike, lte, or, sql, type SQL } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { products, productVariants, stockMovements, users } from "@/db/schema";
import { ActionForm, SearchBox, Submit, type ActionResult } from "@/components/admin/ui";
import { Card, Empty, PageHeader } from "@/components/admin/server-ui";
import { cn, formatDateTime } from "@/lib/utils";
import { requireStaff } from "@/server/auth";
import { audit, HttpError } from "@/server/security";

export const metadata = { title: "Inventory" };

async function adjustStockAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  "use server";
  try {
    const u = await requireStaff();
    const d = z
      .object({ variantId: z.string().uuid(), change: z.coerce.number().int().refine((n) => n !== 0, "Enter a quantity other than zero."), reason: z.enum(["restock", "adjustment", "return"]), note: z.string().trim().max(300).optional(), reference: z.string().trim().max(80).optional() })
      .parse(Object.fromEntries(fd));
    await db.transaction(async (tx) => {
      const [v] = await tx.select().from(productVariants).where(eq(productVariants.id, d.variantId)).for("update");
      if (!v) throw new HttpError(404, "Size not found.");
      const next = v.stock + d.change;
      if (next < 0) throw new HttpError(400, `That would leave ${next} in stock.`);
      await tx.update(productVariants).set({ stock: next, updatedAt: new Date() }).where(eq(productVariants.id, v.id));
      await tx.insert(stockMovements).values({ variantId: v.id, change: d.change, balanceAfter: next, reason: d.reason, note: d.note || null, reference: d.reference || null, userId: u.id });
    });
    await audit(u, "stock.adjust", "variant", d.variantId, d);
    revalidatePath("/", "layout");
    return { ok: "Stock updated." };
  } catch (e) {
    if (e instanceof HttpError) return { error: e.message };
    if (e instanceof z.ZodError) return { error: e.issues[0]?.message };
    throw e;
  }
}

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string; variant?: string }> }) {
  const sp = await searchParams;
  const conds: SQL[] = [];
  if (sp.q) conds.push(or(ilike(products.name, `%${sp.q}%`), ilike(productVariants.sku, `%${sp.q}%`))!);
  if (sp.filter === "low") conds.push(and(lte(productVariants.stock, productVariants.lowStockThreshold), sql`${productVariants.stock} > 0`)!);
  if (sp.filter === "out") conds.push(lte(productVariants.stock, 0));
  const rows = await db
    .select({ v: productVariants, name: products.name, productId: products.id })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(asc(products.name), asc(productVariants.sortOrder));
  const history = await db
    .select({ m: stockMovements, sku: productVariants.sku, name: products.name, label: productVariants.label, by: users.name })
    .from(stockMovements)
    .innerJoin(productVariants, eq(productVariants.id, stockMovements.variantId))
    .innerJoin(products, eq(products.id, productVariants.productId))
    .leftJoin(users, eq(users.id, stockMovements.userId))
    .where(sp.variant ? eq(stockMovements.variantId, sp.variant) : undefined)
    .orderBy(desc(stockMovements.createdAt))
    .limit(40);
  const units = rows.reduce((s, r) => s + r.v.stock, 0);

  return (
    <>
      <PageHeader title="Inventory" subtitle={`${rows.length} sizes, ${units} units in stock`} />
      <form className="mb-5 flex flex-wrap gap-2">
        <SearchBox placeholder="Product name or SKU" defaultValue={sp.q} />
        <select name="filter" defaultValue={sp.filter ?? ""} className="a-input w-auto">
          <option value="">All sizes</option>
          <option value="low">Low stock</option>
          <option value="out">Out of stock</option>
        </select>
        <button className="a-btn-ghost">Filter</button>
      </form>
      <div className="a-card overflow-x-auto">
        <table className="w-full min-w-[900px]">
          <thead>
            <tr>
              <th className="a-th">Product</th>
              <th className="a-th">SKU</th>
              <th className="a-th">In stock</th>
              <th className="a-th">Receive or adjust</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ v, name, productId }) => (
              <tr key={v.id} className="align-top">
                <td className="a-td">
                  <Link href={`/admin/products/${productId}`} className="text-ivory hover:underline">{name}</Link>
                  <span className="block text-[12px] text-stone-500">{v.label}</span>
                </td>
                <td className="a-td text-[12.5px] text-stone-400">{v.sku}</td>
                <td className="a-td">
                  <span className={cn("font-serif text-[22px]", v.stock <= 0 ? "text-red-300" : v.stock <= v.lowStockThreshold ? "text-amber-200" : "text-ivory")}>{v.stock}</span>
                  <span className="block text-[11.5px] text-stone-500">{v.stock <= 0 ? "Out of stock" : v.stock <= v.lowStockThreshold ? `Low, alert at ${v.lowStockThreshold}` : `Alert at ${v.lowStockThreshold}`}</span>
                  <Link href={`/admin/inventory?variant=${v.id}#history`} className="text-[11.5px] text-gold-light">History</Link>
                </td>
                <td className="a-td">
                  <ActionForm action={adjustStockAction} className="flex flex-wrap items-center gap-2" resetOnSuccess>
                    <input type="hidden" name="variantId" value={v.id} />
                    <input name="change" type="number" className="a-input w-24 py-2" placeholder="+12 or -1" required />
                    <select name="reason" className="a-input w-auto py-2">
                      <option value="restock">Incoming stock</option>
                      <option value="adjustment">Correction</option>
                      <option value="return">Customer return</option>
                    </select>
                    <input name="reference" className="a-input w-32 py-2" placeholder="Invoice or ref" />
                    <input name="note" className="a-input w-40 py-2" placeholder="Note" />
                    <Submit variant="ghost">Save</Submit>
                  </ActionForm>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length ? <Empty>Nothing here.</Empty> : null}
      </div>

      <Card title={sp.variant ? "Stock history for this size" : "Recent stock movements"} className="mt-3" action={sp.variant ? <Link href="/admin/inventory#history" className="text-[12px] text-gold-light">Show all</Link> : undefined}>
        <div id="history" className="-mx-5 overflow-x-auto sm:-mx-6">
          <table className="w-full min-w-[700px]">
            <thead>
              <tr><th className="a-th">When</th><th className="a-th">Item</th><th className="a-th">Change</th><th className="a-th">Balance</th><th className="a-th">Reason</th><th className="a-th">By</th></tr>
            </thead>
            <tbody>
              {history.map(({ m, name, label, by }) => (
                <tr key={m.id}>
                  <td className="a-td text-stone-400">{formatDateTime(m.createdAt)}</td>
                  <td className="a-td">{name} <span className="text-stone-500">{label}</span></td>
                  <td className={cn("a-td tabular-nums", m.change > 0 ? "text-emerald-200" : "text-red-200")}>{m.change > 0 ? `+${m.change}` : m.change}</td>
                  <td className="a-td tabular-nums">{m.balanceAfter}</td>
                  <td className="a-td text-[12.5px] capitalize text-stone-300">
                    {m.reason}
                    {m.reference ? <span className="text-stone-500">, {m.reference}</span> : null}
                    {m.note ? <span className="block normal-case text-stone-500">{m.note}</span> : null}
                  </td>
                  <td className="a-td text-[12.5px] text-stone-400">{by ?? "System"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
