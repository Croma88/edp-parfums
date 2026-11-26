import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { Listing, type SP } from "@/components/shop/Listing";
import { sbGetCategory } from "@/server/sb-catalog";

type Cat = { id: string; name: string; slug: string; description: string | null; image: string | null; href: string | null };

async function getCat(slug: string): Promise<Cat | undefined> {
  try {
    const [c] = await db.select().from(categories).where(and(eq(categories.slug, slug), eq(categories.isActive, true))).limit(1);
    return c ? { id: c.id, name: c.name, slug: c.slug, description: c.description, image: c.image, href: c.href } : undefined;
  } catch {
    const c = await sbGetCategory(slug);
    return c ? { id: c.id, name: c.name, slug: c.slug, description: c.description, image: c.image, href: c.href } : undefined;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = await getCat((await params).slug);
  if (!c) return {};
  return { title: c.name, description: c.description ?? `Shop ${c.name} in Kenya.`, alternates: { canonical: `/collections/${c.slug}` }, openGraph: c.image ? { images: [c.image] } : undefined };
}

export default async function CollectionPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<SP> }) {
  const c = await getCat((await params).slug);
  if (!c) notFound();
  return (
    <>
      <header className="container-site pb-10 pt-12 sm:pt-16">
        <h1 className="text-[48px] sm:text-[64px]">{c.name}</h1>
        {c.description ? <p className="mt-3 max-w-xl text-[15px] text-stone-600">{c.description}</p> : null}
      </header>
      <Listing sp={await searchParams} basePath={`/collections/${c.slug}`} fixed={{ category: c.slug }} />
    </>
  );
}
