import Link from "next/link";
import { and, desc, gt, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { orders, products, productVariants } from "@/db/schema";
import { SalesChart } from "@/components/admin/SalesChart";
import { Card, OrderBadge, PageHeader, Stat } from "@/components/admin/server-ui";
import { cn, formatDateTime, formatKES } from "@/lib/utils";
import { getOverview, getSalesSeries } from "@/server/analytics";

export default async function Overview({ searchParams }: { searchParams: Promise<{ range?: string; denied?: string }> }) {
  const sp = await searchParams;
  const range = (["daily", "weekly", "monthly"].includes(sp.range ?? "") ? sp.range : "daily") as "daily" | "weekly" | "monthly";
  const [o, series, recent, low] = await Promise.all([
    getOverview(),
    getSalesSeries(range),
    db.select().from(orders).orderBy(desc(orders.createdAt)).limit(8),
    db
      .select({ id: productVariants.id, productId: products.id, name: products.name, label: productVariants.label, stock: productVariants.stock, threshold: productVariants.lowStockThreshold })
      .from(productVariants)
      .innerJoin(products, sql`${products.id} = ${productVariants.productId}`)
      .where(and(lte(productVariants.stock, productVariants.lowStockThreshold), gt(productVariants.lowStockThreshold, -1)))
      .orderBy(productVariants.stock)
      .limit(8),
  ]);
  const c = o.counts;
  const pending = (c.paid ?? 0) + (c.processing ?? 0);
  const monthDelta = o.totals.sales_prev_month ? Math.round(((o.totals.sales_month - o.totals.sales_prev_month) / o.totals.sales_prev_month) * 100) : null;
  const totalOrders = Object.values(c).reduce((a, b) => a + b, 0);
  const repeatRate = o.customers.total ? Math.round((o.customers.repeat / o.customers.total) * 100) : 0;

  return (
    <>
      {sp.denied ? <p className="mb-6 border border-amber-300/20 bg-amber-300/5 px-4 py-3 text-[13px] text-amber-200">That area is restricted to administrators.</p> : null}
      <PageHeader title="Overview" subtitle="Figures include paid orders only. Times are East Africa Time." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Sales today" value={formatKES(o.totals.sales_today)} />
        <Stat label="Sales this month" value={formatKES(o.totals.sales_month)} note={monthDelta == null ? "No sales last month to compare" : `${monthDelta >= 0 ? "Up" : "Down"} ${Math.abs(monthDelta)}% on last month`} />
        <Stat label="Total sales" value={formatKES(o.totals.total_sales)} note={o.totals.refunds ? `${formatKES(o.totals.refunds)} refunded` : undefined} />
        <Stat label="Average order value" value={formatKES(o.totals.aov)} note={`${o.totals.paid_orders} paid orders`} />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[2fr_1fr]">
        <Card
          title="Revenue"
          action={
            <div className="flex gap-1 text-[12px]">
              {(["daily", "weekly", "monthly"] as const).map((r) => (
                <Link key={r} href={`/admin?range=${r}`} className={cn("px-2.5 py-1 capitalize", r === range ? "bg-white/10 text-ivory" : "text-stone-400 hover:text-ivory")}>
                  {r}
                </Link>
              ))}
            </div>
          }
        >
          <SalesChart data={series} />
        </Card>
        <Card title="Orders">
          <dl className="grid grid-cols-2 gap-y-4 text-[13px]">
            {[
              ["Total", totalOrders],
              ["To fulfil", pending],
              ["Awaiting payment", c.pending_payment ?? 0],
              ["Dispatched", c.dispatched ?? 0],
              ["Completed", c.delivered ?? 0],
              ["Cancelled", c.cancelled ?? 0],
              ["Payment failed", c.payment_failed ?? 0],
              ["Refunded", c.refunded ?? 0],
            ].map(([l, v]) => (
              <div key={l as string}>
                <dt className="text-stone-500">{l}</dt>
                <dd className="mt-0.5 font-serif text-[26px] font-light text-ivory">{v}</dd>
              </div>
            ))}
          </dl>
          <Link href="/admin/orders?status=paid" className="a-btn-ghost mt-5 w-full">Fulfil {pending} orders</Link>
        </Card>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Customers who have bought" value={String(o.customers.total)} note={`${o.customers.registered} registered accounts`} />
        <Stat label="Repeat customers" value={`${repeatRate}%`} note={`${o.customers.repeat} bought more than once`} />
        <Stat label="Products" value={String(o.products.total)} note={`${o.products.active} live on the site`} />
        <Stat label="Abandoned bags recovered" value={String(o.recovered.recovered)} note={`of ${o.recovered.reminded} reminders sent`} />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <Card title="Bestselling fragrances">
          <ol className="space-y-3 text-[13px]">
            {o.bestsellers.map((b, i) => (
              <li key={b.name} className="flex items-baseline gap-3">
                <span className="w-4 text-stone-500">{i + 1}</span>
                <span className="flex-1 truncate text-ivory">{b.name}</span>
                <span className="text-stone-400">{b.units} sold</span>
              </li>
            ))}
            {!o.bestsellers.length ? <li className="text-stone-500">No sales yet.</li> : null}
          </ol>
        </Card>
        <Card title="Low stock" action={<Link href="/admin/inventory?filter=low" className="text-[12px] text-gold-light">Inventory</Link>}>
          <ul className="space-y-3 text-[13px]">
            {low.map((v) => (
              <li key={v.id} className="flex items-baseline justify-between gap-3">
                <Link href={`/admin/products/${v.productId}`} className="truncate text-ivory hover:underline">
                  {v.name} <span className="text-stone-500">{v.label}</span>
                </Link>
                <span className={v.stock <= 0 ? "text-red-300" : "text-amber-200"}>{v.stock <= 0 ? "Out of stock" : `${v.stock} left`}</span>
              </li>
            ))}
            {!low.length ? <li className="text-stone-500">All sizes are above their thresholds.</li> : null}
          </ul>
        </Card>
        <Card title="Discount performance">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="text-left text-[11px] text-stone-500">
                <th className="pb-2 font-normal">Promotion</th>
                <th className="pb-2 text-right font-normal">Uses</th>
                <th className="pb-2 text-right font-normal">Given</th>
              </tr>
            </thead>
            <tbody>
              {o.promos.map((p) => (
                <tr key={p.name}>
                  <td className="truncate py-1.5 text-ivory">{p.code ?? p.name}</td>
                  <td className="py-1.5 text-right">{p.uses}</td>
                  <td className="py-1.5 text-right text-stone-400">{formatKES(p.discount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <Card title="Latest orders" className="mt-3" action={<Link href="/admin/orders" className="text-[12px] text-gold-light">All orders</Link>}>
        <div className="-mx-5 overflow-x-auto sm:-mx-6">
          <table className="w-full min-w-[640px]">
            <tbody>
              {recent.map((r) => (
                <tr key={r.id} className="hover:bg-white/[0.02]">
                  <td className="a-td">
                    <Link href={`/admin/orders/${r.id}`} className="text-ivory hover:underline">{r.orderNumber}</Link>
                  </td>
                  <td className="a-td text-stone-400">{r.fullName}</td>
                  <td className="a-td text-stone-500">{formatDateTime(r.createdAt)}</td>
                  <td className="a-td"><OrderBadge status={r.status} /></td>
                  <td className="a-td text-right tabular-nums">{formatKES(r.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
