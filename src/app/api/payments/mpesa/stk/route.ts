import { z } from "zod";
import { getCurrentUser } from "@/server/auth";
import { initiateMpesaPayment } from "@/server/orders";
import { assertSameOrigin, clientIp, jsonError, rateLimit } from "@/server/security";

export const dynamic = "force-dynamic";

const schema = z.object({ orderId: z.string().uuid(), token: z.string().min(10).max(64), phone: z.string().min(9).max(20) });

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const body = schema.parse(await req.json());
    await rateLimit(`stk:${await clientIp()}`, 10, 300);
    await rateLimit(`stk-order:${body.orderId}`, 5, 600);
    return Response.json(await initiateMpesaPayment(body.orderId, body.token, body.phone, await getCurrentUser()));
  } catch (e) {
    return jsonError(e);
  }
}
