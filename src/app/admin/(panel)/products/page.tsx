import Link from "next/link";
import { and, asc, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { brands, productImages, products, productVariants } from "@/db/schema";
import { ActionForm, SearchBox, Submit } from "@/components/admin/ui";
import { Empty, PageHeader } from "@/components/admin/server-ui";
import { formatKES } from "@/lib/utils";
import { requireStaffPage } from "@/server/auth";
import { basePrice } from "@/server/pricing";
import { bulkPriceAction } from "./actions";

export const metadata = { title: "Products" };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const sp = await searchParams;
  const me = await requireStaffPage();
  const conds: SQL[] = [];
  if (sp.q) conds.push(or(ilike(products.name, `%${sp.q}%`), ilike(brands.name, `%${sp.q}%`), ilike(products.family, `%${sp.q}%`))!);
  if (sp.status === "live") conds.push(eq(products.isActive, true));
  if (sp.status === "hidden") conds.push(eq(products.isActive, false));
  const rows = await db
    .select({ p: products, brand: brands.name })
    .from(products)
    .leftJoin(brands, eq(brands.id, products.brandId))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(products.updatedAt));
  const ids = rows.map((r) => r.p.id);
  const [vars, imgs] = ids.length
    ? await Promise.all([db.select().from(productVariants).orderBy(asc(productVariants.sortOrder)), db.select().from(productImages).orderBy(asc(productImages.sortOrder))])
    : [[], []];

  return (
    <>
      <PageHeader title="Products" subtitle={`${rows.length} products`} actions={me.role === "admin" ? <Link href="/admin/products/new" className="a-btn-primary">Add product</Link> : null} />
      <form className="mb-5 flex flex-wrap gap-2">
        <SearchBox placeholder="Name, house or family" defaultValue={sp.q} />
        <select name="status" defaultValue={sp.status ?? ""} className="a-input w-auto">
          <option value="">All</option>
          <option value="live">Live</option>
          <option value="hidden">Hidden</option>
        </select>
        <button className="a-btn-ghost">Filter</button>
      </form>

      <ActionForm action={bulkPriceAction}>
        {me.role === "admin" ? (
          <div className="a-card mb-3 flex flex-wrap items-end gap-2 p-4">
            <div>
              <label className="a-label">Pricing tool for selected products</label>
              <select name="mode" className="a-input w-auto">
                <option value="percent">Sale: percentage off</option>
                <option value="fixed">Sale: fixed KES off</option>
                <option value="clear">End sale, restore regular price</option>
                <option value="increase">Raise regular price by %</option>
              </select>
            </div>
            <div>
              <label className="a-label">Value</label>
              <input name="value" type="number" min={0} className="a-input w-28" placeholder="e.g. 15" />
            </div>
            <div>
              <label className="a-label">Sale starts (optional)</label>
              <input name="startsAt" type="datetime-local" className="a-input w-auto" />
            </div>
            <div>
              <label className="a-label">Sale ends (optional)</label>
              <input name="endsAt" type="datetime-local" className="a-input w-auto" />
            </div>
            <Submit confirm="Apply this price change to every size of the selected products?">Apply</Submit>
          </div>
        ) : null}
        <div className="a-card overflow-x-auto">
          <table className="w-full min-w-[860px]">
            <thead>
              <tr>
                <th className="a-th w-8"></th>
                <th className="a-th">Product</th>
                <th className="a-th">Sizes and prices</th>
                <th className="a-th">Stock</th>
                <th className="a-th">Flags</th>
                <th className="a-th">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ p, brand }) => {
                const vs = vars.filter((v) => v.productId === p.id);
                const img = imgs.find((i) => i.productId === p.id);
                const stock = vs.reduce((s, v) => s + v.stock, 0);
                return (
                  <tr key={p.id} className="hover:bg-white/[0.02]">
                    <td className="a-td">{me.role === "admin" ? <input type="checkbox" name="ids" value={p.id} aria-label={`Select ${p.name}`} /> : null}</td>
                    <td className="a-td">
                      <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3">
                        {img ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={img.url} alt="" className="h-12 w-10 object-cover" />
                        ) : (
                          <span className="h-12 w-10 bg-white/5" />
                        )}
                        <span>
                          <span className="block text-ivory hover:underline">{p.name}</span>
                          <span className="text-[12px] text-stone-500">
                            {brand ?? "No house"}, {p.concentration}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="a-td text-[12.5px]">
                      {vs.map((v) => {
                        const bp = basePrice(v);
                        return (
                          <span key={v.id} className="block">
                            {v.label}: <span className="text-ivory">{formatKES(bp.current)}</span>
                            {bp.original ? <span className="ml-1.5 text-stone-500 line-through">{formatKES(bp.original)}</span> : null}
                            {v.salePrice && bp.current !== v.salePrice ? <span className="ml-1.5 text-amber-200">sale scheduled</span> : null}
                          </span>
                        );
                      })}
                    </td>
                    <td className="a-td text-[12.5px]">
                      <span className={stock === 0 ? "text-red-300" : vs.some((v) => v.stock <= v.lowStockThreshold) ? "text-amber-200" : ""}>{stock} units</span>
                    </td>
                    <td className="a-td text-[12px] text-stone-400">{[p.isFeatured && "Featured", p.isBestseller && "Bestseller", p.isNewArrival && "New"].filter(Boolean).join(", ") || "None"}</td>
                    <td className="a-td text-[12.5px]">{p.isActive ? <span className="text-emerald-200">Live</span> : <span className="text-stone-500">Hidden</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!rows.length ? <Empty>No products found.</Empty> : null}
        </div>
      </ActionForm>
    </>
  );
}
