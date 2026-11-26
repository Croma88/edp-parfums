import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { addresses, orders, sessions, users } from "@/db/schema";
import { Submit } from "@/components/admin/ui";
import { Card, OrderBadge, PageHeader, Stat } from "@/components/admin/server-ui";
import { displayPhone, formatDate, formatDateTime, formatKES } from "@/lib/utils";
import { requireStaff } from "@/server/auth";
import { audit } from "@/server/security";

export const metadata = { title: "Customer" };

async function toggleActive(fd: FormData) {
  "use server";
  const me = await requireStaff("admin");
  const id = String(fd.get("id"));
  const [u] = await db.select().from(users).where(eq(users.id, id));
  if (!u || u.role !== "customer") return;
  await db.update(users).set({ isActive: !u.isActive, updatedAt: new Date() }).where(eq(users.id, id));
  if (u.isActive) await db.delete(sessions).where(eq(sessions.userId, id));
  await audit(me, u.isActive ? "customer.disable" : "customer.enable", "user", id);
  revalidatePath(`/admin/customers/${id}`);
}

export default async function CustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [u] = await db.select().from(users).where(eq(users.id, id));
  if (!u) notFound();
  const [os, addrs] = await Promise.all([db.select().from(orders).where(eq(orders.userId, id)).orderBy(desc(orders.createdAt)), db.select().from(addresses).where(eq(addresses.userId, id))]);
  const paid = os.filter((o) => ["paid", "partially_refunded", "refunded"].includes(o.paymentStatus));
  const spent = paid.reduce((s, o) => s + o.total, 0);
  return (
    <>
      <Link href="/admin/customers" className="text-[12.5px] text-stone-400 hover:text-ivory">All customers</Link>
      <PageHeader title={u.name} subtitle={`${u.email}${u.phone ? `, ${displayPhone(u.phone)}` : ""}. Joined ${formatDate(u.createdAt)}.`} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Lifetime spend" value={formatKES(spent)} />
        <Stat label="Paid orders" value={String(paid.length)} note={paid.length > 1 ? "Repeat customer" : undefined} />
        <Stat label="Average order" value={formatKES(paid.length ? Math.round(spent / paid.length) : 0)} />
        <Stat label="Last sign-in" value={u.lastLoginAt ? formatDate(u.lastLoginAt) : "Never"} note={u.marketingConsent ? "Subscribed to marketing" : "Not subscribed"} />
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-[2fr_1fr]">
        <Card title="Orders">
          <div className="-mx-5 overflow-x-auto sm:-mx-6">
            <table className="w-full min-w-[560px]">
              <tbody>
                {os.map((o) => (
                  <tr key={o.id}>
                    <td className="a-td"><Link href={`/admin/orders/${o.id}`} className="text-ivory hover:underline">{o.orderNumber}</Link></td>
                    <td className="a-td text-stone-400">{formatDateTime(o.createdAt)}</td>
                    <td className="a-td"><OrderBadge status={o.status} /></td>
                    <td className="a-td text-right tabular-nums">{formatKES(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!os.length ? <p className="px-6 py-4 text-[13px] text-stone-500">No orders yet.</p> : null}
          </div>
        </Card>
        <div className="space-y-3">
          <Card title="Saved addresses">
            <ul className="space-y-3 text-[13px] text-stone-300">
              {addrs.map((a) => (
                <li key={a.id}>{a.label}: {a.addressLine}, {a.area}, {a.town}, {a.county}</li>
              ))}
              {!addrs.length ? <li className="text-stone-500">None saved.</li> : null}
            </ul>
          </Card>
          <Card title="Account">
            <p className="mb-3 text-[13px] text-stone-400">{u.isActive ? "This account is active." : "This account is disabled and cannot sign in."}</p>
            <form action={toggleActive}>
              <input type="hidden" name="id" value={u.id} />
              <Submit variant={u.isActive ? "danger" : "ghost"} confirm={u.isActive ? "Disable this account and sign it out everywhere?" : undefined}>{u.isActive ? "Disable account" : "Re-enable account"}</Submit>
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}
