import { z } from "zod";
import { db } from "@/db";
import { contactMessages } from "@/db/schema";
import { assertSameOrigin, clientIp, jsonError, rateLimit } from "@/server/security";

const schema = z.object({
  name: z.string().trim().min(2, "Please tell us your name.").max(120),
  email: z.string().trim().email("Please enter a valid email address."),
  phone: z.string().trim().max(30).optional(),
  message: z.string().trim().min(5, "Please write a short message.").max(4000),
});

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    await rateLimit(`contact:${await clientIp()}`, 5, 600);
    await db.insert(contactMessages).values(schema.parse(await req.json()));
    return Response.json({ ok: true });
  } catch (e) {
    return jsonError(e);
  }
}
