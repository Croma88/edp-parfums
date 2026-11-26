import { desc, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { contactMessages, subscribers } from "@/db/schema";
import { Submit } from "@/components/admin/ui";
import { Card, PageHeader } from "@/components/admin/server-ui";
import { formatDateTime } from "@/lib/utils";
import { requireStaff } from "@/server/auth";

export const metadata = { title: "Subscribers and messages" };

async function markRead(fd: FormData) {
  "use server";
  await requireStaff();
  await db.update(contactMessages).set({ isRead: true }).where(eq(contactMessages.id, String(fd.get("id"))));
  revalidatePath("/admin/audiences");
}

async function unsubscribe(fd: FormData) {
  "use server";
  await requireStaff("admin");
  await db.update(subscribers).set({ unsubscribedAt: new Date() }).where(eq(subscribers.id, String(fd.get("id"))));
  revalidatePath("/admin/audiences");
}

export default async function AudiencesPage() {
  const [subs, [{ n }], msgs] = await Promise.all([
    db.select().from(subscribers).where(isNull(subscribers.unsubscribedAt)).orderBy(desc(subscribers.createdAt)).limit(200),
    db.select({ n: sql<number>`count(*)::int` }).from(subscribers).where(isNull(subscribers.unsubscribedAt)) as Promise<{ n: number }[]>,
    db.select().from(contactMessages).orderBy(contactMessages.isRead, desc(contactMessages.createdAt)).limit(100),
  ]);
  return (
    <>
      <PageHeader title="Subscribers and messages" subtitle={`${n} active newsletter subscribers`} actions={<a href="/api/admin/export?type=subscribers" className="a-btn-ghost">Export subscribers CSV</a>} />
      <div className="grid gap-3 xl:grid-cols-2">
        <Card title="Contact form messages">
          <ul className="space-y-4">
            {msgs.map((m) => (
              <li key={m.id} className={`border-l-2 pl-4 ${m.isRead ? "border-white/10" : "border-gold"}`}>
                <p className="text-[12px] text-stone-500">{formatDateTime(m.createdAt)}</p>
                <p className="text-[13.5px] text-ivory">
                  {m.name} <a href={`mailto:${m.email}`} className="text-stone-400 underline">{m.email}</a> {m.phone ? <span className="text-stone-400">{m.phone}</span> : null}
                </p>
                <p className="mt-1 whitespace-pre-line text-[13.5px] text-stone-300">{m.message}</p>
                {!m.isRead ? (
                  <form action={markRead} className="mt-2">
                    <input type="hidden" name="id" value={m.id} />
                    <Submit variant="ghost" pendingText="...">Mark as handled</Submit>
                  </form>
                ) : null}
              </li>
            ))}
            {!msgs.length ? <li className="text-[13px] text-stone-500">No messages yet.</li> : null}
          </ul>
        </Card>
        <Card title="Newsletter subscribers">
          <ul className="divide-y divide-white/[0.06] text-[13px]">
            {subs.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2">
                <span className="truncate text-ivory">{s.email}</span>
                <span className="shrink-0 text-[12px] text-stone-500">{s.source}, {formatDateTime(s.createdAt)}</span>
                <form action={unsubscribe}>
                  <input type="hidden" name="id" value={s.id} />
                  <button className="text-[12px] text-stone-500 hover:text-red-300">Remove</button>
                </form>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
