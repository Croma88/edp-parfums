import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getSettings } from "@/server/settings";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return { title: s.pages.about?.title ?? "Our Story", description: s.brand.description, alternates: { canonical: "/about" } };
}

export default async function AboutPage() {
  const s = await getSettings();
  const page = s.pages.about!;
  return (
    <div className="pb-24">
      <section className="container-site grid items-end gap-12 pt-12 sm:pt-16 lg:grid-cols-[1.1fr_1fr] lg:gap-24">
        <h1 className="text-[56px] leading-[0.98] sm:text-[88px]">{page.title}</h1>
        <p className="max-w-md font-serif text-[22px] leading-snug text-stone-700">{s.brand.description}</p>
      </section>
      <section className="container-site mt-16 grid gap-14 lg:grid-cols-[1fr_1fr] lg:gap-24">
        <div className="arch relative aspect-[4/5] overflow-hidden bg-champagne">
          <Image src={s.story.image} alt={s.story.imageAlt} fill sizes="(min-width:1024px) 45vw, 100vw" className="object-cover" />
        </div>
        <div className="prose-amani self-center">
          {page.body.split(/\n{2,}/).map((p, i) => (
            <p key={i} className={i === 0 ? "font-serif text-[24px] leading-snug text-charcoal" : ""}>{p}</p>
          ))}
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/shop" className="btn-dark">Explore the collection</Link>
            <Link href="/contact" className="btn-outline">Book a consultation</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
