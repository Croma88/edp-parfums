"use client";

import { useState } from "react";
import { ActionForm, ImageUploader, Submit } from "@/components/admin/ui";
import { CONCENTRATIONS, FAMILIES, LONGEVITY_LABEL, OCCASIONS, SEASONS, SILLAGE_LABEL } from "@/lib/utils";
import { saveProductAction } from "./actions";

type Variant = {
  id?: string;
  label: string;
  sizeMl: number | null;
  sku: string;
  price: number | "";
  compareAtPrice: number | null;
  salePrice: number | null;
  saleStartsAt: string;
  saleEndsAt: string;
  stock: number;
  lowStockThreshold: number;
  isActive: boolean;
};

export type ProductFormData = {
  id?: string;
  name: string;
  slug: string;
  brandId: string | null;
  tagline: string;
  description: string;
  gender: string;
  concentration: string;
  family: string;
  topNotes: string;
  heartNotes: string;
  baseNotes: string;
  longevity: number;
  sillage: number;
  occasions: string[];
  seasons: string[];
  tags: string;
  categoryIds: string[];
  isFeatured: boolean;
  isBestseller: boolean;
  isNewArrival: boolean;
  isActive: boolean;
  metaTitle: string;
  metaDescription: string;
  variants: Variant[];
  images: { id: string; url: string; alt: string | null; sortOrder: number }[];
};

function F({ label, children, hint, className }: { label: string; children: React.ReactNode; hint?: string; className?: string }) {
  return (
    <div className={className}>
      <label className="block">
        <span className="a-label">{label}</span>
        {children}
      </label>
      {hint ? <p className="mt-1 text-[11.5px] text-stone-500">{hint}</p> : null}
    </div>
  );
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="a-card p-5 sm:p-6">
    <h2 className="mb-5 text-[14px] font-medium text-ivory">{title}</h2>
    {children}
  </section>
);

