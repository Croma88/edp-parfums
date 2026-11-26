import { z } from "zod";
import { getCart, setCoupon } from "@/server/cart";
import { freeDeliveryThreshold } from "@/server/delivery";
import { assertSameOrigin, clientIp, jsonError, rateLimit } from "@/server/security";

export const dynamic = "force-dynamic";

const schema = z.object({ code: z.string().trim().min(2, "Enter a code").max(40) });

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    await rateLimit(`coupon:${await clientIp()}`, 15, 300); // slow down code guessing
    const { code } = schema.parse(await req.json());
    await setCoupon(code);
    const cart = await getCart();
    if (cart.couponError) {
      await setCoupon(null);
      return Response.json({ error: cart.couponError }, { status: 400 });
    }
    return Response.json({ ...cart, freeDeliveryThreshold: await freeDeliveryThreshold() });
  } catch (e) {
    return jsonError(e);
  }
}

export async function DELETE(req: Request) {
  try {
    assertSameOrigin(req);
    await setCoupon(null);
    return Response.json({ ...(await getCart()), freeDeliveryThreshold: await freeDeliveryThreshold() });
  } catch (e) {
    return jsonError(e);
  }
}
