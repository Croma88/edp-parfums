import { loadCatalog, matchesSearch } from "@/server/catalog";
import { sbLoadCatalog } from "@/server/sb-catalog";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim().slice(0, 80) ?? "";
  if (q.length < 2) return Response.json({ results: [] });
  let all;
  try {
    all = await loadCatalog();
  } catch {
    all = await sbLoadCatalog();
  }
  const results = all
    .filter((p) => matchesSearch(p, q))
    .slice(0, 6)
    .map((p) => ({ slug: p.slug, name: p.name, brand: p.brand, concentration: p.concentration, image: p.image, price: p.from?.price ?? 0 }));
  return Response.json({ results });
}
