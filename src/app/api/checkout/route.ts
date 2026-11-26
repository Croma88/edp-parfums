import { z } from "zod";
import { KENYA_COUNTIES } from "@/lib/utils";
import { getCurrentUser } from "@/server/auth";
import { createOrder } from "@/server/orders";
import { assertSameOrigin, clientIp, jsonError, rateLimit } from "@/server/security";

export const dynamic = "force-dynamic";

const schema = z
  .object({
    fullName: z.string().trim().min(2, "Please enter your full name.").max(120),
    email: z.string().trim().email("Please enter a valid email address."),
    phone: z.string().trim().min(9, "Please enter your mobile number.").max(20),
    county: z.enum(KENYA_COUNTIES, { message: "Please choose your county." }),
    town: z.string().trim().min(2, "Please enter your town.").max(80),
    area: z.string().trim().min(2, "Please enter your estate or area.").max(120),
    addressLine: z.string().trim().min(3, "Please enter your street, building or house.").max(200),
    instructions: z.string().trim().max(400).optional(),
    deliveryRateId: z.string().uuid("Please choose a delivery option."),
    isGift: z.boolean().optional(),
    giftWrap: z.boolean().optional(),
    giftMessage: z.string().trim().max(400).optional(),
    recipientName: z.string().trim().max(120).optional(),
    recipientPhone: z.string().trim().max(20).optional(),
    marketingConsent: z.boolean().optional(),
    reminderConsent: z.boolean().optional(),
  })
  .refine((d) => !d.isGift || (d.recipientName && d.recipientName.length >= 2), { message: "Please enter the recipient's name.", path: ["recipientName"] });

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    await rateLimit(`checkout:${await clientIp()}`, 20, 600);
    const input = schema.parse(await req.json());
    const order = await createOrder(input, await getCurrentUser());
    return Response.json({ orderId: order.id, orderNumber: order.orderNumber, token: order.accessToken, total: order.total, phone: order.phone });
  } catch (e) {
    return jsonError(e);
  }
}
