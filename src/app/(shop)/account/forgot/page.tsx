import type { Metadata } from "next";
import { AuthShell } from "../AuthShell";
import { ForgotForm } from "../AuthForms";

export const metadata: Metadata = { title: "Reset your password", robots: { index: false } };

export default function ForgotPage() {
  return (
    <AuthShell title="Reset your password" intro="Enter the email address on your account and we will send you a link to choose a new password.">
      <ForgotForm />
    </AuthShell>
  );
}
