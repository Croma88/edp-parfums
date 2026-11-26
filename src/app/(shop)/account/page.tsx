import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { addresses, orders, payments, users } from "@/db/schema";
import { displayPhone, formatDate, formatKES, ORDER_STATUS_LABEL } from "@/lib/utils";
import { requireUser } from "@/server/auth";
import { AddressForm, ProfileForm } from "./AuthForms";
import { deleteAddressAction, logoutAction } from "./actions";

type OrderWithRelations = typeof orders.$inferSelect & {
  items: { productName: string }[];
  payments: { mpesaReceipt: string | null }[];
};

export const metadata: Metadata = { title: "My account", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const u = await requireUser();
  let me: typeof users.$inferSelect | undefined;
  let myOrders: OrderWithRelations[] = [];
  let addrs: typeof addresses.$inferSelect[] = [];
  try {
    [me, myOrders, addrs] = await Promise.all([
      db.select().from(users).where(eq(users.id, u.id)).then((r) => r[0]),
      db.query.orders.findMany({ where: eq(orders.userId, u.id), orderBy: [desc(orders.createdAt)], with: { items: true, payments: { where: eq(payments.status, "success") } }, limit: 50 }) as Promise<OrderWithRelations[]>,
      db.select().from(addresses).where(eq(addresses.userId, u.id)).orderBy(desc(addresses.isDefault)),
    ]);
  } catch {
    // DB unavailable — render with empties
  }
  const visible = myOrders.filter((o) => o.status !== "cancelled" || o.paymentStatus !== "unpaid");
  if (!me) {
    return (
      <div className="container-site pb-24 pt-12 sm:pt-16">
        <h1 className="text-[46px] sm:text-[60px]">Hello, {u.name.split(" ")[0]}</h1>
        <p className="mt-3 text-[15px] text-stone-600">We couldn&apos;t load your account details right now. Please try again shortly.</p>
      </div>
    );
  }

  return (
    <div className="container-site pb-24 pt-12 sm:pt-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] text-stone-500">My account</p>
          <h1 className="mt-1 text-[46px] sm:text-[60px]">Hello, {u.name.split(" ")[0]}</h1>
        </div>
        <div className="flex gap-3">
          <Link href="/wishlist" className="btn-outline">Wishlist</Link>
          <form action={logoutAction}>
            <button className="btn-outline">Sign out</button>
          </form>
        </div>
      </div>

      <section className="mt-14" aria-labelledby="orders-h">
        <h2 id="orders-h" className="text-[32px]">Orders</h2>
        {visible.length ? (
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[14px]">
              <thead className="border-b border-charcoal/15 text-[12.5px] text-stone-500">
                <tr>
                  <th className="py-3 font-normal">Order</th>
                  <th className="py-3 font-normal">Date</th>
                  <th className="py-3 font-normal">Items</th>
                  <th className="py-3 font-normal">M-Pesa reference</th>
                  <th className="py-3 font-normal">Status</th>
                  <th className="py-3 text-right font-normal">Total</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((o) => (
                  <tr key={o.id} className="border-b border-charcoal/10">
                    <td className="py-4">
                      <Link href={`/order/${o.orderNumber}`} className="underline underline-offset-4">{o.orderNumber}</Link>
                    </td>
                    <td className="py-4 text-stone-600">{formatDate(o.createdAt)}</td>
                    <td className="py-4 text-stone-600">{o.items.map((i) => i.productName).join(", ")}</td>
                    <td className="py-4 tracking-wide text-stone-600">{o.payments[0]?.mpesaReceipt ?? "None yet"}</td>
                    <td className="py-4">{ORDER_STATUS_LABEL[o.status]}</td>
                    <td className="py-4 text-right tabular-nums">{formatKES(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-4 text-[15px] text-stone-600">
            You haven&apos;t placed an order yet. <Link href="/shop" className="underline underline-offset-4">Explore the collection</Link>.
          </p>
        )}
      </section>

      <div className="mt-20 grid gap-16 lg:grid-cols-2">
        <section aria-labelledby="details-h">
          <h2 id="details-h" className="text-[32px]">Your details</h2>
          <p className="mt-2 text-[13.5px] text-stone-500">{me.email}</p>
          <div className="mt-6">
            <ProfileForm name={me.name} phone={me.phone ? me.phone.replace(/^254/, "0") : ""} marketing={me.marketingConsent} />
          </div>
        </section>
        <section aria-labelledby="addr-h">
          <h2 id="addr-h" className="text-[32px]">Delivery addresses</h2>
          <ul className="mt-6 space-y-3">
            {addrs.map((a) => (
              <li key={a.id} className="flex items-start justify-between gap-4 border border-charcoal/15 p-4 text-[14px]">
                <div>
                  <p className="font-medium">
                    {a.label}
                    {a.isDefault ? <span className="ml-2 text-[12px] font-normal text-stone-500">Default</span> : null}
                  </p>
                  <p className="text-stone-600">
                    {a.fullName}, {displayPhone(a.phone)}
                    <br />
                    {a.addressLine}, {a.area}, {a.town}, {a.county}
                  </p>
                </div>
                <form action={deleteAddressAction}>
                  <input type="hidden" name="id" value={a.id} />
                  <button className="text-[12.5px] text-stone-500 underline underline-offset-4">Remove</button>
                </form>
              </li>
            ))}
          </ul>
          <details className="mt-5">
            <summary className="cursor-pointer text-[14px] underline underline-offset-4">Add an address</summary>
            <div className="mt-5">
              <AddressForm />
            </div>
          </details>
        </section>
      </div>
    </div>
  );
}
