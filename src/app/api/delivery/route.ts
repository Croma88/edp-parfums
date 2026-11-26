import { getCart } from "@/server/cart";
import { getRatesForCounty } from "@/server/delivery";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const county = new URL(req.url).searchParams.get("county") ?? "";
  if (!county) return Response.json({ rates: [] });
  const cart = await getCart();
  return Response.json({ rates: await getRatesForCounty(county, cart.total) });
}
