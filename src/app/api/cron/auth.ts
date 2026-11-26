import { safeEqual } from "@/server/security";

export function cronAuthorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const h = req.headers.get("authorization") ?? "";
  return safeEqual(h, `Bearer ${secret}`);
}