export function ProductForm({ data, brands, categories }: { data: ProductFormData; brands: { id: string; name: string }[]; categories: { id: string; name: string }[] }) {
  const [variants, setVariants] = useState<(Variant & { key: number; remove?: boolean })[]>(data.variants.map((v, i) => ({ ...v, key: i })));
  const [nextKey, setNextKey] = useState(data.variants.length);
  const [newBrand, setNewBrand] = useState(false);

  return (
    <ActionForm action={saveProductAction} className="grid gap-3 xl:grid-cols-[1.6fr_1fr]">
      {data.id ? <input type="hidden" name="id" value={data.id} /> : null}
      <div className="space-y-3">
        <Section title="Product">
          <div className="grid gap-4 sm:grid-cols-2">
            <F label="Name" className="sm:col-span-2">
              <input name="name" className="a-input" defaultValue={data.name} required />
            </F>
            <F label="House (brand)">
              {newBrand ? (
                <input name="newBrand" className="a-input" placeholder="New house name" autoFocus />
              ) : (
                <select name="brandId" defaultValue={data.brandId ?? ""} className="a-input">
                  <option value="">None</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              )}
              <button type="button" onClick={() => setNewBrand((x) => !x)} className="mt-1 text-[11.5px] text-gold-light">
                {newBrand ? "Choose an existing house" : "Add a new house"}
              </button>
            </F>
            <F label="URL slug" hint="Leave blank to generate from the name.">
              <input name="slug" className="a-input" defaultValue={data.slug} />
            </F>
            <F label="Tagline" className="sm:col-span-2" hint="One evocative line shown under the name.">
              <input name="tagline" className="a-input" defaultValue={data.tagline} maxLength={200} />
            </F>
            <F label="Description" className="sm:col-span-2" hint="Leave a blank line between paragraphs.">
              <textarea name="description" className="a-input min-h-[180px]" defaultValue={data.description} />
            </F>
          </div>
        </Section>

        <Section title="Sizes, prices and stock">
          <p className="mb-4 text-[12px] text-stone-500">All prices in whole Kenyan shillings, VAT inclusive. Original price shows struck through. A sale price applies only between its dates (leave dates empty for an immediate, open-ended sale).</p>
          <div className="space-y-3">
            {variants.map((v, i) =>
              v.remove ? (
                <div key={v.key}>
                  <input type="hidden" name={`v[${i}][remove]`} value="on" />
                  {Object.entries({ label: v.label, sku: v.sku || "x", price: 1, stock: 0 }).map(([k, val]) => (
                    <input key={k} type="hidden" name={`v[${i}][${k}]`} value={String(val)} />
                  ))}
                  <p className="text-[12px] text-stone-500">
                    {v.label || "New size"} will be removed on save.{" "}
                    <button type="button" className="text-gold-light" onClick={() => setVariants((vs) => vs.map((x) => (x.key === v.key ? { ...x, remove: false } : x)))}>
                      Undo
                    </button>
                  </p>
                </div>
              ) : (
                <div key={v.key} className="border border-white/[0.07] p-4">
                  {v.id ? <input type="hidden" name={`v[${i}][id]`} value={v.id} /> : null}
                  <div className="grid gap-3 sm:grid-cols-4">
                    <F label="Size label"><input name={`v[${i}][label]`} className="a-input" defaultValue={v.label} placeholder="100 ml" required /></F>
                    <F label="Millilitres"><input name={`v[${i}][sizeMl]`} type="number" className="a-input" defaultValue={v.sizeMl ?? ""} /></F>
                    <F label="SKU" className="sm:col-span-2"><input name={`v[${i}][sku]`} className="a-input uppercase" defaultValue={v.sku} required /></F>
                    <F label="Selling price (KES)"><input name={`v[${i}][price]`} type="number" min={1} className="a-input" defaultValue={v.price} required /></F>
                    <F label="Original price (KES)"><input name={`v[${i}][compareAtPrice]`} type="number" className="a-input" defaultValue={v.compareAtPrice ?? ""} /></F>
                    <F label="Stock"><input name={`v[${i}][stock]`} type="number" min={0} className="a-input" defaultValue={v.stock} /></F>
                    <F label="Low-stock alert at"><input name={`v[${i}][lowStockThreshold]`} type="number" min={0} className="a-input" defaultValue={v.lowStockThreshold} /></F>
                    <F label="Sale price (KES)"><input name={`v[${i}][salePrice]`} type="number" className="a-input" defaultValue={v.salePrice ?? ""} /></F>
                    <F label="Sale starts"><input name={`v[${i}][saleStartsAt]`} type="datetime-local" className="a-input" defaultValue={v.saleStartsAt} /></F>
                    <F label="Sale ends"><input name={`v[${i}][saleEndsAt]`} type="datetime-local" className="a-input" defaultValue={v.saleEndsAt} /></F>
                    <div className="flex items-end justify-between gap-3">
                      <label className="flex items-center gap-2 pb-2.5 text-[12.5px]"><input type="checkbox" name={`v[${i}][isActive]`} defaultChecked={v.isActive} /> Available</label>
                      {variants.filter((x) => !x.remove).length > 1 ? (
                        <button type="button" className="pb-2.5 text-[12px] text-red-300" onClick={() => setVariants((vs) => vs.map((x) => (x.key === v.key ? { ...x, remove: true } : x)))}>
                          Remove
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              ),
            )}
          </div>
          <button
            type="button"
            className="a-btn-ghost mt-3"
            onClick={() => {
              setVariants((vs) => [...vs, { key: nextKey, label: "", sizeMl: null, sku: "", price: "", compareAtPrice: null, salePrice: null, saleStartsAt: "", saleEndsAt: "", stock: 0, lowStockThreshold: 5, isActive: true }]);
              setNextKey((k) => k + 1);
            }}
          >
            Add a size
          </button>
        </Section>

        <Section title="Fragrance profile">
          <div className="grid gap-4 sm:grid-cols-3">
            <F label="For">
              <select name="gender" defaultValue={data.gender} className="a-input">
                <option value="men">Men</option>
                <option value="women">Women</option>
                <option value="unisex">Unisex</option>
              </select>
            </F>
            <F label="Concentration">
              <select name="concentration" defaultValue={data.concentration} className="a-input">
                {CONCENTRATIONS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </F>
            <F label="Family">
              <select name="family" defaultValue={data.family} className="a-input">
                {FAMILIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </F>
            <F label="Top notes" hint="Separate with commas." className="sm:col-span-3"><input name="topNotes" className="a-input" defaultValue={data.topNotes} /></F>
            <F label="Heart notes" className="sm:col-span-3"><input name="heartNotes" className="a-input" defaultValue={data.heartNotes} /></F>
            <F label="Base notes" className="sm:col-span-3"><input name="baseNotes" className="a-input" defaultValue={data.baseNotes} /></F>
            <F label="Longevity">
              <select name="longevity" defaultValue={data.longevity} className="a-input">
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>{LONGEVITY_LABEL[n]}</option>
                ))}
              </select>
            </F>
            <F label="Sillage">
              <select name="sillage" defaultValue={data.sillage} className="a-input">
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>{SILLAGE_LABEL[n]}</option>
                ))}
              </select>
            </F>
            <F label="Tags" hint="Used by search.">
              <input name="tags" className="a-input" defaultValue={data.tags} />
            </F>
            <div className="sm:col-span-3"><span className="a-label">Occasions</span>
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-[12.5px]">
                {OCCASIONS.map((o) => (
                  <label key={o} className="flex items-center gap-2"><input type="checkbox" name="occasions" value={o} defaultChecked={data.occasions.includes(o)} /> {o}</label>
                ))}
              </div>
            </div>
            <div className="sm:col-span-3"><span className="a-label">Best in</span>
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-[12.5px]">
                {SEASONS.map((o) => (
                  <label key={o} className="flex items-center gap-2"><input type="checkbox" name="seasons" value={o} defaultChecked={data.seasons.includes(o)} /> {o}</label>
                ))}
              </div>
            </div>
          </div>
        </Section>
      </div>

      <div className="space-y-3">
        <Section title="Visibility">
          <div className="space-y-2.5 text-[13px]">
            <label className="flex items-center gap-2"><input type="checkbox" name="isActive" defaultChecked={data.isActive} /> Live on the website</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="isFeatured" defaultChecked={data.isFeatured} /> Featured</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="isBestseller" defaultChecked={data.isBestseller} /> Bestseller (home page)</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="isNewArrival" defaultChecked={data.isNewArrival} /> New arrival</label>
          </div>
          <Submit className="mt-5 w-full py-3">{data.id ? "Save changes" : "Create product"}</Submit>
        </Section>

        <Section title="Images">
          {data.images.length ? (
            <ul className="mb-4 space-y-3">
              {data.images.map((img) => (
                <li key={img.id} className="flex gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt="" className="h-20 w-16 object-cover" />
                  <div className="flex-1 space-y-1.5">
                    <input name={`img[${img.id}][alt]`} defaultValue={img.alt ?? ""} placeholder="Alt text for accessibility and SEO" className="a-input py-1.5 text-[12px]" />
                    <div className="flex items-center gap-3 text-[12px]">
                      <label className="flex items-center gap-1.5 text-stone-400">Order <input name={`img[${img.id}][sort]`} type="number" defaultValue={img.sortOrder} className="a-input w-16 py-1" /></label>
                      <label className="flex items-center gap-1.5 text-red-300"><input type="checkbox" name={`img[${img.id}][remove]`} /> Delete</label>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
          <ImageUploader />
          <p className="mt-2 text-[11.5px] text-stone-500">The first image (lowest order) is the main photo; the second appears on hover.</p>
        </Section>

        <Section title="Categories">
          <div className="space-y-2 text-[13px]">
            {categories.map((c) => (
              <label key={c.id} className="flex items-center gap-2"><input type="checkbox" name="categories" value={c.id} defaultChecked={data.categoryIds.includes(c.id)} /> {c.name}</label>
            ))}
          </div>
        </Section>

        <Section title="Search engines">
          <F label="Page title"><input name="metaTitle" className="a-input" defaultValue={data.metaTitle} maxLength={120} /></F>
          <F label="Meta description" className="mt-3"><textarea name="metaDescription" className="a-input min-h-[80px]" defaultValue={data.metaDescription} maxLength={320} /></F>
          <p className="mt-2 text-[11.5px] text-stone-500">Leave blank to generate from the name, notes and family.</p>
        </Section>
      </div>
    </ActionForm>
  );
}
