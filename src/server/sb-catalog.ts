import "server-only";
import { supabase } from "@/db/supabase";
import { DEFAULT_SETTINGS, type SettingKey, type SiteSettings } from "./settings-defaults";
import { priceVariant, type DisplayPrice, type Promotion } from "./pricing";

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
  from: VariantView | null;
  inStock: boolean;
};

type RawProduct = {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  description: string;
  gender: string;
  concentration: string;
  family: string;
  top_notes: string[] | null;
  heart_notes: string[] | null;
  base_notes: string[] | null;
  longevity: number;
  sillage: number;
  occasions: string[] | null;
  seasons: string[] | null;
  tags: string[] | null;
  is_featured: boolean;
  is_bestseller: boolean;
  is_new_arrival: boolean;
  is_active: boolean;
  rating_avg: string;
  rating_count: number;
  sold_count: number;
  created_at: string;
  brand_id: string | null;
  meta_title: string | null;
  meta_description: string | null;
};

type RawBrand = { id: string; name: string; slug: string };
type RawImage = { product_id: string; url: string; alt: string | null; sort_order: number };
type RawVariant = {
  id: string;
  product_id: string;
  label: string;
  size_ml: number | null;
  sku: string;
  price: number;
  compare_at_price: number | null;
  sale_price: number | null;
  sale_starts_at: string | null;
  sale_ends_at: string | null;
  stock: number;
  low_stock_threshold: number;
  is_active: boolean;
  sort_order: number;
};
type RawCategory = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  href: string | null;
  sort_order: number;
  show_on_home: boolean;
  is_collection: boolean;
  is_active: boolean;
};
type RawProductCategory = { product_id: string; category_id: string };
type RawPromotion = {
  id: string;
  name: string;
  code: string | null;
  type: string;
  value: number;
  scope: string;
  product_ids: string[] | null;
  category_ids: string[] | null;
  min_subtotal: number;
  max_discount: number | null;
  usage_limit: number | null;
  usage_count: number;
  per_customer_limit: number | null;
  first_order_only: boolean;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  show_badge: boolean;
  badge_label: string | null;
};
type RawReview = {
  id: string;
  product_id: string;
  author_name: string;
  author_location: string | null;
  avatar: string | null;
  rating: number;
  title: string | null;
  body: string;
  status: string;
  is_featured: boolean;
  is_verified: boolean;
  created_at: string;
};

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

