"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { promotions } from "@/db/schema";
import type { ActionResult } from "@/components/admin/ui";
import { parseEat } from "@/lib/utils";
import { requireStaff } from "@/server/auth";
import { audit, HttpError } from "@/server/security";

const optInt = z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().min(0).nullable());

const schema = z.object({
  name: z.string().trim().min(2, "Give the promotion a name.").max(120),
  description: z.string().trim().max(400).optional(),
  code: z.string().trim().max(40).optional(),
  type: z.enum(["percentage", "fixed", "bogo"]),
  value: z.coerce.number().int().min(0),
  scope: z.enum(["store", "category", "product"]),
  minSubtotal: z.coerce.number().int().min(0).default(0),
  maxDiscount: optInt,
  usageLimit: optInt,
  perCustomerLimit: optInt,
  badgeLabel: z.string().trim().max(30).optional(),
});

export async function savePromotionAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    const u = await requireStaff("admin");
    const id = String(fd.get("id") ?? "");
    const d = schema.parse(Object.fromEntries(fd));
    if (d.type === "percentage" && (d.value < 1 || d.value > 90)) throw new HttpError(400, "Percentage must be between 1 and 90.");
    if (d.type === "fixed" && d.value < 1) throw new HttpError(400, "Enter the amount in KES.");
    const productIds = fd.getAll("productIds").map(String);
    const categoryIds = fd.getAll("categoryIds").map(String);
    if (d.scope === "product" && !productIds.length) throw new HttpError(400, "Select at least one product.");
    if (d.scope === "category" && !categoryIds.length) throw new HttpError(400, "Select at least one category.");
    const startsAt = parseEat(fd.get("startsAt"));
    const endsAt = parseEat(fd.get("endsAt"));
    if (startsAt && endsAt && endsAt <= startsAt) throw new HttpError(400, "The end date must be after the start date.");
    const code = d.code ? d.code.toUpperCase().replace(/\s+/g, "") : null;
    if (code && !/^[A-Z0-9_-]{3,40}$/.test(code)) throw new HttpError(400, "Codes use letters, numbers, dashes or underscores (3 to 40 characters).");

    const values = {
      name: d.name,
      description: d.description || null,
      code,
      type: d.type,
      value: d.type === "bogo" ? 0 : d.value,
      scope: d.scope,
      productIds: d.scope === "product" ? productIds : [],
      categoryIds: d.scope === "category" ? categoryIds : [],
      minSubtotal: d.minSubtotal,
      maxDiscount: d.maxDiscount,
      usageLimit: d.usageLimit,
      perCustomerLimit: d.perCustomerLimit,
      firstOrderOnly: fd.get("firstOrderOnly") === "on",
      startsAt,
      endsAt,
      isActive: fd.get("isActive") === "on",
      showBadge: fd.get("showBadge") === "on",
      badgeLabel: d.badgeLabel || null,
      updatedAt: new Date(),
    };
    let pid = id;
    if (id) await db.update(promotions).set(values).where(eq(promotions.id, id));
    else pid = (await db.insert(promotions).values(values).returning({ id: promotions.id }))[0]!.id;
    await audit(u, id ? "promotion.update" : "promotion.create", "promotion", pid, values);
    revalidatePath("/", "layout");
    return id ? { ok: "Promotion saved." } : { ok: "Promotion created.", redirect: "/admin/promotions" };
  } catch (e) {
    if (e instanceof HttpError) return { error: e.message };
    if (e instanceof z.ZodError) return { error: e.issues[0]?.message };
    if (String(e).includes("promotions_code_unique")) return { error: "Another promotion already uses this code." };
    console.error(e);
    return { error: "Could not save the promotion." };
  }
}

export async function togglePromotionAction(fd: FormData) {
  const u = await requireStaff("admin");
  const id = String(fd.get("id"));
  const [p] = await db.select().from(promotions).where(eq(promotions.id, id));
  if (!p) return;
  await db.update(promotions).set({ isActive: !p.isActive, updatedAt: new Date() }).where(eq(promotions.id, id));
  await audit(u, "promotion.toggle", "promotion", id, { isActive: !p.isActive });
  revalidatePath("/", "layout");
}

export async function deletePromotionAction(fd: FormData) {
  const u = await requireStaff("admin");
  const id = String(fd.get("id"));
  await db.delete(promotions).where(eq(promotions.id, id));
  await audit(u, "promotion.delete", "promotion", id);
  revalidatePath("/", "layout");
  redirect("/admin/promotions");
}
