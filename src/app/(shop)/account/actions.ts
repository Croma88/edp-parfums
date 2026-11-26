"use server";

import { and, eq, gt, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { addresses, passwordResets, sessions, users } from "@/db/schema";
import { KENYA_COUNTIES, normalizeKenyanPhone } from "@/lib/utils";
import { createSession, destroySession, findUserByEmail, getCurrentUser, hashPassword, passwordProblem, requireUser, verifyPassword } from "@/server/auth";
import { mergeGuestCartIntoUser } from "@/server/cart";
import { sendPasswordReset } from "@/server/notify";
import { clientIp, HttpError, randomToken, rateLimit, sha256 } from "@/server/security";
import { mergeVisitorWishlist } from "@/server/wishlist";

export type FormState = { error?: string; ok?: string; fields?: Record<string, string> } | undefined;

const safeNext = (n: FormDataEntryValue | null) => {
  const s = typeof n === "string" ? n : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/admin") ? s : "/account";
};

function errMsg(e: unknown) {
  if (e instanceof HttpError) return e.message;
  if (e instanceof z.ZodError) return e.issues[0]?.message ?? "Please check the form.";
  console.error(e);
  return "Something went wrong. Please try again.";
}

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  try {
    await rateLimit(`login:${await clientIp()}`, 10, 600);
    await rateLimit(`login-email:${email}`, 8, 900);
    const u = await findUserByEmail(email);
    // constant-ish time: always run bcrypt
    const ok = await verifyPassword(String(fd.get("password") ?? ""), u?.passwordHash ?? "$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali");
    if (!u || !ok || !u.isActive) return { error: "That email and password don't match our records.", fields: { email } };
    await createSession(u);
    await mergeGuestCartIntoUser(u.id);
    await mergeVisitorWishlist(u.id);
  } catch (e) {
    return { error: errMsg(e), fields: { email } };
  }
  redirect(safeNext(fd.get("next")));
}

const registerSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(120),
  email: z.string().trim().toLowerCase().email("Please enter a valid email address."),
  phone: z.string().trim().optional(),
  password: z.string().max(200),
  marketing: z.string().optional(),
});

export async function registerAction(_: FormState, fd: FormData): Promise<FormState> {
  const raw = Object.fromEntries(fd) as Record<string, string>;
  try {
    await rateLimit(`register:${await clientIp()}`, 5, 3600);
    const d = registerSchema.parse(raw);
    const pw = passwordProblem(d.password);
    if (pw) throw new HttpError(400, pw);
    const phone = d.phone ? normalizeKenyanPhone(d.phone) : null;
    if (d.phone && !phone) throw new HttpError(400, "Please enter a valid Kenyan mobile number.");
    if (await findUserByEmail(d.email)) throw new HttpError(409, "An account with this email already exists. Try signing in.");
    const [u] = await db.insert(users).values({ name: d.name, email: d.email, phone, passwordHash: await hashPassword(d.password), marketingConsent: d.marketing === "on" }).returning();
    await createSession(u!);
    await mergeGuestCartIntoUser(u!.id);
    await mergeVisitorWishlist(u!.id);
  } catch (e) {
    return { error: errMsg(e), fields: { name: raw.name ?? "", email: raw.email ?? "", phone: raw.phone ?? "" } };
  }
  redirect(safeNext(fd.get("next")));
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

export async function forgotAction(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  try {
    await rateLimit(`forgot:${await clientIp()}`, 5, 3600);
    const u = await findUserByEmail(email);
    if (u && u.isActive) {
      const token = randomToken(32);
      await db.insert(passwordResets).values({ userId: u.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 3600_000) });
      await sendPasswordReset(u.email, u.name, token);
    }
  } catch (e) {
    return { error: errMsg(e) };
  }
  return { ok: "If an account exists for that email, a reset link is on its way. It is valid for one hour." };
}

export async function resetAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const token = String(fd.get("token") ?? "");
    const pw = String(fd.get("password") ?? "");
    const problem = passwordProblem(pw);
    if (problem) throw new HttpError(400, problem);
    const [row] = await db
      .select()
      .from(passwordResets)
      .where(and(eq(passwordResets.tokenHash, sha256(token)), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, new Date())))
      .limit(1);
    if (!row) throw new HttpError(400, "This reset link has expired. Please request a new one.");
    await db.update(users).set({ passwordHash: await hashPassword(pw), updatedAt: new Date() }).where(eq(users.id, row.userId));
    await db.update(passwordResets).set({ usedAt: new Date() }).where(eq(passwordResets.id, row.id));
    await db.delete(sessions).where(eq(sessions.userId, row.userId)); // sign out everywhere
  } catch (e) {
    return { error: errMsg(e) };
  }
  redirect("/account/login?reset=1");
}

export async function updateProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireUser();
  try {
    const name = String(fd.get("name") ?? "").trim();
    const phoneRaw = String(fd.get("phone") ?? "").trim();
    if (name.length < 2) throw new HttpError(400, "Please enter your name.");
    const phone = phoneRaw ? normalizeKenyanPhone(phoneRaw) : null;
    if (phoneRaw && !phone) throw new HttpError(400, "Please enter a valid Kenyan mobile number.");
    await db.update(users).set({ name, phone, marketingConsent: fd.get("marketing") === "on", updatedAt: new Date() }).where(eq(users.id, u.id));
    const current = String(fd.get("currentPassword") ?? "");
    const next = String(fd.get("newPassword") ?? "");
    if (next) {
      const [row] = await db.select().from(users).where(eq(users.id, u.id));
      if (!(await verifyPassword(current, row!.passwordHash))) throw new HttpError(400, "Your current password is incorrect.");
      const p = passwordProblem(next);
      if (p) throw new HttpError(400, p);
      await db.update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, u.id));
    }
  } catch (e) {
    return { error: errMsg(e) };
  }
  revalidatePath("/account");
  return { ok: "Your details have been saved." };
}

const addrSchema = z.object({
  label: z.string().trim().min(1).max(40),
  fullName: z.string().trim().min(2, "Please enter a name.").max(120),
  phone: z.string().trim().min(9, "Please enter a phone number."),
  county: z.enum(KENYA_COUNTIES, { message: "Please choose a county." }),
  town: z.string().trim().min(2, "Please enter a town.").max(80),
  area: z.string().trim().min(2, "Please enter an estate or area.").max(120),
  addressLine: z.string().trim().min(3, "Please enter a street or building.").max(200),
  instructions: z.string().trim().max(400).optional(),
});

export async function addAddressAction(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireUser();
  try {
    const d = addrSchema.parse(Object.fromEntries(fd));
    const phone = normalizeKenyanPhone(d.phone);
    if (!phone) throw new HttpError(400, "Please enter a valid Kenyan mobile number.");
    const isDefault = fd.get("isDefault") === "on";
    if (isDefault) await db.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, u.id));
    await db.insert(addresses).values({ ...d, phone, userId: u.id, isDefault });
  } catch (e) {
    return { error: errMsg(e) };
  }
  revalidatePath("/account");
  return { ok: "Address saved." };
}

export async function deleteAddressAction(fd: FormData) {
  const u = await getCurrentUser();
  if (!u) return;
  await db.delete(addresses).where(and(eq(addresses.id, String(fd.get("id"))), eq(addresses.userId, u.id)));
  revalidatePath("/account");
}
