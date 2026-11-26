import { asc, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { brands, categories, productCategories, products } from "@/db/schema";
import { ActionForm, ImageUploader, Submit, type ActionResult } from "@/components/admin/ui";
import { Card, PageHeader } from "@/components/admin/server-ui";
import { slugify } from "@/lib/utils";
import { requireStaff, requireStaffPage } from "@/server/auth";
import { audit } from "@/server/security";
import { storeImage } from "@/server/storage";

export const metadata = { title: "Categories and houses" };

async function saveCategory(_: ActionResult, fd: FormData): Promise<ActionResult> {
  "use server";
  const u = await requireStaff("admin");
  const id = String(fd.get("id") ?? "");
  const name = String(fd.get("name") ?? "").trim();
  if (name.length < 2) return { error: "Name is required." };
  const file = fd.get("image");
  let image: string | undefined;
  try {
    if (file instanceof File && file.size > 0) image = (await storeImage(file, "categories", 1200)).url;
  } catch (e) {
    return { error: (e as Error).message };
  }
  const values = {
    name,
    slug: slugify(String(fd.get("slug") || name)),
    description: String(fd.get("description") ?? "").trim() || null,
    href: String(fd.get("href") ?? "").trim() || null,
    sortOrder: Number(fd.get("sortOrder") || 0),
    showOnHome: fd.get("showOnHome") === "on",
    isCollection: fd.get("isCollection") === "on",
    isActive: fd.get("isActive") === "on",
    ...(image ? { image } : {}),
  };
  try {
    if (id) await db.update(categories).set(values).where(eq(categories.id, id));
    else await db.insert(categories).values(values);
  } catch (e) {
    if (String(e).includes("categories_slug_unique")) return { error: "That slug is already used." };
    throw e;
  }
  await audit(u, id ? "category.update" : "category.create", "category", id || null, { name });
  revalidatePath("/", "layout");
  return { ok: "Saved." };
}

async function deleteCategory(fd: FormData) {
  "use server";
  const u = await requireStaff("admin");
  const id = String(fd.get("id"));
  await db.delete(categories).where(eq(categories.id, id));
  await audit(u, "category.delete", "category", id);
  revalidatePath("/", "layout");
}

async function saveBrand(_: ActionResult, fd: FormData): Promise<ActionResult> {
  "use server";
  const u = await requireStaff("admin");
  const id = String(fd.get("id") ?? "");
  const name = String(fd.get("name") ?? "").trim();
  if (name.length < 2) return { error: "Name is required." };
  const values = { name, slug: slugify(name), description: String(fd.get("description") ?? "").trim() || null };
  try {
    if (id) await db.update(brands).set(values).where(eq(brands.id, id));
    else await db.insert(brands).values(values);
  } catch {
    return { error: "A house with this name already exists." };
  }
  await audit(u, id ? "brand.update" : "brand.create", "brand", id || null, { name });
  revalidatePath("/", "layout");
  return { ok: "Saved." };
}

function CategoryFields({ c }: { c?: typeof categories.$inferSelect }) {
  return (
    <>
      {c ? <input type="hidden" name="id" value={c.id} /> : null}
      <div className="grid gap-2 sm:grid-cols-2">
        <input name="name" className="a-input" placeholder="Name" defaultValue={c?.name} required />
        <input name="slug" className="a-input" placeholder="URL slug (auto)" defaultValue={c?.slug} />
        <input name="description" className="a-input sm:col-span-2" placeholder="Short description" defaultValue={c?.description ?? ""} />
        <input name="href" className="a-input" placeholder="Custom link (optional), e.g. /shop?gender=men" defaultValue={c?.href ?? ""} />
        <input name="sortOrder" type="number" className="a-input" placeholder="Order" defaultValue={c?.sortOrder ?? 0} />
      </div>
      <div className="mt-2 flex flex-wrap gap-4 text-[12.5px]">
        <label className="flex items-center gap-2"><input type="checkbox" name="isActive" defaultChecked={c?.isActive ?? true} /> Active</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="showOnHome" defaultChecked={c?.showOnHome ?? true} /> Show on home page</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="isCollection" defaultChecked={c?.isCollection ?? false} /> Curated collection</label>
      </div>
      <div className="mt-3">
        <ImageUploader name="image" multiple={false} />
      </div>
    </>
  );
}

export default async function CategoriesPage() {
  await requireStaffPage("admin");
  const [cats, brandRows, catCounts, brandCounts] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.sortOrder)),
    db.select().from(brands).orderBy(asc(brands.name)),
    db.select({ id: productCategories.categoryId, n: sql<number>`count(*)::int` }).from(productCategories).groupBy(productCategories.categoryId),
    db.select({ id: products.brandId, n: sql<number>`count(*)::int` }).from(products).groupBy(products.brandId),
  ]);
  return (
    <>
      <PageHeader title="Categories and houses" subtitle="Categories power the home page tiles, collection pages and filters." />
      <div className="grid gap-3 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-3">
          {cats.map((c) => (
            <details key={c.id} className="a-card">
              <summary className="flex cursor-pointer items-center gap-4 p-4">
                {c.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.image} alt="" className="h-14 w-11 object-cover" style={{ borderRadius: "999px 999px 0 0" }} />
                ) : <span className="h-14 w-11 bg-white/5" />}
                <span className="flex-1">
                  <span className="block text-ivory">{c.name}</span>
                  <span className="text-[12px] text-stone-500">/{c.slug}, {catCounts.find((x) => x.id === c.id)?.n ?? 0} products{c.isActive ? "" : ", hidden"}</span>
                </span>
                <span className="text-[12px] text-stone-500">Edit</span>
              </summary>
              <div className="border-t border-white/[0.06] p-4">
                <ActionForm action={saveCategory}>
                  <CategoryFields c={c} />
                  <div className="mt-3 flex gap-2"><Submit>Save</Submit></div>
                </ActionForm>
                <form action={deleteCategory} className="mt-2">
                  <input type="hidden" name="id" value={c.id} />
                  <Submit variant="danger" confirm="Delete this category? Products stay, they are just unlinked.">Delete</Submit>
                </form>
              </div>
            </details>
          ))}
          <Card title="Add a category">
            <ActionForm action={saveCategory} resetOnSuccess>
              <CategoryFields />
              <Submit className="mt-3">Add category</Submit>
            </ActionForm>
          </Card>
        </div>
        <Card title="Houses (brands)">
          <ul className="mb-5 divide-y divide-white/[0.06]">
            {brandRows.map((b) => (
              <li key={b.id} className="py-2">
                <ActionForm action={saveBrand} className="flex items-center gap-2">
                  <input type="hidden" name="id" value={b.id} />
                  <input name="name" defaultValue={b.name} className="a-input py-1.5" />
                  <span className="w-20 shrink-0 text-[12px] text-stone-500">{brandCounts.find((x) => x.id === b.id)?.n ?? 0} products</span>
                  <Submit variant="ghost" pendingText="...">Save</Submit>
                </ActionForm>
              </li>
            ))}
          </ul>
          <ActionForm action={saveBrand} className="flex gap-2" resetOnSuccess>
            <input name="name" className="a-input" placeholder="New house name" />
            <Submit>Add</Submit>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
