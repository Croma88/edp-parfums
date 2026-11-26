import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { subscribers } from "@/db/schema";
import { assertSameOrigin, clientIp, jsonError, rateLimit } from "@/server/security";

const schema = z.object({ email: z.string().trim().toLowerCase().email("Please enter a valid email address."), source: z.string().max(40).optional() });

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    await rateLimit(`newsletter:${await clientIp()}`, 8, 600);
    const { email, source } = schema.parse(await req.json());
    await db.execute(sql`
      insert into ${subscribers} (email, source) values (${email}, ${source ?? "website"})
      on conflict (lower(email)) do update set unsubscribed_at = null`);
    return Response.json({ ok: true });
  } catch (e) {
    return jsonError(e);
  }
}
