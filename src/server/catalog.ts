import "server-only";
import { cache } from "react";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  brands,
  categories,
  productCategories,
  productImages,
  products,
  productVariants,
  reviews,
} from "@/db/schema";
import { getLivePromotions, priceVariant, type DisplayPrice } from "./pricing";
import { sbLoadCatalog, sbGetHomeCategories, sbGetAllCategories, sbGetProductBySlug } from "./sb-catalog";

export type VariantView = {
  id: string;
  label: string;
  sizeMl: number | null;
  sku: string;
  stock: number;
  inStock: boolean;
  lowStock: boolean;
} & DisplayPrice;

export type ProductCardData = {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  brandSlug: string | null;
  tagline: string | null;
  gender: "men" | "women" | "unisex";
  concentration: string;
  family: string;
  occasions: string[];
  topNotes: string[];
  heartNotes: string[];
  baseNotes: string[];
  longevity: number;
  sillage: number;
  tags: string[];
  image: string | null;
  imageAlt: string | null;
  hoverImage: string | null;
  rating: number;
  ratingCount: number;
  soldCount: number;
  isNewArrival: boolean;
  isBestseller: boolean;
  isFeatured: boolean;
  createdAt: Date;
  categoryIds: string[];
  categorySlugs: string[];
  variants: VariantView[];
  /** cheapest in-stock variant (or cheapest overall) */
  from: VariantView | null;
  inStock: boolean;
};

/** Loads the whole active catalogue once per request, fully priced. */
export const loadCatalog = cache(async (): Promise<ProductCardData[]> => {
  try {
    const [prods, imgs, vars, cats, promos] = await Promise.all([
      db
        .select({ p: products, brandName: brands.name, brandSlug: brands.slug })
        .from(products)
        .leftJoin(brands, eq(brands.id, products.brandId))
        .where(eq(products.isActive, true)),
      db.select().from(productImages).orderBy(asc(productImages.sortOrder), asc(productImages.createdAt)),
      db
        .select()
        .from(productVariants)
        .where(eq(productVariants.isActive, true))
        .orderBy(asc(productVariants.sortOrder), asc(productVariants.price)),
      db
        .select({ productId: productCategories.productId, categoryId: categories.id, slug: categories.slug })
        .from(productCategories)
        .innerJoin(categories, eq(categories.id, productCategories.categoryId)),
      getLivePromotions(),
    ]);

    const imgBy = groupBy(imgs, (i) => i.productId);
    const varBy = groupBy(vars, (v) => v.productId);
    const catBy = groupBy(cats, (c) => c.productId);
    const now = new Date();

    return prods
      .map(({ p, brandName, brandSlug }) => {
        const categoryIds = (catBy.get(p.id) ?? []).map((c) => c.categoryId);
        const variants: VariantView[] = (varBy.get(p.id) ?? []).map((v) => ({
          id: v.id,
          label: v.label,
          sizeMl: v.sizeMl,
          sku: v.sku,
          stock: v.stock,
          inStock: v.stock > 0,
          lowStock: v.stock > 0 && v.stock <= v.lowStockThreshold,
          ...priceVariant(v, p.id, categoryIds, promos, now),
        }));
        const inStockVars = variants.filter((v) => v.inStock);
        const pool = inStockVars.length ? inStockVars : variants;
        const from = pool.reduce<VariantView | null>((m, v) => (!m || v.price < m.price ? v : m), null);
        const pi = imgBy.get(p.id) ?? [];
        return {
          id: p.id,
          slug: p.slug,
          name: p.name,
          brand: brandName,
          brandSlug,
          tagline: p.tagline,
          gender: p.gender,
          concentration: p.concentration,
          family: p.family,
          occasions: p.occasions,
          topNotes: p.topNotes,
          heartNotes: p.heartNotes,
          baseNotes: p.baseNotes,
          longevity: p.longevity,
          sillage: p.sillage,
          tags: p.tags,
          image: pi[0]?.url ?? null,
          imageAlt: pi[0]?.alt ?? p.name,
          hoverImage: pi[1]?.url ?? null,
          rating: Number(p.ratingAvg),
          ratingCount: p.ratingCount,
          soldCount: p.soldCount,
          isNewArrival: p.isNewArrival,
          isBestseller: p.isBestseller,
          isFeatured: p.isFeatured,
          createdAt: p.createdAt,
          categoryIds,
          categorySlugs: (catBy.get(p.id) ?? []).map((c) => c.slug),
          variants,
          from,
          inStock: inStockVars.length > 0,
        } satisfies ProductCardData;
      })
      .filter((p) => p.variants.length > 0);
  } catch {
    return await sbLoadCatalog();
  }
});

function groupBy<T>(arr: T[], key: (t: T) => string) {
  const m = new Map<string, T[]>();
  for (const x of arr) {
    const k = key(x);
    const list = m.get(k);
    if (list) list.push(x);
    else m.set(k, [x]);
  }
  return m;
}

export type CatalogQuery = {
  q?: string;
  gender?: string[];
  category?: string;
  brand?: string[];
  concentration?: string[];
  family?: string[];
  occasion?: string[];
  min?: number;
  max?: number;
  availability?: "in" | "all";
  sort?: "featured" | "newest" | "bestselling" | "price-asc" | "price-desc" | "rating";
  page?: number;
  perPage?: number;
};

export function matchesSearch(p: ProductCardData, q: string) {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = [p.name, p.brand, p.family, p.concentration, p.tagline, ...p.topNotes, ...p.heartNotes, ...p.baseNotes, ...p.tags, ...p.occasions]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return terms.every((t) => hay.includes(t));
}

