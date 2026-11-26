import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { brands, categories, productCategories, productImages, products, productVariants } from "@/db/schema";
import { Submit } from "@/components/admin/ui";
import { PageHeader } from "@/components/admin/server-ui";
import { requireStaffPage } from "@/server/auth";
import { deleteProductAction } from "../actions";
import { ProductForm, type ProductFormData } from "../ProductForm";

export const metadata = { title: "Product" };

const local = (d: Date | null) => (d ? new Date(d.getTime() + 3 * 3600_000).toISOString().slice(0, 16) : "");

export default async function ProductEdit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  await requireStaffPage("admin");
  const { id } = await params;
  const sp = await searchParams;
  const isNew = id === "new";
  if (!isNew && !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [brandRows, catRows] = await Promise.all([db.select({ id: brands.id, name: brands.name }).from(brands).orderBy(asc(brands.name)), db.select({ id: categories.id, name: categories.name }).from(categories).orderBy(asc(categories.sortOrder))]);

  let data: ProductFormData;
  if (isNew) {
    data = {
      name: "", slug: "", brandId: null, tagline: "", description: "", gender: "unisex", concentration: "Eau de Parfum", family: "Woody",
      topNotes: "", heartNotes: "", baseNotes: "", longevity: 3, sillage: 3, occasions: [], seasons: [], tags: "", categoryIds: [],
      isFeatured: false, isBestseller: false, isNewArrival: true, isActive: true, metaTitle: "", metaDescription: "",
      variants: [{ label: "50 ml", sizeMl: 50, sku: "", price: "", compareAtPrice: null, salePrice: null, saleStartsAt: "", saleEndsAt: "", stock: 0, lowStockThreshold: 5, isActive: true }],
      images: [],
    };
  } else {
    const [p] = await db.select().from(products).where(eq(products.id, id));
    if (!p) notFound();
    const [vs, imgs, cats] = await Promise.all([
      db.select().from(productVariants).where(eq(productVariants.productId, id)).orderBy(asc(productVariants.sortOrder)),
      db.select().from(productImages).where(eq(productImages.productId, id)).orderBy(asc(productImages.sortOrder)),
      db.select().from(productCategories).where(eq(productCategories.productId, id)),
    ]);
    data = {
      id: p.id, name: p.name, slug: p.slug, brandId: p.brandId, tagline: p.tagline ?? "", description: p.description, gender: p.gender, concentration: p.concentration, family: p.family,
      topNotes: p.topNotes.join(", "), heartNotes: p.heartNotes.join(", "), baseNotes: p.baseNotes.join(", "), longevity: p.longevity, sillage: p.sillage,
      occasions: p.occasions, seasons: p.seasons, tags: p.tags.join(", "), categoryIds: cats.map((c) => c.categoryId),
      isFeatured: p.isFeatured, isBestseller: p.isBestseller, isNewArrival: p.isNewArrival, isActive: p.isActive, metaTitle: p.metaTitle ?? "", metaDescription: p.metaDescription ?? "",
      variants: vs.map((v) => ({ id: v.id, label: v.label, sizeMl: v.sizeMl, sku: v.sku, price: v.price, compareAtPrice: v.compareAtPrice, salePrice: v.salePrice, saleStartsAt: local(v.saleStartsAt), saleEndsAt: local(v.saleEndsAt), stock: v.stock, lowStockThreshold: v.lowStockThreshold, isActive: v.isActive })),
      images: imgs.map((i) => ({ id: i.id, url: i.url, alt: i.alt, sortOrder: i.sortOrder })),
    };
  }

  return (
    <>
      <Link href="/admin/products" className="text-[12.5px] text-stone-400 hover:text-ivory">All products</Link>
      <PageHeader
        title={isNew ? "New product" : data.name}
        subtitle={sp.created ? "Product created. Add more images or adjust details below." : isNew ? "Fill in the details, add at least one size, then create." : undefined}
        actions={!isNew ? <Link href={`/products/${data.slug}`} target="_blank" className="a-btn-ghost">View on website</Link> : null}
      />
      <ProductForm data={data} brands={brandRows} categories={catRows} />
      {!isNew ? (
        <form action={deleteProductAction} className="mt-8 border-t border-white/[0.06] pt-6">
          <input type="hidden" name="id" value={data.id} />
          <p className="mb-3 text-[12.5px] text-stone-500">Deleting removes the product, its sizes and images. Past orders keep their records. To hide it temporarily, untick Live instead.</p>
          <Submit variant="danger" confirm="Delete this product permanently?">Delete product</Submit>
        </form>
      ) : null}
    </>
  );
}
