"use server";

import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { brands, productCategories, productImages, products, productVariants, stockMovements } from "@/db/schema";
import type { ActionResult } from "@/components/admin/ui";
import { CONCENTRATIONS, slugify, toArray } from "@/lib/utils";
import { requireStaff } from "@/server/auth";
import { audit, HttpError } from "@/server/security";
import { storeImage } from "@/server/storage";

function fail(e: unknown): ActionResult {
  if (e instanceof HttpError) return { error: e.message };
  if (e instanceof z.ZodError) return { error: `${e.issues[0]?.path.join(".")}: ${e.issues[0]?.message}` };
  const msg = String((e as Error)?.message ?? e);
  if (msg.includes("product_variants_sku_unique")) return { error: "Each SKU must be unique. Another product already uses one of these SKUs." };
  if (msg.includes("products_slug_unique")) return { error: "Another product already uses this URL slug." };
  console.error(e);
  return { error: "Could not save. Please check the form." };
}

const intOrNull = z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().min(0).nullable());
/** datetime-local inputs carry no zone; the shop runs on East Africa Time. */
const eat = (v: unknown) => (v ? new Date(/[zZ]|[+-]\d\d:\d\d$/.test(String(v)) ? String(v) : `${v}:00+03:00`) : null);
const dateOrNull = z.preprocess(eat, z.date().nullable());

const variantSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(1, "Size label is required"),
  sizeMl: intOrNull,
  sku: z.string().trim().min(2, "SKU is required").max(60),
  price: z.coerce.number().int().min(1, "Price must be at least KES 1"),
  compareAtPrice: intOrNull,
  salePrice: intOrNull,
  saleStartsAt: dateOrNull,
  saleEndsAt: dateOrNull,
  stock: z.coerce.number().int().min(0),
  lowStockThreshold: z.coerce.number().int().min(0).default(5),
  isActive: z.boolean(),
});

const productSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  slug: z.string().trim().max(90).optional(),
  tagline: z.string().trim().max(200).optional(),
  description: z.string().trim().max(8000).default(""),
  gender: z.enum(["men", "women", "unisex"]),
  concentration: z.enum(CONCENTRATIONS),
  family: z.string().trim().min(2).max(40),
  longevity: z.coerce.number().int().min(1).max(5),
  sillage: z.coerce.number().int().min(1).max(5),
  metaTitle: z.string().trim().max(120).optional(),
  metaDescription: z.string().trim().max(320).optional(),
});

function parseVariants(fd: FormData) {
  const rows: Record<string, Record<string, string>> = {};
  for (const [k, v] of fd.entries()) {
    const m = /^v\[(\d+)\]\[(\w+)\]$/.exec(k);
    if (m) (rows[m[1]!] ??= {})[m[2]!] = String(v);
  }
  return Object.values(rows)
    .filter((r) => r.remove !== "on")
    .map((r) => variantSchema.parse({ ...r, isActive: r.isActive === "on" }));
}

