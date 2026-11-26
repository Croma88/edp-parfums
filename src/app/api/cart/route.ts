import { z } from "zod";
import { addToCart, getCart, setLineQuantity } from "@/server/cart";
import { freeDeliveryThreshold } from "@/server/delivery";
import { assertSameOrigin, clientIp, jsonError, rateLimit } from "@/server/security";

export const dynamic = "force-dynamic";

async function payload() {
  const [cart, threshold] = await Promise.all([getCart(), freeDeliveryThreshold()]);
  return { ...cart, freeDeliveryThreshold: threshold };
}

export async function GET() {
  try {
    return Response.json(await payload());
  } catch (e) {
    return jsonError(e);
  }
}

const addSchema = z.object({ variantId: z.string().uuid(), quantity: z.number().int().min(1).max(10).default(1) });

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    await rateLimit(`cart:${await clientIp()}`, 120, 60);
    const body = addSchema.parse(await req.json());
    await addToCart(body.variantId, body.quantity);
    return Response.json(await payload());
  } catch (e) {
    return jsonError(e);
  }
}

const patchSchema = z.object({ lineId: z.string().uuid(), quantity: z.number().int().min(0).max(10) });

export async function PATCH(req: Request) {
  try {
    assertSameOrigin(req);
    const body = patchSchema.parse(await req.json());
    await setLineQuantity(body.lineId, body.quantity);
    return Response.json(await payload());
  } catch (e) {
    return jsonError(e);
  }
}