export async function queryCatalog(q: CatalogQuery) {
  const all = await loadCatalog();
  let list = all;
  if (q.q) list = list.filter((p) => matchesSearch(p, q.q!));
  if (q.gender?.length) list = list.filter((p) => q.gender!.includes(p.gender));
  if (q.category) list = list.filter((p) => p.categorySlugs.includes(q.category!));
  if (q.brand?.length) list = list.filter((p) => p.brandSlug && q.brand!.includes(p.brandSlug));
  if (q.concentration?.length) list = list.filter((p) => q.concentration!.includes(p.concentration));
  if (q.family?.length) list = list.filter((p) => q.family!.includes(p.family));
  if (q.occasion?.length) list = list.filter((p) => p.occasions.some((o) => q.occasion!.includes(o)));
  if (q.availability === "in") list = list.filter((p) => p.inStock);
  if (q.min != null) list = list.filter((p) => (p.from?.price ?? 0) >= q.min!);
  if (q.max != null) list = list.filter((p) => (p.from?.price ?? 0) <= q.max!);

  const sorted = [...list];
  switch (q.sort) {
    case "newest":
      sorted.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      break;
    case "bestselling":
      sorted.sort((a, b) => b.soldCount - a.soldCount || Number(b.isBestseller) - Number(a.isBestseller));
      break;
    case "price-asc":
      sorted.sort((a, b) => (a.from?.price ?? 0) - (b.from?.price ?? 0));
      break;
    case "price-desc":
      sorted.sort((a, b) => (b.from?.price ?? 0) - (a.from?.price ?? 0));
      break;
    case "rating":
      sorted.sort((a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount);
      break;
    default:
      sorted.sort(
        (a, b) =>
          Number(b.inStock) - Number(a.inStock) ||
          Number(b.isFeatured) - Number(a.isFeatured) ||
          Number(b.isBestseller) - Number(a.isBestseller) ||
          b.soldCount - a.soldCount,
      );
  }

  const perPage = q.perPage ?? 12;
  const page = Math.max(1, q.page ?? 1);
  const total = sorted.length;
  const prices = all.map((p) => p.from?.price ?? 0);
  return {
    items: sorted.slice((page - 1) * perPage, page * perPage),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / perPage)),
    priceBounds: { min: Math.min(...prices, 0), max: Math.max(...prices, 0) },
  };
}

export async function getFacets() {
  try {
    const all = await loadCatalog();
    const count = <T extends string>(vals: T[]) => {
      const m = new Map<T, number>();
      vals.forEach((v) => m.set(v, (m.get(v) ?? 0) + 1));
      return m;
    };
    const brandCounts = count(all.map((p) => p.brandSlug ?? "").filter(Boolean));
    let brandRows: { slug: string; name: string }[] = [];
    try {
      brandRows = await db.select({ slug: brands.slug, name: brands.name }).from(brands).orderBy(asc(brands.name));
    } catch {
      const seen = new Map<string, string>();
      for (const p of all) if (p.brandSlug && p.brand && !seen.has(p.brandSlug)) seen.set(p.brandSlug, p.brand);
      brandRows = [...seen].map(([slug, name]) => ({ slug, name }));
    }
    return {
      brands: brandRows.filter((b) => brandCounts.has(b.slug)).map((b) => ({ value: b.slug, label: b.name, count: brandCounts.get(b.slug)! })),
      concentrations: [...count(all.map((p) => p.concentration))].map(([value, count]) => ({ value, label: value, count })),
      families: [...count(all.map((p) => p.family))].sort().map(([value, count]) => ({ value, label: value, count })),
      occasions: [...count(all.flatMap((p) => p.occasions))].map(([value, count]) => ({ value, label: value, count })),
    };
  } catch {
    return { brands: [], concentrations: [], families: [], occasions: [] };
  }
}

export async function getProductBySlug(slug: string) {
  try {
    const all = await loadCatalog();
    const card = all.find((p) => p.slug === slug);
    if (!card) return null;
    const [full, images, cats, revs] = await Promise.all([
      db.query.products.findFirst({ where: eq(products.id, card.id) }),
      db.select().from(productImages).where(eq(productImages.productId, card.id)).orderBy(asc(productImages.sortOrder)),
      card.categoryIds.length ? db.select().from(categories).where(inArray(categories.id, card.categoryIds)) : Promise.resolve([]),
      db
        .select()
        .from(reviews)
        .where(and(eq(reviews.productId, card.id), eq(reviews.status, "approved")))
        .orderBy(desc(reviews.createdAt))
        .limit(30),
    ]);
    const related = all
      .filter((p) => p.id !== card.id)
      .map((p) => ({
        p,
        score:
          (p.family === card.family ? 3 : 0) +
          (p.gender === card.gender || p.gender === "unisex" ? 1 : 0) +
          p.categoryIds.filter((c) => card.categoryIds.includes(c)).length +
          [...p.topNotes, ...p.heartNotes, ...p.baseNotes].filter((n) => [...card.topNotes, ...card.heartNotes, ...card.baseNotes].includes(n)).length,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((x) => x.p);
    return { card, product: full!, images, categories: cats, reviews: revs, related };
  } catch {
    return await sbGetProductBySlug(slug);
  }
}

export async function getHomeCategories() {
  try {
    return await db
      .select()
      .from(categories)
      .where(and(eq(categories.isActive, true), eq(categories.showOnHome, true)))
      .orderBy(asc(categories.sortOrder));
  } catch {
    return await sbGetHomeCategories();
  }
}

export async function getAllCategories() {
  try {
    return await db.select().from(categories).where(eq(categories.isActive, true)).orderBy(asc(categories.sortOrder));
  } catch {
    return await sbGetAllCategories();
  }
}

export function categoryHref(c: { slug: string; href: string | null }) {
  return c.href || `/collections/${c.slug}`;
}