export async function saveProductAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    const u = await requireStaff("admin");
    const id = String(fd.get("id") ?? "");
    const d = productSchema.parse(Object.fromEntries(fd));
    const variants = parseVariants(fd);
    if (!variants.length) throw new HttpError(400, "Add at least one size with a price.");
    for (const v of variants) {
      if (v.salePrice != null && v.salePrice >= v.price) throw new HttpError(400, `Sale price for ${v.label} must be lower than its selling price.`);
      if (v.saleStartsAt && v.saleEndsAt && v.saleEndsAt <= v.saleStartsAt) throw new HttpError(400, `Sale end for ${v.label} must be after its start.`);
    }

    // brand: existing id or a new name
    let brandId: string | null = String(fd.get("brandId") ?? "") || null;
    const newBrand = String(fd.get("newBrand") ?? "").trim();
    if (newBrand) {
      const slug = slugify(newBrand);
      const [b] = await db.insert(brands).values({ name: newBrand, slug }).onConflictDoUpdate({ target: brands.slug, set: { name: newBrand } }).returning();
      brandId = b!.id;
    }

    const values = {
      name: d.name,
      slug: slugify(d.slug || d.name),
      brandId,
      tagline: d.tagline || null,
      description: d.description,
      gender: d.gender,
      concentration: d.concentration,
      family: d.family,
      topNotes: toArray(String(fd.get("topNotes") ?? "")),
      heartNotes: toArray(String(fd.get("heartNotes") ?? "")),
      baseNotes: toArray(String(fd.get("baseNotes") ?? "")),
      longevity: d.longevity,
      sillage: d.sillage,
      occasions: fd.getAll("occasions").map(String),
      seasons: fd.getAll("seasons").map(String),
      tags: toArray(String(fd.get("tags") ?? "")).map((t) => t.toLowerCase()),
      isFeatured: fd.get("isFeatured") === "on",
      isBestseller: fd.get("isBestseller") === "on",
      isNewArrival: fd.get("isNewArrival") === "on",
      isActive: fd.get("isActive") === "on",
      metaTitle: d.metaTitle || null,
      metaDescription: d.metaDescription || null,
      updatedAt: new Date(),
    };

    const productId = await db.transaction(async (tx) => {
      let pid = id;
      if (pid) await tx.update(products).set(values).where(eq(products.id, pid));
      else pid = (await tx.insert(products).values(values).returning({ id: products.id }))[0]!.id;

      // categories
      const cats = fd.getAll("categories").map(String).filter(Boolean);
      await tx.delete(productCategories).where(eq(productCategories.productId, pid));
      if (cats.length) await tx.insert(productCategories).values(cats.map((c) => ({ productId: pid, categoryId: c })));

      // variants
      const keep = variants.filter((v) => v.id).map((v) => v.id!);
      await tx.delete(productVariants).where(and(eq(productVariants.productId, pid), keep.length ? notInArray(productVariants.id, keep) : sql`true`));
      for (const [i, v] of variants.entries()) {
        const row = {
          label: v.label,
          sizeMl: v.sizeMl,
          sku: v.sku.toUpperCase(),
          price: v.price,
          compareAtPrice: v.compareAtPrice,
          salePrice: v.salePrice,
          saleStartsAt: v.saleStartsAt,
          saleEndsAt: v.saleEndsAt,
          lowStockThreshold: v.lowStockThreshold,
          isActive: v.isActive,
          sortOrder: i,
          updatedAt: new Date(),
        };
        if (v.id) {
          const [prev] = await tx.select({ stock: productVariants.stock }).from(productVariants).where(eq(productVariants.id, v.id)).for("update");
          await tx.update(productVariants).set({ ...row, stock: v.stock }).where(eq(productVariants.id, v.id));
          if (prev && prev.stock !== v.stock)
            await tx.insert(stockMovements).values({ variantId: v.id, change: v.stock - prev.stock, balanceAfter: v.stock, reason: "adjustment", note: "Edited on product page", userId: u.id });
        } else {
          const [nv] = await tx.insert(productVariants).values({ ...row, productId: pid, stock: v.stock }).returning({ id: productVariants.id });
          if (v.stock) await tx.insert(stockMovements).values({ variantId: nv!.id, change: v.stock, balanceAfter: v.stock, reason: "initial", userId: u.id });
        }
      }

      // existing images: alt text, order, removal
      const existing = await tx.select().from(productImages).where(eq(productImages.productId, pid));
      for (const img of existing) {
        if (fd.get(`img[${img.id}][remove]`) === "on") {
          await tx.delete(productImages).where(eq(productImages.id, img.id));
          continue;
        }
        await tx
          .update(productImages)
          .set({ alt: String(fd.get(`img[${img.id}][alt]`) ?? img.alt ?? ""), sortOrder: Number(fd.get(`img[${img.id}][sort]`) ?? img.sortOrder) })
          .where(eq(productImages.id, img.id));
      }
      return pid;
    });

    // uploads (outside the transaction; each file is processed by sharp)
    const files = fd.getAll("images").filter((f): f is File => f instanceof File && f.size > 0);
    if (files.length) {
      const [{ max }] = (await db.select({ max: sql<number>`coalesce(max(${productImages.sortOrder}), -1)::int` }).from(productImages).where(eq(productImages.productId, productId))) as { max: number }[];
      let order = max + 1;
      for (const f of files) {
        const img = await storeImage(f, "products");
        await db.insert(productImages).values({ productId, url: img.url, width: img.width, height: img.height, alt: `${d.name} ${d.concentration}`, sortOrder: order++ });
      }
    }

    await audit(u, id ? "product.update" : "product.create", "product", productId, { name: d.name, variants: variants.map((v) => ({ sku: v.sku, price: v.price, sale: v.salePrice })) });
    revalidatePath("/", "layout");
    return id ? { ok: "Saved. Changes are live on the website." } : { ok: "Product created.", redirect: `/admin/products/${productId}?created=1` };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteProductAction(fd: FormData) {
  const u = await requireStaff("admin");
  const id = String(fd.get("id"));
  const [p] = await db.select({ name: products.name }).from(products).where(eq(products.id, id));
  await db.delete(products).where(eq(products.id, id));
  await audit(u, "product.delete", "product", id, { name: p?.name });
  revalidatePath("/", "layout");
  redirect("/admin/products");
}

