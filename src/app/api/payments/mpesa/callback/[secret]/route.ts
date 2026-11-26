import { z } from "zod";
import { handleStkCallback } from "@/server/orders";
import { clientIp, safeEqual } from "@/server/security";

export const dynamic = "force-dynamic";

/*
 * Safaricom posts the STK Push result here. Protections:
 *  - unguessable secret path segment (MPESA_CALLBACK_SECRET), compared in constant time
 *  - optional source-IP allowlist (MPESA_ALLOWED_IPS, comma separated)
 *  - strict schema validation; the order is only marked paid after the amount matches and
 *    the CheckoutRequestID belongs to a payment we initiated; processing is idempotent.
 */

const schema = z.object({
  Body: z.object({
    stkCallback: z.object({
      MerchantRequestID: z.string(),
      CheckoutRequestID: z.string(),
      ResultCode: z.coerce.number(),
      ResultDesc: z.string(),
      CallbackMetadata: z.object({ Item: z.array(z.object({ Name: z.string(), Value: z.union([z.string(), z.number()]).optional() })) }).optional(),
    }),
  }),
});

const ack = () => Response.json({ ResultCode: 0, ResultDesc: "Accepted" });

export async function POST(req: Request, { params }: { params: Promise<{ secret: string }> }) {
  const { secret } = await params;
  const expected = process.env.MPESA_CALLBACK_SECRET;
  if (!expected || !safeEqual(secret, expected)) return new Response("Not found", { status: 404 });

  const allow = process.env.MPESA_ALLOWED_IPS?.split(",").map((s) => s.trim()).filter(Boolean);
  if (allow?.length) {
    const ip = await clientIp();
    if (!allow.includes(ip)) {
      console.warn("M-Pesa callback from non-allowlisted IP", ip);
      return new Response("Forbidden", { status: 403 });
    }
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ResultCode: 1, ResultDesc: "Invalid JSON" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    console.warn("Malformed M-Pesa callback", JSON.stringify(body).slice(0, 500));
    return Response.json({ ResultCode: 1, ResultDesc: "Malformed" }, { status: 400 });
  }
  try {
    await handleStkCallback(parsed.data.Body.stkCallback);
  } catch (e) {
    console.error("Callback processing error", e);
    // returning non-2xx lets Safaricom retry; reconciliation via STK Query also covers this
    return Response.json({ ResultCode: 1, ResultDesc: "Processing error" }, { status: 500 });
  }
  return ack();
}
