import { desc, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { SearchBox } from "@/components/admin/ui";
import { PageHeader } from "@/components/admin/server-ui";
import { formatDateTime } from "@/lib/utils";
import { requireStaffPage } from "@/server/auth";

export const metadata = { title: "Audit log" };

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireStaffPage("admin");
  const { q } = await searchParams;
  const rows = await db
    .select()
    .from(auditLogs)
    .where(q ? or(ilike(auditLogs.action, `%${q}%`), ilike(auditLogs.userEmail, `%${q}%`), ilike(auditLogs.entity, `%${q}%`)) : undefined)
    .orderBy(desc(auditLogs.createdAt))
    .limit(300);
  return (
    <>
      <PageHeader title="Audit log" subtitle="Every sign-in, price change, refund, stock adjustment and content edit, with who did it." />
      <form className="mb-5 flex gap-2">
        <SearchBox placeholder="Action, person or area, e.g. pricing" defaultValue={q} />
        <button className="a-btn-ghost">Search</button>
      </form>
      <div className="a-card overflow-x-auto">
        <table className="w-full min-w-[820px]">
          <thead><tr><th className="a-th">When</th><th className="a-th">Who</th><th className="a-th">Action</th><th className="a-th">Details</th><th className="a-th">IP</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="align-top">
                <td className="a-td whitespace-nowrap text-stone-400">{formatDateTime(r.createdAt)}</td>
                <td className="a-td text-[12.5px]">{r.userEmail ?? "Unknown"}</td>
                <td className="a-td text-[12.5px] text-ivory">{r.action}</td>
                <td className="a-td max-w-md truncate text-[11.5px] text-stone-500" title={JSON.stringify(r.details)}>{r.entityId ? `${r.entity} ${r.entityId.slice(0, 8)} ` : ""}{r.details ? JSON.stringify(r.details).slice(0, 160) : ""}</td>
                <td className="a-td text-[12px] text-stone-500">{r.ip}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
