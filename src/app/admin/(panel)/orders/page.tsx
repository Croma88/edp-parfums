import Link from "next/link";
import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { SearchBox } from "@/components/admin/ui";
import { Empty, OrderBadge, PageHeader, Pager, PayBadge } from "@/components/admin/server-ui";
import { formatDateTime, formatKES, normalizeKenyanPhone, ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from "@/lib/utils";

export const metadata = { title: "Orders" };
const PER = 25;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const conds: SQL[] = [];
  if (sp.q) {
    const q = `%${sp.q.trim()}%`;
    const phone = normalizeKenyanPhone(sp.q);
    conds.push(or(ilike(orders.orderNumber, q), ilike(orders.fullName, q), ilike(orders.email, q), phone ? eq(orders.phone, phone) : ilike(orders.phone, q))!);
  }
  if (sp.status) conds.push(eq(orders.status, sp.status as never));
  if (sp.payment) conds.push(eq(orders.paymentStatus, sp.payment as never));
  const where = conds.length ? and(...conds) : undefined;
  const [rows, [{ n }]] = await Promise.all([
    db.select().from(orders).where(where).orderBy(desc(orders.createdAt)).limit(PER).offset((page - 1) * PER),
    db.select({ n: sql<number>`count(*)::int` }).from(orders).where(where) as Promise<{ n: number }[]>,
  ]);
  const qs = (p: number) => {
    const u = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && k !== "page") as [string, string][]);
    if (p > 1) u.set("page", String(p));
    return `/admin/orders?${u}`;
  };
  const exportQs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && k !== "page") as [string, string][]);

  return (
    <>
      <PageHeader title="Orders" subtitle={`${n} orders`} actions={<a href={`/api/admin/export?type=orders&${exportQs}`} className="a-btn-ghost">Export CSV</a>} />
      <form className="mb-5 flex flex-wrap gap-2">
        <SearchBox placeholder="Order number, name, email or phone" defaultValue={sp.q} />
        <select name="status" defaultValue={sp.status ?? ""} className="a-input w-auto">
          <option value="">All statuses</option>
          {Object.entries(ORDER_STATUS_LABEL).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <select name="payment" defaultValue={sp.payment ?? ""} className="a-input w-auto">
          <option value="">Any payment</option>
          {Object.entries(PAYMENT_STATUS_LABEL).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <button className="a-btn-ghost">Filter</button>
        {sp.q || sp.status || sp.payment ? <Link href="/admin/orders" className="a-btn-ghost">Clear</Link> : null}
      </form>
      <div className="a-card overflow-x-auto">
        <table className="w-full min-w-[820px]">
          <thead>
            <tr>
              <th className="a-th">Order</th>
              <th className="a-th">Customer</th>
              <th className="a-th">Placed</th>
              <th className="a-th">Payment</th>
              <th className="a-th">Status</th>
              <th className="a-th">Delivery</th>
              <th className="a-th text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-white/[0.02]">
                <td className="a-td">
                  <Link href={`/admin/orders/${r.id}`} className="font-medium text-ivory hover:underline">{r.orderNumber}</Link>
                  {r.isGift ? <span className="ml-2 text-[11px] text-gold-light">Gift</span> : null}
                  {r.stockIssue ? <span className="ml-2 text-[11px] text-red-300">Stock check</span> : null}
                </td>
                <td className="a-td">
                  <span className="text-ivory">{r.fullName}</span>
                  <span className="block text-[12px] text-stone-500">{r.email}</span>
                </td>
                <td className="a-td text-stone-400">{formatDateTime(r.createdAt)}</td>
                <td className="a-td"><PayBadge status={r.paymentStatus} /></td>
                <td className="a-td"><OrderBadge status={r.status} /></td>
                <td className="a-td text-[12.5px] text-stone-400">{r.deliveryMethod}, {r.town}</td>
                <td className="a-td text-right tabular-nums text-ivory">{formatKES(r.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length ? <Empty>No orders match these filters.</Empty> : null}
      </div>
      <Pager page={page} pages={Math.ceil(n / PER)} href={qs} />
    </>
  );
}
