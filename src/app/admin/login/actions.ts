"use server";

import { redirect } from "next/navigation";
import { createSession, destroySession, findUserByEmail, verifyPassword } from "@/server/auth";
import { audit, clientIp, HttpError, rateLimit } from "@/server/security";

export async function adminLoginAction(_: { error?: string } | undefined, fd: FormData) {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  try {
    await rateLimit(`admin-login:${await clientIp()}`, 8, 900);
    const u = await findUserByEmail(email);
    const ok = await verifyPassword(String(fd.get("password") ?? ""), u?.passwordHash ?? "$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali");
    if (!u || !ok || !u.isActive || u.role === "customer") {
      await audit(null, "admin.login_failed", "user", null, { email });
      return { error: "Invalid credentials, or this account does not have admin access." };
    }
    await createSession(u);
    await audit({ id: u.id, email: u.email }, "admin.login", "user", u.id);
  } catch (e) {
    return { error: e instanceof HttpError ? e.message : "Sign-in failed. Please try again." };
  }
  redirect("/admin");
}

export async function adminLogoutAction() {
  await destroySession();
  redirect("/admin/login");
}
