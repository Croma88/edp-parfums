import type { MetadataRoute } from "next";
import { getAllCategories, loadCatalog } from "@/server/catalog";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const [products, cats] = await Promise.all([loadCatalog(), getAllCategories()]);
  const statics = ["", "/shop", "/collections", "/fragrance-finder", "/about", "/contact", "/track-order", "/pages/shipping", "/pages/returns", "/pages/faq", "/shop?gender=men", "/shop?gender=women", "/shop?gender=unisex"];
  return [
    ...statics.map((p) => ({ url: `${base}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7 })),
    ...cats.map((c) => ({ url: `${base}/collections/${c.slug}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...products.map((p) => ({ url: `${base}/products/${p.slug}`, changeFrequency: "weekly" as const, priority: 0.8, images: p.image ? [p.image.startsWith("http") ? p.image : `${base}${p.image}`] : undefined })),
  ];
}
