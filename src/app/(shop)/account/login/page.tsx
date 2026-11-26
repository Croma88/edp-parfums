import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { AccountBenefits, AuthShell } from "../AuthShell";
import { LoginForm } from "../AuthForms";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const sp = await searchParams;
  if (await getCurrentUser()) redirect(sp.next?.startsWith("/") ? sp.next : "/account");
  return (
    <AuthShell title="Sign in" intro="Welcome back." aside={<AccountBenefits />}>
      <LoginForm next={sp.next ?? "/account"} notice={sp.reset ? "Your password has been changed. Please sign in." : undefined} />
      <p className="mt-8 text-[14px] text-stone-600">
        New here?{" "}
        <Link href={`/account/register${sp.next ? `?next=${encodeURIComponent(sp.next)}` : ""}`} className="underline underline-offset-4">Create an account</Link>
      </p>
    </AuthShell>
  );
}
