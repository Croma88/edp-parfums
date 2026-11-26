import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

const PAID = sql.raw(`('paid','partially_refunded','refunded')`);

async function one<T>(q: ReturnType<typeof sql>) {
  const r = await db.execute(q);
  return r.rows[0] as T;
}

export async function getOverview() {
  const totals = await one<{
    total_sales: number;
    sales_today: number;
    sales_month: number;
    sales_prev_month: number;
    paid_orders: number;
    aov: number;
    refunds: number;
  }>(sql`
    select
      coalesce(sum(total) filter (where payment_status in ${PAID}), 0)::int as total_sales,
      coalesce(sum(total) filter (where payment_status in ${PAID} and (paid_at at time zone 'Africa/Nairobi')::date = (now() at time zone 'Africa/Nairobi')::date), 0)::int as sales_today,
      coalesce(sum(total) filter (where payment_status in ${PAID} and date_trunc('month', paid_at at time zone 'Africa/Nairobi') = date_trunc('month', now() at time zone 'Africa/Nairobi')), 0)::int as sales_month,
      coalesce(sum(total) filter (where payment_status in ${PAID} and date_trunc('month', paid_at at time zone 'Africa/Nairobi') = date_trunc('month', (now() at time zone 'Africa/Nairobi') - interval '1 month')), 0)::int as sales_prev_month,
      count(*) filter (where payment_status in ${PAID})::int as paid_orders,
      coalesce(avg(total) filter (where payment_status in ${PAID}), 0)::int as aov,
      (select coalesce(sum(amount),0) from refunds)::int as refunds
    from orders`);

  const statusCounts = (
    await db.execute<{ status: string; n: number }>(sql`select status, count(*)::int as n from orders group by status`)
  ).rows;
  const counts = Object.fromEntries(statusCounts.map((r) => [r.status, Number(r.n)])) as Record<string, number>;

  const customers = await one<{ total: number; repeat: number; registered: number }>(sql`
    with buyers as (
      select coalesce(user_id::text, lower(email)) as k, count(*) as n from orders where payment_status in ${PAID} group by 1
    )
    select (select count(*) from buyers)::int as total,
           (select count(*) from buyers where n > 1)::int as repeat,
           (select count(*) from users where role = 'customer')::int as registered`);

  const products = await one<{ total: number; active: number; low: number; out: number }>(sql`
    select (select count(*) from products)::int as total,
           (select count(*) from products where is_active)::int as active,
           (select count(*) from product_variants where is_active and stock > 0 and stock <= low_stock_threshold)::int as low,
           (select count(*) from product_variants where is_active and stock <= 0)::int as out`);

  const bestsellers = (
    await db.execute<{ name: string; units: number; revenue: number; product_id: string }>(sql`
      select oi.product_name as name, oi.product_id, sum(oi.quantity)::int as units, sum(oi.line_total)::int as revenue
      from order_items oi join orders o on o.id = oi.order_id
      where o.payment_status in ${PAID}
      group by oi.product_name, oi.product_id order by units desc, revenue desc limit 6`)
  ).rows;

  const promos = (
    await db.execute<{ name: string; code: string | null; uses: number; discount: number; revenue: number }>(sql`
      select p.name, p.code, count(r.id)::int as uses, coalesce(sum(r.amount),0)::int as discount, coalesce(sum(o.total),0)::int as revenue
      from promotions p left join promotion_redemptions r on r.promotion_id = p.id left join orders o on o.id = r.order_id
      group by p.id order by uses desc limit 6`)
  ).rows;

  const recovered = await one<{ reminded: number; recovered: number }>(sql`
    select count(*) filter (where reminder_sent_at is not null)::int as reminded, count(*) filter (where recovered_at is not null)::int as recovered from carts`);

  return { totals, counts, customers, products, bestsellers, promos, recovered };
}

export async function getSalesSeries(range: "daily" | "weekly" | "monthly") {
  const cfg = {
    daily: { unit: "day", span: "29 days", fmt: "DD Mon" },
    weekly: { unit: "week", span: "11 weeks", fmt: "DD Mon" },
    monthly: { unit: "month", span: "11 months", fmt: "Mon YY" },
  }[range];
  const rows = await db.execute<{ label: string; revenue: number; orders: number }>(sql`
    with buckets as (
      select generate_series(date_trunc(${cfg.unit}, (now() at time zone 'Africa/Nairobi') - ${cfg.span}::interval), date_trunc(${cfg.unit}, now() at time zone 'Africa/Nairobi'), ('1 ' || ${cfg.unit})::interval) as b
    )
    select to_char(b, ${cfg.fmt}) as label,
      coalesce(sum(o.total), 0)::int as revenue,
      count(o.id)::int as orders
    from buckets left join orders o
      on date_trunc(${cfg.unit}, o.paid_at at time zone 'Africa/Nairobi') = b and o.payment_status in ${PAID}
    group by b order by b`);
  return rows.rows.map((r) => ({ label: r.label, revenue: Number(r.revenue), orders: Number(r.orders) }));
}
