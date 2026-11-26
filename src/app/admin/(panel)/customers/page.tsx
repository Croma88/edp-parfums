import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { SearchBox } from "@/components/admin/ui";
import { Empty, PageHeader } from "@/components/admin/server-ui";
import { cn, displayPhone, formatDate, formatKES } from "@/lib/utils";

export const metadata = { title: "Customers" };

type Row = { key: string; user_id: string | null; name: string; email: string; phone: string | null; orders: number; spent: number; last_order: string | null; joined: string | null; is_active: boolean | null };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; view?: string; sort?: string }> }) {
  const sp = await searchParams;
  const view = sp.view === "guests" ? "guests" : sp.view === "repeat" ? "repeat" : "all";
  const q = sp.q ? `%${sp.q.trim().toLowerCase()}%` : null;
  const order = sp.sort === "recent" ? sql`last_order desc nulls last` : sql`spent desc, orders desc`;
  const rows = (
    await db.execute<Row>(sql`
      with paid as (
        select coalesce(user_id::text, 'g:' || lower(email)) as key, user_id, lower(email) as email, max(full_name) as name, max(phone) as phone,
               count(*)::int as orders, sum(total)::int as spent, max(paid_at) as last_order
        from orders where payment_status in ('paid','partially_refunded','refunded') group by 1, 2, 3
      ),
      registered as (
        select u.id::text as key, u.id as user_id, u.name, u.email, u.phone, coalesce(p.orders,0) as orders, coalesce(p.spent,0) as spent, p.last_order, u.created_at as joined, u.is_active
        from users u left join (select user_id, sum(orders)::int as orders, sum(spent)::int as spent, max(last_order) as last_order from paid where user_id is not null group by user_id) p on p.user_id = u.id
        where u.role = 'customer'
      ),
      guests as (
        select key, null::uuid as user_id, name, email, phone, orders, spent, last_order, null::timestamptz as joined, null::boolean as is_active from paid where user_id is null
      )
      select * from (
        select * from registered ${view === "guests" ? sql`where false` : sql``}
        union all
        select * from guests ${view === "all" || view === "guests" || view === "repeat" ? sql`` : sql`where false`}
      ) c
      where 1=1
      ${view === "repeat" ? sql`and orders > 1` : sql``}
      ${view === "guests" ? sql`and user_id is null` : sql``}
      ${q ? sql`and (lower(name) like ${q} or lower(email) like ${q} or coalesce(phone,'') like ${q})` : sql``}
      order by ${order}
      limit 300`)
  ).rows;

  const tabs = [
    ["all", "Everyone"],
    ["repeat", "Repeat customers"],
    ["guests", "Guest buyers"],
  ];
  return (
    <>
      <PageHeader title="Customers" subtitle="Registered accounts and guest buyers, ranked by spend." actions={<a href="/api/admin/export?type=customers" className="a-btn-ghost">Export CSV</a>} />
      <div className="mb-4 flex gap-1 text-[13px]">
        {tabs.map(([k, l]) => (
          <Link key={k} href={`/admin/customers?view=${k}`} className={cn("px-3 py-1.5", view === k ? "bg-white/10 text-ivory" : "text-stone-400 hover:text-ivory")}>{l}</Link>
        ))}
      </div>
      <form className="mb-5 flex flex-wrap gap-2">
        <input type="hidden" name="view" value={view} />
        <SearchBox placeholder="Name, email or phone" defaultValue={sp.q} />
        <select name="sort" defaultValue={sp.sort ?? ""} className="a-input w-auto">
          <option value="">Highest spend</option>
          <option value="recent">Most recent order</option>
        </select>
        <button className="a-btn-ghost">Search</button>
      </form>
      <div className="a-card overflow-x-auto">
        <table className="w-full min-w-[820px]">
          <thead>
            <tr><th className="a-th">Customer</th><th className="a-th">Phone</th><th className="a-th">Orders</th><th className="a-th">Total spent</th><th className="a-th">Last order</th><th className="a-th">Type</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="hover:bg-white/[0.02]">
                <td className="a-td">
                  {r.user_id ? <Link href={`/admin/customers/${r.user_id}`} className="text-ivory hover:underline">{r.name}</Link> : <Link href={`/admin/orders?q=${encodeURIComponent(r.email)}`} className="text-ivory hover:underline">{r.name}</Link>}
                  <span className="block text-[12px] text-stone-500">{r.email}</span>
                </td>
                <td className="a-td text-stone-400">{displayPhone(r.phone)}</td>
                <td className="a-td">{r.orders}{r.orders > 1 ? <span className="ml-2 text-[11px] text-gold-light">Repeat</span> : null}</td>
                <td className="a-td tabular-nums text-ivory">{formatKES(r.spent)}</td>
                <td className="a-td text-stone-400">{r.last_order ? formatDate(r.last_order) : "None"}</td>
                <td className="a-td text-[12.5px] text-stone-400">{r.user_id ? (r.is_active === false ? "Disabled account" : `Account since ${formatDate(r.joined)}`) : "Guest"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length ? <Empty>No customers found.</Empty> : null}
      </div>
    </>
  );
}
