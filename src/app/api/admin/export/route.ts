import { and, desc, eq, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { orders, subscribers } from "@/db/schema";
import { requireStaff } from "@/server/auth";
import { audit, jsonError } from "@/server/security";

export const dynamic = "force-dynamic";

function csv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]!);
  const esc = (v: unknown) => {
    let s = v instanceof Date ? v.toISOString() : v == null ? "" : String(v);
    if (/^[=+\-@]/.test(s)) s = `'${s}`; // neutralise spreadsheet formula injection
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}

export async function GET(req: Request) {
  try {
    const u = await requireStaff();
    const url = new URL(req.url);
    const type = url.searchParams.get("type");
    let rows: Record<string, unknown>[] = [];
    if (type === "orders") {
      const conds: SQL[] = [];
      const q = url.searchParams.get("q");
      if (q) conds.push(or(ilike(orders.orderNumber, `%${q}%`), ilike(orders.fullName, `%${q}%`), ilike(orders.email, `%${q}%`))!);
      if (url.searchParams.get("status")) conds.push(eq(orders.status, url.searchParams.get("status") as never));
      if (url.searchParams.get("payment")) conds.push(eq(orders.paymentStatus, url.searchParams.get("payment") as never));
      rows = (
        await db.execute(sql`
          select o.order_number, o.created_at, o.paid_at, o.status, o.payment_status, o.full_name, o.email, o.phone, o.county, o.town, o.area,
                 o.delivery_method, o.subtotal, o.discount_total, o.delivery_fee, o.gift_wrap_fee, o.total, o.coupon_code,
                 (select string_agg(mpesa_receipt, ' ') from payments p where p.order_id = o.id and p.status = 'success') as mpesa_receipts,
                 (select string_agg(product_name || ' ' || variant_label || ' x' || quantity, '; ') from order_items i where i.order_id = o.id) as items
          from orders o ${conds.length ? sql`where ${and(...conds)}` : sql``} order by o.created_at desc`)
      ).rows;
    } else if (type === "subscribers") {
      rows = await db.select({ email: subscribers.email, source: subscribers.source, subscribed: subscribers.createdAt }).from(subscribers).where(isNull(subscribers.unsubscribedAt)).orderBy(desc(subscribers.createdAt));
    } else if (type === "customers") {
      rows = (
        await db.execute(sql`
          select max(full_name) as name, lower(email) as email, max(phone) as phone, count(*) as orders, sum(total) as spent, max(paid_at) as last_order,
                 bool_or(marketing_consent) as marketing_consent
          from orders where payment_status in ('paid','partially_refunded','refunded') group by lower(email) order by spent desc`)
      ).rows;
    } else return Response.json({ error: "Unknown export" }, { status: 400 });
    await audit(u, "export", type, null, { count: rows.length });
    return new Response(csv(rows), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${type}-${new Date().toISOString().slice(0, 10)}.csv"` },
    });
  } catch (e) {
    return jsonError(e);
  }
}
