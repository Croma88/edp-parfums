import "server-only";
import { cookies } from "next/headers";
import { randomToken } from "./security";

export const VISITOR_COOKIE = "amani_vid";

export async function getVisitorId(create = false) {
  const jar = await cookies();
  const v = jar.get(VISITOR_COOKIE)?.value;
  if (v && /^[A-Za-z0-9_-]{16,64}$/.test(v)) return v;
  if (!create) return null;
  const id = randomToken(18);
  jar.set(VISITOR_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return id;
}
