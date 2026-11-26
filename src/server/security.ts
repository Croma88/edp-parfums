import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";

export function sha256(input: string) {
  return createHash("sha256").update(input).digest("hex");
}

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}

export function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown").slice(0, 64);
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/**
 * Same-origin check for JSON route handlers (server actions have their own built-in check).
 * Blocks cross-site form/fetch posts that would ride on the session cookie.
 */
export function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return; // non-browser clients (curl, server-to-server) don't send Origin and can't carry our SameSite cookie cross-site
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    if (new URL(origin).host !== host) throw new HttpError(403, "Cross-origin request blocked");
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(403, "Invalid origin");
  }
}

/**
 * Fixed-window rate limiter backed by Postgres, so limits hold across serverless instances.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  try {
    const res = await db.execute<{ count: number }>(sql`
      insert into rate_limits (key, count, reset_at)
      values (${key}, 1, now() + make_interval(secs => ${windowSeconds}))
      on conflict (key) do update set
        count = case when rate_limits.reset_at < now() then 1 else rate_limits.count + 1 end,
        reset_at = case when rate_limits.reset_at < now() then now() + make_interval(secs => ${windowSeconds}) else rate_limits.reset_at end
      returning count
    `);
    const count = Number(res.rows[0]?.count ?? 0);
    if (count > limit) throw new HttpError(429, "Too many requests. Please wait a moment and try again.");
  } catch (e) {
    if (e instanceof HttpError) throw e;
    // DB unavailable — skip rate limiting rather than blocking all requests
  }
}

export async function audit(
  actor: { id: string; email: string } | null,
  action: string,
  entity: string,
  entityId?: string | null,
  details?: Record<string, unknown>,
) {
  try {
    await db.insert(auditLogs).values({
      userId: actor?.id ?? null,
      userEmail: actor?.email ?? null,
      action,
      entity,
      entityId: entityId ?? null,
      details: details ?? null,
      ip: await clientIp().catch(() => null),
    });
  } catch (e) {
    console.error("audit log failed", e);
  }
}

export function jsonError(e: unknown) {
  if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
  if (e && typeof e === "object" && "issues" in e) {
    const issues = (e as { issues: { message: string; path: (string | number)[] }[] }).issues;
    return Response.json({ error: issues[0]?.message ?? "Invalid input", issues }, { status: 400 });
  }
  console.error(e);
  return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}
