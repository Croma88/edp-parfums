import type { Metadata } from "next";
import { Sidebar } from "@/components/admin/ui";
import { requireStaffPage } from "@/server/auth";
import { getSettings } from "@/server/settings";
import { adminLogoutAction } from "../login/actions";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Admin" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [u, s] = await Promise.all([requireStaffPage(), getSettings()]);
  return (
    <div className="min-h-screen bg-[#171512] text-stone-200 lg:flex">
      <Sidebar role={u.role} brand={s.brand.name} name={u.name} logout={adminLogoutAction} />
      <main className="min-w-0 flex-1 px-5 py-8 sm:px-8 lg:px-10">{children}</main>
    </div>
  );
}
