import { loadCatalog } from "@/server/catalog";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get("slug") ?? "";
  const p = (await loadCatalog()).find((x) => x.slug === slug);
  if (!p) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ product: p });
}
