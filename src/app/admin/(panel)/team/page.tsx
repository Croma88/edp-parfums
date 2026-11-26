import { eq, inArray, desc } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { ActionForm, Submit, type ActionResult } from "@/components/admin/ui";
import { Card, PageHeader } from "@/components/admin/server-ui";
import { formatDateTime } from "@/lib/utils";
import { findUserByEmail, hashPassword, passwordProblem, requireStaff, requireStaffPage } from "@/server/auth";
import { audit } from "@/server/security";

export const metadata = { title: "Team" };

async function addMember(_: ActionResult, fd: FormData): Promise<ActionResult> {
  "use server";
  const me = await requireStaff("admin");
  const d = z.object({ name: z.string().trim().min(2), email: z.string().trim().toLowerCase().email(), role: z.enum(["staff", "admin"]), password: z.string() }).safeParse(Object.fromEntries(fd));
  if (!d.success) return { error: "Enter a name, a valid email and a role." };
  const problem = passwordProblem(d.data.password);
  if (problem) return { error: problem };
  const existing = await findUserByEmail(d.data.email);
  if (existing) {
    await db.update(users).set({ role: d.data.role, isActive: true }).where(eq(users.id, existing.id));
    await audit(me, "team.promote", "user", existing.id, { role: d.data.role });
    revalidatePath("/admin/team");
    return { ok: `${existing.name} now has ${d.data.role} access. Their password was not changed.` };
  }
  const [u] = await db.insert(users).values({ name: d.data.name, email: d.data.email, role: d.data.role, passwordHash: await hashPassword(d.data.password) }).returning();
  await audit(me, "team.add", "user", u!.id, { role: d.data.role });
  revalidatePath("/admin/team");
  return { ok: "Team member added. Share the password with them privately and ask them to change it." };
}

async function changeRole(fd: FormData) {
  "use server";
  const me = await requireStaff("admin");
  const id = String(fd.get("id"));
  const role = String(fd.get("role")) as "customer" | "staff" | "admin";
  if (id === me.id) return;
  await db.update(users).set({ role }).where(eq(users.id, id));
  if (role === "customer") await db.delete(sessions).where(eq(sessions.userId, id));
  await audit(me, "team.role", "user", id, { role });
  revalidatePath("/admin/team");
}

export default async function TeamPage() {
  const me = await requireStaffPage("admin");
  const team = await db.select().from(users).where(inArray(users.role, ["staff", "admin"])).orderBy(desc(users.role));
  return (
    <>
      <PageHeader title="Team" subtitle="Administrators can change prices, promotions, content and settings. Staff can manage orders, inventory, customers and reviews." />
      <div className="grid gap-3 xl:grid-cols-[1.4fr_1fr]">
        <Card title="Members">
          <ul className="divide-y divide-white/[0.06]">
            {team.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-[13px]">
                <span>
                  <span className="block text-ivory">{u.name}{u.id === me.id ? " (you)" : ""}</span>
                  <span className="text-stone-500">{u.email}, last sign-in {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "never"}</span>
                </span>
                {u.id !== me.id ? (
                  <form action={changeRole} className="flex gap-2">
                    <input type="hidden" name="id" value={u.id} />
                    <select name="role" defaultValue={u.role} className="a-input w-auto py-1.5">
                      <option value="admin">Administrator</option>
                      <option value="staff">Staff</option>
                      <option value="customer">Remove access</option>
                    </select>
                    <Submit variant="ghost" pendingText="...">Apply</Submit>
                  </form>
                ) : <span className="capitalize text-stone-400">{u.role}</span>}
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Add a team member">
          <ActionForm action={addMember} className="space-y-3" resetOnSuccess>
            <input name="name" className="a-input" placeholder="Full name" />
            <input name="email" type="email" className="a-input" placeholder="Email" />
            <select name="role" className="a-input" defaultValue="staff">
              <option value="staff">Staff</option>
              <option value="admin">Administrator</option>
            </select>
            <input name="password" type="password" autoComplete="new-password" className="a-input" placeholder="Temporary password" />
            <Submit className="w-full">Add member</Submit>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
