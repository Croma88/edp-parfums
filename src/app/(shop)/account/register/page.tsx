import type { Metadata } from "next";
import Link from "next/link";
import { AccountBenefits, AuthShell } from "../AuthShell";
import { RegisterForm } from "../AuthForms";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  return (
    <AuthShell title="Create an account" aside={<AccountBenefits />}>
      <RegisterForm next={sp.next ?? "/account"} />
      <p className="mt-8 text-[14px] text-stone-600">
        Already have an account? <Link href="/account/login" className="underline underline-offset-4">Sign in</Link>
      </p>
    </AuthShell>
  );
}