export async function toggleProductAction(fd: FormData) {
  const u = await requireStaff("admin");
  const id = String(fd.get("id"));
  const field = String(fd.get("field"));
  const col = { isActive: products.isActive, isFeatured: products.isFeatured, isBestseller: products.isBestseller, isNewArrival: products.isNewArrival }[field];
  if (!col) return;
  await db.update(products).set({ [field]: sql`not ${col}`, updatedAt: new Date() }).where(eq(products.id, id));
  await audit(u, "product.toggle", "product", id, { field });
  revalidatePath("/", "layout");
}

/** Pricing tool: apply a % or fixed reduction (optionally scheduled) to every size of the selected products. */
export async function bulkPriceAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    const u = await requireStaff("admin");
    const ids = fd.getAll("ids").map(String).filter(Boolean);
    if (!ids.length) return { error: "Select at least one product." };
    const mode = String(fd.get("mode"));
    const value = Number(fd.get("value") || 0);
    const startsAt = eat(fd.get("startsAt"));
    const endsAt = eat(fd.get("endsAt"));
    const variants = await db.select().from(productVariants).where(inArray(productVariants.productId, ids));
    for (const v of variants) {
      if (mode === "clear") {
        await db.update(productVariants).set({ salePrice: null, saleStartsAt: null, saleEndsAt: null, updatedAt: new Date() }).where(eq(productVariants.id, v.id));
      } else if (mode === "percent" || mode === "fixed") {
        if (value <= 0 || (mode === "percent" && value >= 90)) return { error: "Enter a sensible discount value." };
        const sale = mode === "percent" ? Math.round((v.price * (100 - value)) / 100 / 10) * 10 : v.price - value;
        if (sale <= 0) return { error: `The reduction is larger than the price of ${v.sku}.` };
        await db.update(productVariants).set({ salePrice: sale, saleStartsAt: startsAt, saleEndsAt: endsAt, updatedAt: new Date() }).where(eq(productVariants.id, v.id));
      } else if (mode === "increase") {
        if (value <= 0 || value > 100) return { error: "Enter a percentage between 1 and 100." };
        await db.update(productVariants).set({ price: Math.round((v.price * (100 + value)) / 100 / 10) * 10, updatedAt: new Date() }).where(eq(productVariants.id, v.id));
      }
    }
    await audit(u, "pricing.bulk", "product", null, { ids, mode, value, startsAt, endsAt });
    revalidatePath("/", "layout");
    return { ok: `Updated ${variants.length} sizes across ${ids.length} products.` };
  } catch (e) {
    return fail(e);
  }
}
