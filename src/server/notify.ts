import "server-only";
import { db } from "@/db";
import { notificationLog } from "@/db/schema";
import { formatKES } from "@/lib/utils";
import { getSettings } from "./settings";

const appUrl = () => (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");

async function log(channel: string, recipient: string, subject: string | null, template: string, status: string, error?: string) {
  await db.insert(notificationLog).values({ channel, recipient, subject, template, status, error: error?.slice(0, 500) }).catch(() => {});
}

export async function sendEmail(to: string, subject: string, html: string, template: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "Amani Parfums <orders@example.com>";
  if (!key) {
    console.info(`[email:not-configured] to=${to} subject="${subject}"`);
    await log("email", to, subject, template, "logged");
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, html, reply_to: process.env.EMAIL_REPLY_TO || undefined }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
    await log("email", to, subject, template, "sent");
  } catch (e) {
    console.error("email failed", e);
    await log("email", to, subject, template, "failed", String(e));
  }
}

/** Africa's Talking SMS (optional). Set AT_USERNAME, AT_API_KEY and optionally AT_SENDER_ID. */
export async function sendSms(to: string, message: string, template: string) {
  const settings = await getSettings();
  const user = process.env.AT_USERNAME;
  const key = process.env.AT_API_KEY;
  if (!settings.checkout.smsEnabled || !user || !key) {
    await log("sms", to, null, template, "logged");
    return;
  }
  try {
    const base = user === "sandbox" ? "https://api.sandbox.africastalking.com" : "https://api.africastalking.com";
    const body = new URLSearchParams({ username: user, to: `+${to.replace(/^\+/, "")}`, message });
    if (process.env.AT_SENDER_ID) body.set("from", process.env.AT_SENDER_ID);
    const res = await fetch(`${base}/version1/messaging`, {
      method: "POST",
      headers: { apiKey: key, Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
    await log("sms", to, null, template, "sent");
  } catch (e) {
    console.error("sms failed", e);
    await log("sms", to, null, template, "failed", String(e));
  }
}

/* ───────────── Templates ───────────── */

async function layout(title: string, inner: string) {
  const s = await getSettings();
  return `<!doctype html><html><body style="margin:0;background:#F7F4EF;font-family:Helvetica,Arial,sans-serif;color:#171512">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F7F4EF;padding:40px 12px"><tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF">
<tr><td style="background:#090909;padding:28px;text-align:center;font-family:Georgia,serif;color:#F7F4EF;font-size:26px;letter-spacing:8px">${s.brand.name}</td></tr>
<tr><td style="padding:40px 40px 8px;font-family:Georgia,serif;font-size:26px;line-height:1.25">${title}</td></tr>
<tr><td style="padding:8px 40px 40px;font-size:14px;line-height:1.7;color:#3E3831">${inner}</td></tr>
<tr><td style="border-top:1px solid #E9DED0;padding:24px 40px;font-size:12px;color:#7D7264;text-align:center">${s.contact.address}, ${s.contact.phone}, ${s.contact.email}</td></tr>
</table></td></tr></table></body></html>`;
}

const btn = (href: string, label: string) =>
  `<a href="${href}" style="display:inline-block;background:#171512;color:#F7F4EF;text-decoration:none;padding:14px 28px;font-size:12px;letter-spacing:3px;text-transform:uppercase">${label}</a>`;

type OrderForEmail = {
  orderNumber: string;
  accessToken: string;
  fullName: string;
  email: string;
  phone: string;
  total: number;
  subtotal: number;
  discountTotal: number;
  deliveryFee: number;
  giftWrapFee: number;
  deliveryMethod: string;
  deliveryEta: string | null;
  county: string;
  town: string;
  area: string;
  addressLine: string;
  isGift: boolean;
  recipientName: string | null;
  items: { productName: string; variantLabel: string; quantity: number; lineTotal: number }[];
  receipt?: string | null;
};

export async function sendOrderConfirmation(o: OrderForEmail) {
  const rows = o.items
    .map((i) => `<tr><td style="padding:10px 0;border-bottom:1px solid #F2EEE7">${i.productName}<br><span style="color:#7D7264;font-size:12px">${i.variantLabel} × ${i.quantity}</span></td><td align="right" style="border-bottom:1px solid #F2EEE7">${formatKES(i.lineTotal)}</td></tr>`)
    .join("");
  const line = (l: string, v: string) => `<tr><td style="padding:4px 0;color:#7D7264">${l}</td><td align="right">${v}</td></tr>`;
  const html = await layout(
    `Thank you, ${o.fullName.split(" ")[0]}.<br>Your order is confirmed.`,
    `<p>We have received your M-Pesa payment and are preparing order <b>${o.orderNumber}</b> with care.</p>
<table width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0;font-size:14px">${rows}
${line("Subtotal", formatKES(o.subtotal))}${o.discountTotal ? line("Discount", "−" + formatKES(o.discountTotal)) : ""}
${line(o.deliveryMethod, o.deliveryFee ? formatKES(o.deliveryFee) : "Complimentary")}${o.giftWrapFee ? line("Gift wrapping", formatKES(o.giftWrapFee)) : ""}
<tr><td style="padding:12px 0;font-weight:bold;border-top:1px solid #171512">Total paid</td><td align="right" style="font-weight:bold;border-top:1px solid #171512">${formatKES(o.total)}</td></tr></table>
${o.receipt ? `<p>M-Pesa reference: <b>${o.receipt}</b></p>` : ""}
<p><b>Delivering to</b><br>${o.isGift && o.recipientName ? o.recipientName + "<br>" : ""}${o.addressLine}, ${o.area}<br>${o.town}, ${o.county}<br><span style="color:#7D7264">${o.deliveryEta ?? ""}</span></p>
<p style="margin-top:32px">${btn(`${appUrl()}/order/${o.orderNumber}?t=${o.accessToken}`, "View your order")}</p>`,
  );
  await sendEmail(o.email, `Order ${o.orderNumber} confirmed`, html, "order_confirmation");
  await sendSms(o.phone, `${(await getSettings()).brand.name}: Thank you! Order ${o.orderNumber} is confirmed. Paid ${formatKES(o.total)}${o.receipt ? ` (M-Pesa ${o.receipt})` : ""}. Track: ${appUrl()}/track-order`, "order_confirmation");
}

export async function sendStatusUpdate(o: { orderNumber: string; accessToken: string; email: string; phone: string; fullName: string; courierName?: string | null; riderPhone?: string | null; trackingRef?: string | null }, status: string) {
  const copy: Record<string, [string, string]> = {
    processing: ["Your order is being prepared", "Our team is preparing and wrapping your fragrances."],
    dispatched: ["Your order is on its way", "Your order has left our atelier."],
    delivered: ["Your order has been delivered", "We hope it brings you joy. We'd love to hear what you think, you can leave a review from your account."],
    cancelled: ["Your order has been cancelled", "If a payment was made, our team will contact you about your refund."],
    refunded: ["Your refund has been processed", "Your refund has been sent to your M-Pesa number."],
  };
  const c = copy[status];
  if (!c) return;
  const courier = status === "dispatched" && (o.courierName || o.riderPhone || o.trackingRef)
    ? `<p>${o.courierName ? `Courier: <b>${o.courierName}</b><br>` : ""}${o.riderPhone ? `Rider: <b>${o.riderPhone}</b><br>` : ""}${o.trackingRef ? `Tracking reference: <b>${o.trackingRef}</b>` : ""}</p>`
    : "";
  const html = await layout(c[0], `<p>Order <b>${o.orderNumber}</b>. ${c[1]}</p>${courier}<p style="margin-top:28px">${btn(`${appUrl()}/order/${o.orderNumber}?t=${o.accessToken}`, "View order")}</p>`);
  await sendEmail(o.email, `${c[0]}, ${o.orderNumber}`, html, `status_${status}`);
  await sendSms(o.phone, `${(await getSettings()).brand.name}: ${c[0]} (${o.orderNumber}).${o.riderPhone && status === "dispatched" ? ` Rider: ${o.riderPhone}.` : ""}`, `status_${status}`);
}

export async function sendPasswordReset(email: string, name: string, token: string) {
  const html = await layout(
    "Reset your password",
    `<p>Hello ${name.split(" ")[0]}, we received a request to reset your password. This link is valid for one hour.</p><p style="margin:28px 0">${btn(`${appUrl()}/account/reset?token=${token}`, "Choose a new password")}</p><p style="color:#7D7264">If you didn't request this, you can safely ignore this email.</p>`,
  );
  await sendEmail(email, "Reset your password", html, "password_reset");
}

export async function sendAbandonedCart(to: { email?: string | null; phone?: string | null; name?: string | null }, items: { name: string; label: string }[]) {
  const s = await getSettings();
  const list = items.map((i) => `<li>${i.name}, ${i.label}</li>`).join("");
  if (to.email) {
    const html = await layout(
      `${to.name ? to.name.split(" ")[0] + ", y" : "Y"}our selection is waiting`,
      `<p>You left these fragrances in your bag. We've kept them aside for you, while stock lasts:</p><ul>${list}</ul><p style="margin-top:28px">${btn(`${appUrl()}/cart`, "Return to your bag")}</p><p style="color:#7D7264;font-size:12px">You're receiving this because you agreed to reminders at checkout.</p>`,
    );
    await sendEmail(to.email, "Your selection is waiting", html, "abandoned_cart");
  }
  if (to.phone) await sendSms(to.phone, `${s.brand.name}: your fragrances are still in your bag. Complete your order: ${appUrl()}/cart`, "abandoned_cart");
}

export async function sendLowStockAlert(items: { name: string; label: string; sku: string; stock: number }[]) {
  const s = await getSettings();
  const to = s.checkout.lowStockEmail || process.env.ADMIN_ALERT_EMAIL;
  if (!to || !items.length) return;
  const html = await layout(
    "Low stock alert",
    `<p>The following items have reached their low-stock threshold:</p><ul>${items.map((i) => `<li>${i.name} ${i.label} (${i.sku}), <b>${i.stock}</b> left</li>`).join("")}</ul><p>${btn(`${appUrl()}/admin/inventory?filter=low`, "Open inventory")}</p>`,
  );
  await sendEmail(to, "Low stock alert", html, "low_stock");
}