function mapPromo(r: RawPromotion): Promotion {
  return {
    id: r.id,
    name: r.name,
    description: null,
    code: r.code,
    type: r.type as Promotion["type"],
    value: r.value,
    scope: r.scope as Promotion["scope"],
    productIds: r.product_ids ?? [],
    categoryIds: r.category_ids ?? [],
    minSubtotal: r.min_subtotal,
    maxDiscount: r.max_discount,
    usageLimit: r.usage_limit,
    usageCount: r.usage_count,
    perCustomerLimit: r.per_customer_limit,
    firstOrderOnly: r.first_order_only,
    startsAt: r.starts_at ? new Date(r.starts_at) : null,
    endsAt: r.ends_at ? new Date(r.ends_at) : null,
    isActive: r.is_active,
    showBadge: r.show_badge,
    badgeLabel: r.badge_label,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

export async function sbLoadCatalog(): Promise<ProductCardData[]> {
  if (!supabase) return [];
  const [prodsRes, brandsRes, imgsRes, varsRes, catsRes, promosRes] = await Promise.all([
    supabase.from("products").select("*").eq("is_active", true),
    supabase.from("brands").select("*"),
    supabase.from("product_images").select("*").order("sort_order").order("created_at"),
    supabase.from("product_variants").select("*").eq("is_active", true).order("sort_order").order("price"),
    supabase.from("product_categories").select("product_id, category_id"),
    supabase.from("promotions").select("*").eq("is_active", true),
  ]);

  const prods = prodsRes.data as RawProduct[] | null;
  if (!prods) return [];

  const brandMap = new Map((brandsRes.data as RawBrand[] | null)?.map((b) => [b.id, b]) ?? []);
  const imgBy = groupBy((imgsRes.data as RawImage[] | null) ?? [], (i) => i.product_id);
  const varBy = groupBy((varsRes.data as RawVariant[] | null) ?? [], (v) => v.product_id);
  const prodCats = (catsRes.data as RawProductCategory[] | null) ?? [];
  const catBy = groupBy(prodCats, (c) => c.product_id);

  const catIds = new Set(prodCats.map((c) => c.category_id));
  const catRowsRes = catIds.size
    ? await supabase.from("categories").select("*").in("id", [...catIds])
    : { data: [] as RawCategory[] | null };
  const catMap = new Map((catRowsRes.data as RawCategory[] | null)?.map((c) => [c.id, c]) ?? []);

  const promos = ((promosRes.data as RawPromotion[] | null) ?? []).map(mapPromo);
  const now = new Date();

  return prods
    .map((p): ProductCardData => {
      const brand = p.brand_id ? brandMap.get(p.brand_id) : null;
      const categoryIds = (catBy.get(p.id) ?? []).map((c) => c.category_id);
      const variants: VariantView[] = (varBy.get(p.id) ?? []).map((v) => ({
        id: v.id,
        label: v.label,
        sizeMl: v.size_ml,
        sku: v.sku,
        stock: v.stock,
        inStock: v.stock > 0,
        lowStock: v.stock > 0 && v.stock <= v.low_stock_threshold,
        ...priceVariant(
          {
            price: v.price,
            compareAtPrice: v.compare_at_price,
            salePrice: v.sale_price,
            saleStartsAt: v.sale_starts_at ? new Date(v.sale_starts_at) : null,
            saleEndsAt: v.sale_ends_at ? new Date(v.sale_ends_at) : null,
          },
          p.id,
          categoryIds,
          promos,
          now,
        ),
      }));
      const inStockVars = variants.filter((v) => v.inStock);
      const pool = inStockVars.length ? inStockVars : variants;
      const from = pool.reduce<VariantView | null>((m, v) => (!m || v.price < m.price ? v : m), null);
      const pi = imgBy.get(p.id) ?? [];
      return {
        id: p.id,
        slug: p.slug,
        name: p.name,
        brand: brand?.name ?? null,
        brandSlug: brand?.slug ?? null,
        tagline: p.tagline,
        gender: p.gender as ProductCardData["gender"],
        concentration: p.concentration,
        family: p.family,
        occasions: p.occasions ?? [],
        topNotes: p.top_notes ?? [],
        heartNotes: p.heart_notes ?? [],
        baseNotes: p.base_notes ?? [],
        longevity: p.longevity,
        sillage: p.sillage,
        tags: p.tags ?? [],
        image: pi[0]?.url ?? null,
        imageAlt: pi[0]?.alt ?? p.name,
        hoverImage: pi[1]?.url ?? null,
        rating: Number(p.rating_avg),
        ratingCount: p.rating_count,
        soldCount: p.sold_count,
        isNewArrival: p.is_new_arrival,
        isBestseller: p.is_bestseller,
        isFeatured: p.is_featured,
        createdAt: new Date(p.created_at),
        categoryIds,
        categorySlugs: categoryIds.map((id) => catMap.get(id)?.slug ?? "").filter(Boolean),
        variants,
        from,
        inStock: inStockVars.length > 0,
      };
    })
    .filter((p) => p.variants.length > 0);
}

export async function sbGetSettings(): Promise<SiteSettings> {
  if (!supabase) return { ...DEFAULT_SETTINGS } as SiteSettings;
  const { data } = await supabase.from("site_settings").select("*");
  const out = { ...DEFAULT_SETTINGS } as SiteSettings;
  for (const r of (data as { key: string; value: unknown }[] | null) ?? []) {
    const key = r.key as SettingKey;
    if (key in DEFAULT_SETTINGS) {
      (out as Record<string, unknown>)[key] = r.value ?? DEFAULT_SETTINGS[key];
    }
  }
  return out;
}

export async function sbGetHomeCategories(): Promise<RawCategory[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from("categories")
    .select("*")
    .eq("is_active", true)
    .eq("show_on_home", true)
    .order("sort_order");
  return (data as RawCategory[] | null) ?? [];
}

export async function sbGetAllCategories(): Promise<RawCategory[]> {
  if (!supabase) return [];
  const { data } = await supabase.from("categories").select("*").eq("is_active", true).order("sort_order");
  return (data as RawCategory[] | null) ?? [];
}

export async function sbGetCategory(slug: string): Promise<RawCategory | null> {
  if (!supabase) return null;
  const { data } = await supabase
    .from("categories")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
  return (data as RawCategory | null) ?? null;
}

export async function sbGetFeaturedReviews() {
  if (!supabase) return [];
  const { data } = await supabase
    .from("reviews")
    .select("*")
    .eq("status", "approved")
    .eq("is_featured", true)
    .order("created_at", { ascending: false })
    .limit(3);
  return (data as RawReview[] | null) ?? [];
}

export async function sbGetProductBySlug(slug: string) {
  if (!supabase) return null;
  const catalog = await sbLoadCatalog();
  const card = catalog.find((p) => p.slug === slug);
  if (!card) return null;

  const [prodRes, imgRes, revRes] = await Promise.all([
    supabase.from("products").select("*").eq("id", card.id).limit(1).maybeSingle(),
    supabase.from("product_images").select("*").eq("product_id", card.id).order("sort_order"),
    supabase.from("reviews").select("*").eq("product_id", card.id).eq("status", "approved").order("created_at", { ascending: false }).limit(30),
  ]);

  const catIds = card.categoryIds;
  const catsRes = catIds.length ? await supabase.from("categories").select("*").in("id", catIds) : { data: [] };

  const related = catalog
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

  return {
    card,
    product: {
      id: (prodRes.data as RawProduct | null)?.id ?? card.id,
      description: (prodRes.data as RawProduct | null)?.description ?? "",
      metaTitle: (prodRes.data as RawProduct | null)?.meta_title ?? null,
      metaDescription: (prodRes.data as RawProduct | null)?.meta_description ?? null,
      seasons: (prodRes.data as RawProduct | null)?.seasons ?? [],
    },
    images: ((imgRes.data as (RawImage & { id: string; width: number | null; height: number | null })[] | null) ?? []).map((i) => ({ id: i.id ?? i.url, url: i.url, alt: i.alt, width: i.width ?? null, height: i.height ?? null })),
    categories: ((catsRes.data as RawCategory[] | null) ?? []).map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
    reviews: ((revRes.data as RawReview[] | null) ?? []).map((r) => ({
      id: r.id,
      authorName: r.author_name,
      authorLocation: r.author_location,
      avatar: r.avatar,
      rating: r.rating,
      title: r.title,
      body: r.body,
      isVerified: r.is_verified,
      createdAt: new Date(r.created_at),
    })),
    related,
  };
}
