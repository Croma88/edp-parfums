import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { and, eq, gt, sql } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { HttpError, randomToken, sha256 } from "./security";

export const SESSION_COOKIE = "amani_session";
const SESSION_DAYS = 30;
const ADMIN_SESSION_HOURS = 12;

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: "customer" | "staff" | "admin";
};

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 12);
}
export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export function passwordProblem(pw: string): string | null {
  if (pw.length < 8) return "Password must be at least 8 characters.";
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return "Password must include letters and numbers.";
  return null;
}

export async function createSession(user: { id: string; role: string }) {
  const token = randomToken(32);
  const h = await headers();
  const hours = user.role === "customer" ? SESSION_DAYS * 24 : ADMIN_SESSION_HOURS;
  const expiresAt = new Date(Date.now() + hours * 3600_000);
  await db.insert(sessions).values({
    id: sha256(token),
    userId: user.id,
    expiresAt,
    userAgent: h.get("user-agent")?.slice(0, 250) ?? null,
    ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
  });
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.id, sha256(token)));
  jar.delete(SESSION_COOKIE);
}

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  try {
    const jar = await cookies();
    const token = jar.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const rows = await db
      .select({ id: users.id, email: users.email, name: users.name, phone: users.phone, role: users.role, isActive: users.isActive })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.id, sha256(token)), gt(sessions.expiresAt, sql`now()`)))
      .limit(1);
    const u = rows[0];
    if (!u || !u.isActive) return null;
    return { id: u.id, email: u.email, name: u.name, phone: u.phone, role: u.role };
  } catch {
    return null;
  }
});

export async function requireUser(redirectTo = "/account/login") {
  const u = await getCurrentUser();
  if (!u) redirect(redirectTo);
  return u;
}

/** For admin pages: staff or admin. Admin-only areas pass role "admin". */
export async function requireStaffPage(role: "staff" | "admin" = "staff") {
  const u = await getCurrentUser();
  if (!u || u.role === "customer") redirect("/admin/login");
  if (role === "admin" && u.role !== "admin") redirect("/admin?denied=1");
  return u;
}

/** For server actions / route handlers. Throws instead of redirecting. */
export async function requireStaff(role: "staff" | "admin" = "staff") {
  const u = await getCurrentUser();
  if (!u || u.role === "customer") throw new HttpError(401, "Not authorised");
  if (role === "admin" && u.role !== "admin") throw new HttpError(403, "This action requires an administrator.");
  return u;
}

export async function findUserByEmail(email: string) {
  const rows = await db.select().from(users).where(sql`lower(${users.email}) = ${email.toLowerCase().trim()}`).limit(1);
  return rows[0] ?? null;
}
