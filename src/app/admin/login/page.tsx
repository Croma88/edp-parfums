import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { getSettings } from "@/server/settings";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false } };

export const dynamic = "force-dynamic";

export default async function AdminLogin() {
  const u = await getCurrentUser();
  if (u && u.role !== "customer") redirect("/admin");
  const s = await getSettings();
  return (
    <div className="grid min-h-screen place-items-center bg-[#141210] px-5 text-ivory">
      <div className="w-full max-w-sm">
        <p className="text-center font-serif text-[30px] tracking-[0.4em]">{s.brand.name}</p>
        <p className="mt-2 text-center text-[12px] text-stone-400">Back office</p>
        <div className="a-card mt-10 p-8">
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
