import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { orderEvents, orders } from "@/db/schema";
import { cn, formatDate, formatDateTime, normalizeKenyanPhone, ORDER_STATUS_LABEL } from "@/lib/utils";
import { clientIp, rateLimit } from "@/server/security";

export const metadata: Metadata = { title: "Track your order", description: "Check the status of your order using your order number." };
export const dynamic = "force-dynamic";

const STEPS = ["pending_payment", "paid", "processing", "dispatched", "delivered"] as const;

async function lookup(number: string, contact: string) {
  await rateLimit(`track:${await clientIp()}`, 20, 600);
  const [o] = await db.select().from(orders).where(eq(orders.orderNumber, number.trim().toUpperCase())).limit(1);
  if (!o) return null;
  const c = contact.trim().toLowerCase();
  const phone = normalizeKenyanPhone(c);
  if (o.email.toLowerCase() !== c && (!phone || phone !== o.phone)) return null;
  let events: typeof orderEvents.$inferSelect[] = [];
  try {
    events = await db.select().from(orderEvents).where(eq(orderEvents.orderId, o.id)).orderBy(desc(orderEvents.createdAt));
  } catch {
    events = [];
  }
  return { o, events: events.filter((e) => !e.isInternal) };
}

export default async function TrackOrderPage({ searchParams }: { searchParams: Promise<{ number?: string; contact?: string }> }) {
  const sp = await searchParams;
  let result: Awaited<ReturnType<typeof lookup>> | undefined;
  let error: string | null = null;
  if (sp.number && sp.contact) {
    try {
      result = await lookup(sp.number, sp.contact);
      if (!result) error = "We couldn't find an order with those details. Check the order number in your confirmation email or SMS.";
    } catch (e) {
      error = (e as Error).message;
    }
  }
  const idx = result ? STEPS.indexOf(result.o.status as (typeof STEPS)[number]) : -1;

  return (
    <div className="container-site grid gap-14 pb-24 pt-12 sm:pt-16 lg:grid-cols-[420px_1fr] lg:gap-24">
      <div>
        <h1 className="text-[46px] sm:text-[60px]">Track your order</h1>
        <p className="mt-3 text-[15px] text-stone-600">Enter your order number and the email or mobile number used at checkout.</p>
        <form className="mt-8 space-y-5" method="get">
          <div>
            <label className="field-label" htmlFor="number">Order number</label>
            <input id="number" name="number" className="field uppercase" placeholder="AM10001" defaultValue={sp.number} required />
          </div>
          <div>
            <label className="field-label" htmlFor="contact">Email or mobile number</label>
            <input id="contact" name="contact" className="field" defaultValue={sp.contact} required />
          </div>
          <button className="btn-dark w-full">Track order</button>
        </form>
        {error ? <p className="mt-5 text-[14px] text-[#7d2f24]" role="alert">{error}</p> : null}
      </div>
      {result ? (
        <div className="bg-white/70 p-7 sm:p-10">
          <p className="text-[13px] text-stone-500">Order {result.o.orderNumber}, placed {formatDate(result.o.createdAt)}</p>
          <h2 className="mt-2 text-[40px]">{ORDER_STATUS_LABEL[result.o.status]}</h2>
          {idx >= 0 ? (
            <ol className="mt-8 grid grid-cols-5 gap-1">
              {STEPS.map((s, i) => (
                <li key={s}>
                  <span className={cn("block h-[3px]", i <= idx ? "bg-charcoal" : "bg-stone-200")} />
                  <span className={cn("mt-2 block text-[11.5px]", i <= idx ? "text-charcoal" : "text-stone-400")}>{ORDER_STATUS_LABEL[s]}</span>
                </li>
              ))}
            </ol>
          ) : null}
          <dl className="mt-8 grid gap-6 text-[14px] sm:grid-cols-2">
            <div>
              <dt className="font-medium">Delivery</dt>
              <dd className="text-stone-600">{result.o.deliveryMethod}, {result.o.deliveryEta}</dd>
            </div>
            <div>
              <dt className="font-medium">Destination</dt>
              <dd className="text-stone-600">{result.o.area}, {result.o.town}</dd>
            </div>
            {result.o.courierName || result.o.trackingRef ? (
              <div>
                <dt className="font-medium">Courier</dt>
                <dd className="text-stone-600">
                  {result.o.courierName}
                  {result.o.riderPhone ? `, rider ${result.o.riderPhone}` : ""}
                  {result.o.trackingRef ? `, ref ${result.o.trackingRef}` : ""}
                </dd>
              </div>
            ) : null}
          </dl>
          <ul className="mt-10 space-y-4 border-l border-charcoal/15 pl-5 text-[14px]">
            {result.events.map((e) => (
              <li key={e.id}>
                <span className="text-[12.5px] text-stone-500">{formatDateTime(e.createdAt)}</span>
                <span className="block">{e.note ?? ORDER_STATUS_LABEL[e.status ?? ""]}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
