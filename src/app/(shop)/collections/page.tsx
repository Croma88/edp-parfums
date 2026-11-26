import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { categoryHref, getAllCategories } from "@/server/catalog";

export const metadata: Metadata = { title: "Collections", description: "Browse our fragrance collections: men's, women's, unisex, gift sets, perfume oils, miniatures and body mists.", alternates: { canonical: "/collections" } };

export default async function CollectionsPage() {
  const cats = await getAllCategories();
  return (
    <div className="container-site pb-24 pt-12 sm:pt-16">
      <h1 className="text-[48px] sm:text-[64px]">Collections</h1>
      <p className="mt-3 max-w-xl text-[15px] text-stone-600">Ways into the collection, whether you are shopping for yourself or for someone you know well.</p>
      <ul className="mt-14 grid grid-cols-2 gap-x-6 gap-y-14 md:grid-cols-3 lg:grid-cols-4">
        {cats.map((c) => (
          <li key={c.id}>
            <Link href={categoryHref(c)} className="group block">
              <div className="arch relative aspect-[3/4] overflow-hidden bg-champagne">
                {c.image ? <Image src={c.image} alt="" fill sizes="(min-width:1024px) 22vw, 45vw" className="object-cover transition-transform duration-[900ms] ease-luxe group-hover:scale-105" /> : null}
              </div>
              <h2 className="mt-5 text-[28px]">{c.name}</h2>
              {c.description ? <p className="mt-1.5 text-[13.5px] text-stone-600">{c.description}</p> : null}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
