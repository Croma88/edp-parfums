"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { orderEvents, orders, payments } from "@/db/schema";
import type { ActionResult } from "@/components/admin/ui";
import { requireStaff } from "@/server/auth";
import { confirmPayment, recordRefund, updateOrderStatus, type OrderStatus } from "@/server/orders";
import { audit, HttpError } from "@/server/security";

function fail(e: unknown): ActionResult {
  if (e instanceof HttpError) return { error: e.message };
  if (e instanceof z.ZodError) return { error: e.issues[0]?.message };
  console.error(e);
  return { error: "Something went wrong." };
}

export async function changeStatusAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    const u = await requireStaff();
    const id = String(fd.get("orderId"));
    const next = String(fd.get("status")) as OrderStatus;
    await updateOrderStatus(id, next, u, {
      note: String(fd.get("note") ?? "").trim() || undefined,
      courierName: fd.has("courierName") ? String(fd.get("courierName")).trim() : undefined,
      riderPhone: fd.has("riderPhone") ? String(fd.get("riderPhone")).trim() : undefined,
      trackingRef: fd.has("trackingRef") ? String(fd.get("trackingRef")).trim() : undefined,
      restock: fd.get("restock") !== "off",
      notify: fd.get("notify") === "on",
    });
    await audit(u, "order.status", "order", id, { status: next });
    revalidatePath(`/admin/orders/${id}`);
    return { ok: `Order marked ${next.replace("_", " ")}.` };
  } catch (e) {
    return fail(e);
  }
}

export async function addNoteAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    const u = await requireStaff();
    const id = String(fd.get("orderId"));
    const note = String(fd.get("note") ?? "").trim();
    if (!note) return { error: "Write a note first." };
    await db.insert(orderEvents).values({ orderId: id, note: note.slice(0, 2000), isInternal: fd.get("visible") !== "on", userId: u.id });
    revalidatePath(`/admin/orders/${id}`);
    return { ok: "Note added." };
  } catch (e) {
    return fail(e);
  }
}

export async function updateCourierAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    const u = await requireStaff();
    const id = String(fd.get("orderId"));
    await db
      .update(orders)
      .set({ courierName: String(fd.get("courierName") ?? "").trim() || null, riderPhone: String(fd.get("riderPhone") ?? "").trim() || null, trackingRef: String(fd.get("trackingRef") ?? "").trim() || null, updatedAt: new Date() })
      .where(eq(orders.id, id));
    await audit(u, "order.courier", "order", id);
    revalidatePath(`/admin/orders/${id}`);
    return { ok: "Delivery details saved." };
  } catch (e) {
    return fail(e);
  }
}

export async function refundAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    const u = await requireStaff("admin");
    const id = String(fd.get("orderId"));
    const d = z
      .object({ amount: z.coerce.number().int().positive("Enter the refund amount."), reason: z.string().trim().min(3, "Give a reason."), reference: z.string().trim().optional(), method: z.string().trim().optional() })
      .parse(Object.fromEntries(fd));
    await recordRefund(id, u, { ...d, restock: fd.get("restock") === "on" });
    await audit(u, "order.refund", "order", id, { amount: d.amount, reason: d.reason });
    revalidatePath(`/admin/orders/${id}`);
    return { ok: "Refund recorded." };
  } catch (e) {
    return fail(e);
  }
}

/** For the rare case where Safaricom confirmed but neither the callback nor the status query reached us. */
export async function manualConfirmAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    const u = await requireStaff("admin");
    const id = String(fd.get("orderId"));
    const receipt = String(fd.get("receipt") ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{10}$/.test(receipt)) return { error: "Enter the 10-character M-Pesa receipt code from your M-Pesa statement." };
    const [o] = await db.select().from(orders).where(eq(orders.id, id));
    if (!o) return { error: "Order not found." };
    if (o.paymentStatus === "paid") return { error: "This order is already paid." };
    let [p] = await db.select().from(payments).where(and(eq(payments.orderId, id), eq(payments.status, "pending")));
    if (!p) [p] = await db.insert(payments).values({ orderId: id, phone: o.phone, amount: o.total, status: "pending", resultDesc: "Manual confirmation" }).returning();
    await confirmPayment(p!.id, { receipt, amount: o.total, manualBy: u, resultDesc: "Confirmed manually against M-Pesa statement" });
    await audit(u, "order.manual_payment", "order", id, { receipt });
    revalidatePath(`/admin/orders/${id}`);
    return { ok: "Payment confirmed and stock updated." };
  } catch (e) {
    return fail(e);
  }
}
