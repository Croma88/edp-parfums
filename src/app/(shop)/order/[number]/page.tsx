import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { cn, displayPhone, formatDateTime, formatKES, ORDER_STATUS_LABEL } from "@/lib/utils";
import { getCurrentUser } from "@/server/auth";
import { describeResult } from "@/server/mpesa";
import { getOrderForCustomer } from "@/server/orders";
import { PaidEffect, PaymentPanel } from "./PaymentPanel";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };
export const dynamic = "force-dynamic";

const STEPS = ["paid", "processing", "dispatched", "delivered"] as const;

export default async function OrderPage({ params, searchParams }: { params: Promise<{ number: string }>; searchParams: Promise<{ t?: string }> }) {
  const [{ number }, { t }] = await Promise.all([params, searchParams]);
  const user = await getCurrentUser();
  const o = await getOrderForCustomer(number, t ?? null, user);
  if (!o) notFound();
  const paid = ["paid", "partially_refunded", "refunded"].includes(o.paymentStatus);
  const receipt = o.payments.find((p) => p.status === "success")?.mpesaReceipt;
  const last = o.payments[0];
  const failure = !paid && o.status === "payment_failed" && last ? describeResult(last.resultCode).message : null;
  const stepIndex = STEPS.indexOf(o.status as (typeof STEPS)[number]);

  return (
    <div className="container-site pb-24 pt-12 sm:pt-16">
      {paid ? <PaidEffect /> : null}
      <p className="text-[13px] text-stone-500">Order {o.orderNumber}</p>
      <h1 className="mt-2 max-w-3xl text-[46px] sm:text-[64px]">{paid ? `Thank you, ${o.fullName.split(" ")[0]}.` : o.status === "cancelled" ? "This order was cancelled" : "One step left"}</h1>
      {paid ? <p className="mt-4 max-w-xl text-[16px] text-stone-700">Your payment has been received and your order is confirmed. A confirmation has been sent to {o.email}.</p> : null}

      <div className="mt-12 grid gap-12 lg:grid-cols-[1fr_400px] lg:gap-20">
        <div>
          {!paid && ["pending_payment", "payment_failed"].includes(o.status) ? (
            <Suspense>
              <PaymentPanel orderId={o.id} token={o.accessToken} total={o.total} defaultPhone={o.phone.replace(/^254/, "0")} initialFailure={failure} />
            </Suspense>
          ) : null}

          {paid ? (
            <>
              <ol className="grid grid-cols-4 gap-1" aria-label="Order progress">
                {STEPS.map((s, i) => (
                  <li key={s}>
                    <span className={cn("block h-[3px]", i <= stepIndex ? "bg-charcoal" : "bg-stone-200")} />
                    <span className={cn("mt-2.5 block text-[12.5px]", i <= stepIndex ? "text-charcoal" : "text-stone-400")}>{ORDER_STATUS_LABEL[s]}</span>
                  </li>
                ))}
              </ol>
              <dl className="mt-12 grid gap-8 sm:grid-cols-2">
                <div>
                  <dt className="text-[13px] font-medium">M-Pesa reference</dt>
                  <dd className="mt-1 font-serif text-[24px] tracking-wide">{receipt ?? "Confirmed"}</dd>
                </div>
                <div>
                  <dt className="text-[13px] font-medium">Estimated delivery</dt>
                  <dd className="mt-1 text-[15px] text-stone-700">
                    {o.deliveryMethod}, {o.deliveryEta}
                  </dd>
                </div>
                <div>
                  <dt className="text-[13px] font-medium">{o.isGift ? "Delivering the gift to" : "Delivering to"}</dt>
                  <dd className="mt-1 text-[15px] leading-relaxed text-stone-700">
                    {o.isGift && o.recipientName ? o.recipientName : o.fullName}
                    <br />
                    {o.addressLine}, {o.area}
                    <br />
                    {o.town}, {o.county}
                  </dd>
                </div>
                <div>
                  <dt className="text-[13px] font-medium">Contact</dt>
                  <dd className="mt-1 text-[15px] leading-relaxed text-stone-700">
                    {displayPhone(o.phone)}
                    <br />
                    {o.email}
                  </dd>
                </div>
                {o.courierName || o.trackingRef ? (
                  <div>
                    <dt className="text-[13px] font-medium">Courier</dt>
                    <dd className="mt-1 text-[15px] text-stone-700">
                      {o.courierName} {o.riderPhone ? `, ${o.riderPhone}` : ""} {o.trackingRef ? `(ref ${o.trackingRef})` : ""}
                    </dd>
                  </div>
                ) : null}
                {o.isGift && o.giftMessage ? (
                  <div className="sm:col-span-2">
                    <dt className="text-[13px] font-medium">Your card will read</dt>
                    <dd className="mt-2 max-w-lg bg-white/70 p-5 font-serif text-[20px] italic leading-snug">{o.giftMessage}</dd>
                  </div>
                ) : null}
              </dl>
              <h2 className="mt-14 text-[28px]">History</h2>
              <ul className="mt-4 space-y-3 border-l border-charcoal/15 pl-5 text-[13.5px]">
                {o.events
                  .filter((e) => !e.isInternal)
                  .map((e) => (
                    <li key={e.id}>
                      <span className="text-stone-500">{formatDateTime(e.createdAt)}</span>
                      <span className="block">{e.note ?? ORDER_STATUS_LABEL[e.status ?? ""]}</span>
                    </li>
                  ))}
              </ul>
              <div className="mt-12 flex flex-wrap gap-3">
                <Link href="/shop" className="btn-dark">Continue shopping</Link>
                {user ? <Link href="/account" className="btn-outline">View my orders</Link> : <Link href="/account/register" className="btn-outline">Create an account to track orders</Link>}
              </div>
            </>
          ) : null}
        </div>

        <aside className="h-fit bg-white/70 p-7">
          <h2 className="text-[26px]">Summary</h2>
          <ul className="mt-5 space-y-4">
            {o.items.map((i) => (
              <li key={i.id} className="flex gap-3.5">
                <div className="h-20 w-16 shrink-0 bg-champagne">
                  {i.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={i.image} alt="" className="h-full w-full object-cover" />
                  ) : null}
                </div>
                <div className="flex-1">
                  <p className="font-serif text-[18px] leading-tight">{i.productName}</p>
                  <p className="text-[12px] text-stone-500">
                    {i.variantLabel}, qty {i.quantity}
                  </p>
                </div>
                <p className="text-[13.5px] tabular-nums">{formatKES(i.lineTotal)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-6 space-y-2 border-t border-charcoal/10 pt-4 text-[14px]">
            <div className="flex justify-between"><dt className="text-stone-600">Subtotal</dt><dd>{formatKES(o.subtotal)}</dd></div>
            {o.discounts.map((d) => (
              <div key={d.promotionId} className="flex justify-between text-[#5b6b3a]"><dt>{d.code ? `Code ${d.code}` : d.name}</dt><dd>−{formatKES(d.amount)}</dd></div>
            ))}
            <div className="flex justify-between"><dt className="text-stone-600">{o.deliveryMethod}</dt><dd>{o.deliveryFee ? formatKES(o.deliveryFee) : "Complimentary"}</dd></div>
            {o.giftWrapFee ? <div className="flex justify-between"><dt className="text-stone-600">Gift wrapping</dt><dd>{formatKES(o.giftWrapFee)}</dd></div> : null}
            <div className="flex justify-between border-t border-charcoal/15 pt-3 text-[16px]"><dt>{paid ? "Total paid" : "Total due"}</dt><dd className="font-medium">{formatKES(o.total)}</dd></div>
          </dl>
          <p className="mt-5 text-[12.5px] text-stone-500">Status: {ORDER_STATUS_LABEL[o.status]}</p>
        </aside>
      </div>
    </div>
  );
}
