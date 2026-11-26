import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { orderEvents, orders, payments, refunds, users } from "@/db/schema";
import { ActionForm, Submit } from "@/components/admin/ui";
import { Card, OrderBadge, PageHeader, PayBadge } from "@/components/admin/server-ui";
import { displayPhone, formatDateTime, formatKES, ORDER_STATUS_LABEL } from "@/lib/utils";
import { requireStaffPage } from "@/server/auth";
import { allowedNextStatuses } from "@/server/orders";
import { addNoteAction, changeStatusAction, manualConfirmAction, refundAction, updateCourierAction } from "../actions";

export const metadata = { title: "Order" };

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requireStaffPage();
  const o = await db.query.orders.findFirst({
    where: eq(orders.id, id),
    with: { items: true, payments: { orderBy: [desc(payments.createdAt)] }, events: { orderBy: [desc(orderEvents.createdAt)], with: { user: { columns: { name: true } } } }, refunds: { orderBy: [desc(refunds.createdAt)] } },
  });
  if (!o) notFound();
  const customer = o.userId ? (await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.id, o.userId)))[0] : null;
  const next = allowedNextStatuses(o.status);
  const refunded = o.refunds.reduce((s, r) => s + r.amount, 0);

  return (
    <>
      <Link href="/admin/orders" className="text-[12.5px] text-stone-400 hover:text-ivory">All orders</Link>
      <PageHeader
        title={`Order ${o.orderNumber}`}
        subtitle={`Placed ${formatDateTime(o.createdAt)}${o.paidAt ? `, paid ${formatDateTime(o.paidAt)}` : ""}`}
        actions={
          <div className="flex items-center gap-3">
            <PayBadge status={o.paymentStatus} />
            <OrderBadge status={o.status} />
          </div>
        }
      />
      {o.stockIssue ? <p className="mb-4 border border-red-300/20 bg-red-300/5 px-4 py-3 text-[13px] text-red-200">Some items had insufficient stock when payment was confirmed. Check inventory before dispatching.</p> : null}

      <div className="grid gap-3 xl:grid-cols-[1.6fr_1fr]">
        <div className="space-y-3">
          <Card title="Items">
            <ul className="divide-y divide-white/[0.06]">
              {o.items.map((i) => (
                <li key={i.id} className="flex items-center gap-4 py-3 text-[13.5px]">
                  {i.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={i.image} alt="" className="h-14 w-11 object-cover" />
                  ) : null}
                  <div className="flex-1">
                    <p className="text-ivory">{i.productName}</p>
                    <p className="text-[12px] text-stone-500">{i.variantLabel}, SKU {i.sku}</p>
                  </div>
                  <p className="text-stone-400">{i.quantity} x {formatKES(i.unitPrice)}</p>
                  <p className="w-28 text-right tabular-nums text-ivory">{formatKES(i.lineTotal)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1.5 border-t border-white/[0.06] pt-3 text-[13px]">
              <div className="flex justify-between"><dt className="text-stone-400">Subtotal</dt><dd>{formatKES(o.subtotal)}</dd></div>
              {o.discounts.map((d) => (
                <div key={d.promotionId} className="flex justify-between"><dt className="text-stone-400">{d.code ? `Code ${d.code}` : d.name}</dt><dd>−{formatKES(d.amount)}</dd></div>
              ))}
              <div className="flex justify-between"><dt className="text-stone-400">{o.deliveryMethod}</dt><dd>{o.deliveryFee ? formatKES(o.deliveryFee) : "Free"}</dd></div>
              {o.giftWrapFee ? <div className="flex justify-between"><dt className="text-stone-400">Gift wrapping</dt><dd>{formatKES(o.giftWrapFee)}</dd></div> : null}
              <div className="flex justify-between pt-1 text-[15px] text-ivory"><dt>Total</dt><dd>{formatKES(o.total)}</dd></div>
              {refunded ? <div className="flex justify-between text-red-200"><dt>Refunded</dt><dd>−{formatKES(refunded)}</dd></div> : null}
            </dl>
          </Card>

          <Card title="M-Pesa transactions">
            <div className="-mx-5 overflow-x-auto sm:-mx-6">
              <table className="w-full min-w-[640px]">
                <thead>
                  <tr><th className="a-th">Started</th><th className="a-th">Phone</th><th className="a-th">Amount</th><th className="a-th">Status</th><th className="a-th">Receipt</th><th className="a-th">Result</th></tr>
                </thead>
                <tbody>
                  {o.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="a-td text-stone-400">{formatDateTime(p.createdAt)}</td>
                      <td className="a-td">{displayPhone(p.phone)}</td>
                      <td className="a-td">{formatKES(p.amount)}</td>
                      <td className="a-td capitalize">{p.status}</td>
                      <td className="a-td font-medium tracking-wide text-ivory">{p.mpesaReceipt ?? "None"}</td>
                      <td className="a-td text-[12px] text-stone-400">
                        {p.resultDesc ?? ""}
                        {p.checkoutRequestId ? <span className="block text-stone-600">{p.checkoutRequestId}</span> : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!o.payments.length ? <p className="px-6 py-4 text-[13px] text-stone-500">No payment attempts yet.</p> : null}
            </div>
          </Card>

          <Card title="Timeline and notes">
            <ActionForm action={addNoteAction} className="mb-5" resetOnSuccess>
              <input type="hidden" name="orderId" value={o.id} />
              <textarea name="note" className="a-input min-h-[70px]" placeholder="Add an internal note" />
              <div className="mt-2 flex items-center justify-between">
                <label className="flex items-center gap-2 text-[12px] text-stone-400"><input type="checkbox" name="visible" /> Show this note to the customer</label>
                <Submit variant="ghost">Add note</Submit>
              </div>
            </ActionForm>
            <ul className="space-y-3 border-l border-white/10 pl-4 text-[13px]">
              {o.events.map((e) => (
                <li key={e.id}>
                  <p className="text-[11.5px] text-stone-500">
                    {formatDateTime(e.createdAt)}
                    {e.user?.name ? `, ${e.user.name}` : ""}
                    {e.isInternal ? <span className="ml-2 text-gold-light">Internal</span> : null}
                  </p>
                  <p className="text-stone-200">{e.note ?? ORDER_STATUS_LABEL[e.status ?? ""]}</p>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="space-y-3">
          {next.length ? (
            <Card title="Update status">
              <ActionForm action={changeStatusAction} className="space-y-3">
                <input type="hidden" name="orderId" value={o.id} />
                <select name="status" className="a-input">
                  {next.map((s) => (
                    <option key={s} value={s}>{ORDER_STATUS_LABEL[s]}</option>
                  ))}
                </select>
                {next.includes("dispatched") ? (
                  <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-1">
                    <input name="courierName" className="a-input" placeholder="Courier or rider name" defaultValue={o.courierName ?? ""} />
                    <input name="riderPhone" className="a-input" placeholder="Rider phone" defaultValue={o.riderPhone ?? ""} />
                    <input name="trackingRef" className="a-input" placeholder="Tracking reference" defaultValue={o.trackingRef ?? ""} />
                  </div>
                ) : null}
                <input name="note" className="a-input" placeholder="Note for the timeline (optional)" />
                <label className="flex items-center gap-2 text-[12px] text-stone-400"><input type="checkbox" name="notify" defaultChecked /> Email and SMS the customer</label>
                {o.stockCommitted && next.includes("cancelled") ? (
                  <p className="text-[12px] text-stone-500">Cancelling a paid order returns its items to stock. Record the refund separately below.</p>
                ) : null}
                <Submit className="w-full">Update order</Submit>
              </ActionForm>
            </Card>
          ) : null}

          <Card title="Customer">
            <p className="text-[14px] text-ivory">{o.fullName}</p>
            <p className="text-[13px] text-stone-400">{o.email}</p>
            <p className="text-[13px] text-stone-400">{displayPhone(o.phone)}</p>
            {customer ? <Link href={`/admin/customers/${customer.id}`} className="mt-2 inline-block text-[12.5px] text-gold-light">View customer history</Link> : <p className="mt-2 text-[12px] text-stone-500">Guest checkout</p>}
            {o.marketingConsent ? <p className="mt-2 text-[12px] text-stone-500">Opted in to marketing</p> : null}
          </Card>

          <Card title="Delivery">
            <p className="text-[13.5px] leading-relaxed text-stone-300">
              {o.isGift && o.recipientName ? <span className="block text-ivory">To {o.recipientName}{o.recipientPhone ? `, ${displayPhone(o.recipientPhone)}` : ""}</span> : null}
              {o.addressLine}, {o.area}
              <br />
              {o.town}, {o.county}
            </p>
            <p className="mt-2 text-[12.5px] text-stone-400">{o.deliveryMethod}, {o.deliveryEta}</p>
            {o.instructions ? <p className="mt-2 text-[12.5px] text-stone-400">Instructions: {o.instructions}</p> : null}
            {o.isGift ? (
              <div className="mt-4 border-t border-white/[0.06] pt-3 text-[13px]">
                <p className="text-gold-light">Gift order{o.giftWrap ? ", wrap requested" : ""}. Do not include prices.</p>
                {o.giftMessage ? <p className="mt-2 font-serif text-[17px] italic text-ivory">&ldquo;{o.giftMessage}&rdquo;</p> : null}
              </div>
            ) : null}
            <ActionForm action={updateCourierAction} className="mt-4 space-y-2 border-t border-white/[0.06] pt-4">
              <input type="hidden" name="orderId" value={o.id} />
              <input name="courierName" className="a-input" placeholder="Courier or rider" defaultValue={o.courierName ?? ""} />
              <input name="riderPhone" className="a-input" placeholder="Rider phone" defaultValue={o.riderPhone ?? ""} />
              <input name="trackingRef" className="a-input" placeholder="Tracking reference" defaultValue={o.trackingRef ?? ""} />
              <Submit variant="ghost" className="w-full">Save delivery details</Submit>
            </ActionForm>
          </Card>

          {me.role === "admin" && ["paid", "partially_refunded"].includes(o.paymentStatus) ? (
            <Card title="Record a refund">
              <ActionForm action={refundAction} className="space-y-2" resetOnSuccess>
                <input type="hidden" name="orderId" value={o.id} />
                <input name="amount" type="number" min={1} max={o.total - refunded} className="a-input" placeholder={`Amount, up to ${o.total - refunded}`} />
                <input name="reason" className="a-input" placeholder="Reason" />
                <input name="reference" className="a-input" placeholder="M-Pesa reversal or B2C reference" />
                <label className="flex items-center gap-2 text-[12px] text-stone-400"><input type="checkbox" name="restock" /> Return items to stock</label>
                <Submit variant="danger" className="w-full" confirm="Record this refund? This cannot be undone.">Record refund</Submit>
              </ActionForm>
              <p className="mt-3 text-[11.5px] text-stone-500">Send the money back through your M-Pesa business portal first, then record it here with the reference.</p>
            </Card>
          ) : null}

          {me.role === "admin" && !["paid", "partially_refunded", "refunded"].includes(o.paymentStatus) ? (
            <Card title="Confirm payment manually">
              <p className="mb-3 text-[12px] text-stone-500">Only if the customer paid and you can see the transaction on your M-Pesa statement, but the order did not update.</p>
              <ActionForm action={manualConfirmAction} className="space-y-2">
                <input type="hidden" name="orderId" value={o.id} />
                <input name="receipt" className="a-input uppercase" placeholder="M-Pesa receipt, e.g. SKL4H3X9QZ" />
                <Submit variant="ghost" className="w-full" confirm={`Confirm ${formatKES(o.total)} received for ${o.orderNumber}?`}>Confirm payment</Submit>
              </ActionForm>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}
