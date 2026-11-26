import Image from "next/image";
import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { reviews } from "@/db/schema";
import { BenefitIcon } from "@/components/shop/Icons";
import { NewsletterForm } from "@/components/shop/Newsletter";
import { ProductCard, Stars } from "@/components/shop/ProductCard";
import { cn, formatDate, initials } from "@/lib/utils";
import { categoryHref, getHomeCategories, loadCatalog } from "@/server/catalog";
import { getSettings } from "@/server/settings";
import { sbGetFeaturedReviews } from "@/server/sb-catalog";

export const dynamic = "force-dynamic";

type Testimonial = {
  id: string;
  authorName: string;
  authorLocation: string | null;
  avatar: string | null;
  rating: number;
  body: string;
  createdAt: Date;
};

async function getFeaturedTestimonials(): Promise<Testimonial[]> {
  try {
    return await db
      .select()
      .from(reviews)
      .where(and(eq(reviews.status, "approved"), eq(reviews.isFeatured, true)))
      .orderBy(desc(reviews.createdAt))
      .limit(3);
  } catch {
    try {
      return (await sbGetFeaturedReviews()).map((r) => ({
        id: r.id,
        authorName: r.author_name,
        authorLocation: r.author_location,
        avatar: r.avatar,
        rating: r.rating,
        body: r.body,
        createdAt: new Date(r.created_at),
      }));
    } catch {
      return [];
    }
  }
}

export default async function HomePage() {
  const [s, cats, catalog, testimonials] = await Promise.all([
    getSettings(),
    getHomeCategories(),
    loadCatalog(),
    getFeaturedTestimonials(),
  ]);
  const bestsellers = [...catalog]
    .sort((a, b) => Number(b.isBestseller) - Number(a.isBestseller) || b.soldCount - a.soldCount)
    .slice(0, 5);
  const [line1, ...rest] = s.hero.heading.split("\n");

  return (
    <>
      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-ink text-ivory">
        <div className="relative h-[58vh] min-h-[380px] md:absolute md:inset-0 md:h-auto">
          <Image src={s.hero.image} alt={s.hero.imageAlt} fill priority sizes="100vw" className="object-cover object-[72%_center] md:object-[70%_center]" />
        </div>
        <div className="container-site relative flex flex-col justify-center pb-14 pt-10 md:min-h-[min(88vh,820px)] md:py-28">
          <div className="max-w-[640px]">
            <p className="animate-fadeUp text-[13px] text-ivory/70">{s.hero.eyebrow}</p>
            <h1 className="mt-4 text-[46px] leading-[0.98] sm:text-[72px] lg:text-[92px]">
              <span className="block animate-fadeUp [animation-delay:120ms]">{line1}</span>
              {rest.length ? <span className="block animate-fadeUp italic text-ivory/90 [animation-delay:280ms]">{rest.join(" ")}</span> : null}
            </h1>
            <p className="mt-6 max-w-md animate-fadeUp text-[15.5px] leading-relaxed text-ivory/75 [animation-delay:420ms]">{s.hero.subheading}</p>
            <div className="mt-9 flex animate-fadeUp flex-col gap-3 [animation-delay:560ms] sm:flex-row">
              <Link href={s.hero.primaryCta.href} className="btn-light">
                {s.hero.primaryCta.label}
              </Link>
              <Link href={s.hero.secondaryCta.href} className="btn-outline-light">
                {s.hero.secondaryCta.label}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="py-20 sm:py-28" aria-labelledby="cat-h">
        <div className="container-site">
          <div className="flex items-end justify-between gap-6">
            <h2 id="cat-h" className="text-[40px] sm:text-[52px]">
              Find your signature
            </h2>
            <Link href="/collections" className="link-underline mb-2 hidden shrink-0 sm:inline-block">
              All collections
            </Link>
          </div>
          <ul className="no-scrollbar -mx-5 mt-12 flex snap-x gap-5 overflow-x-auto px-5 sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-x-6 sm:gap-y-12 sm:overflow-visible sm:px-0 lg:grid-cols-8">
            {cats.map((c) => (
              <li key={c.id} className="w-[38vw] shrink-0 snap-start sm:w-auto">
                <Link href={categoryHref(c)} className="group block text-center">
                  <div className="arch relative aspect-[3/4] overflow-hidden bg-champagne">
                    {c.image ? <Image src={c.image} alt="" fill sizes="(min-width:1024px) 12vw, (min-width:640px) 22vw, 38vw" className="object-cover transition-transform duration-[900ms] ease-luxe group-hover:scale-105" /> : null}
                  </div>
                  <p className="mt-4 font-serif text-[19px] leading-tight">{c.name}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Bestsellers */}
      <section className="border-t border-charcoal/10 py-20 sm:py-28" aria-labelledby="best-h">
        <div className="container-site">
          <div className="flex items-end justify-between gap-6">
            <div>
              <h2 id="best-h" className="text-[40px] sm:text-[52px]">
                Our most loved scents
              </h2>
              <p className="mt-3 max-w-md text-[14.5px] text-stone-600">The fragrances our clients return for, bottle after bottle.</p>
            </div>
            <Link href="/shop?sort=bestselling" className="link-underline mb-2 hidden shrink-0 sm:inline-block">
              Shop all bestsellers
            </Link>
          </div>
          <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-6 md:grid-cols-3 xl:grid-cols-5">
            {bestsellers.map((p, i) => (
              <ProductCard key={p.id} p={p} priority={i < 2} />
            ))}
          </div>
        </div>
      </section>

      {/* Finder strip */}
      <section className="bg-champagne">
        <div className="container-site flex flex-col items-start justify-between gap-6 py-12 md:flex-row md:items-center">
          <p className="max-w-2xl font-serif text-[30px] leading-tight sm:text-[36px]">Not sure where to begin? Tell us what you love and we will suggest three fragrances.</p>
          <Link href="/fragrance-finder" className="btn-dark shrink-0">
            Take the Fragrance Finder
          </Link>
        </div>
      </section>

      {/* Banners */}
      <section className="grid md:grid-cols-2" aria-label="Featured edits">
        {s.banners.map((b, i) => {
          const dark = b.theme === "dark";
          return (
            <div key={i} className={cn("relative isolate flex min-h-[560px] items-start overflow-hidden sm:min-h-[640px]", dark ? "bg-ink text-ivory" : "bg-champagne text-charcoal")}>
              <Image src={b.image} alt={b.imageAlt} fill sizes="(min-width:768px) 50vw, 100vw" className="-z-10 object-cover object-[70%_100%]" />
              <div className={cn("m-5 max-w-[400px] p-7 sm:m-10 sm:p-9", dark ? "bg-ink/85" : "bg-ivory/95")}>
                <p className={cn("text-[13px]", dark ? "text-ivory/60" : "text-stone-500")}>{b.eyebrow}</p>
                <h2 className="mt-3 text-[38px] sm:text-[46px]">{b.heading}</h2>
                <p className={cn("mt-4 text-[14.5px] leading-relaxed", dark ? "text-ivory/70" : "text-stone-600")}>{b.body}</p>
                <Link href={b.cta.href} className={cn("mt-7", dark ? "btn-light" : "btn-dark")}>
                  {b.cta.label}
                </Link>
              </div>
            </div>
          );
        })}
      </section>

      {/* Benefits */}
      <section className="border-b border-charcoal/10 py-16 sm:py-20" aria-label="Why shop with us">
        <ul className="container-site grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-4">
          {s.benefits.map((b) => (
            <li key={b.title} className="flex flex-col items-start lg:px-4">
              <span className="text-gold">
                <BenefitIcon name={b.icon} />
              </span>
              <h3 className="mt-5 font-serif text-[23px]">{b.title}</h3>
              <p className="mt-2 max-w-[30ch] text-[13.5px] leading-relaxed text-stone-600">{b.body}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Story */}
      <section className="py-20 sm:py-28" aria-labelledby="story-h">
        <div className="container-site grid items-center gap-12 md:grid-cols-[1fr_1.05fr] lg:gap-24">
          <div className="arch relative mx-auto aspect-[4/5] w-full max-w-[520px] overflow-hidden bg-champagne">
            {s.story.videoUrl ? (
              <video src={s.story.videoUrl} poster={s.story.image} autoPlay muted loop playsInline className="h-full w-full object-cover" />
            ) : (
              <Image src={s.story.image} alt={s.story.imageAlt} fill sizes="(min-width:768px) 45vw, 100vw" className="object-cover" />
            )}
          </div>
          <div>
            <p className="text-[13px] text-stone-500">{s.story.eyebrow}</p>
            <h2 id="story-h" className="mt-4 whitespace-pre-line text-[44px] sm:text-[60px]">
              {s.story.heading}
            </h2>
            <p className="mt-7 max-w-[54ch] font-serif text-[21px] leading-[1.55] text-stone-700">{s.story.body}</p>
            {s.story.stats.length ? (
              <dl className="mt-10 grid max-w-lg grid-cols-3 border-t border-charcoal/15 pt-6">
                {s.story.stats.map((st) => (
                  <div key={st.label} className="flex flex-col">
                    <dt className="order-2 mt-2 text-[12.5px] text-stone-500">{st.label}</dt>
                    <dd className="order-1 font-serif text-[38px] leading-none">{st.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            <Link href={s.story.cta.href} className="btn-outline mt-10">
              {s.story.cta.label}
            </Link>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      {testimonials.length ? (
        <section className="border-t border-charcoal/10 py-20 sm:py-28" aria-labelledby="t-h">
          <div className="container-site">
            <p className="text-[13px] text-stone-500">{s.testimonials.eyebrow}</p>
            <h2 id="t-h" className="mt-3 text-[40px] sm:text-[52px]">
              {s.testimonials.heading}
            </h2>
            <ul className="mt-14 grid gap-12 md:grid-cols-3 md:gap-10">
              {testimonials.map((t) => (
                <li key={t.id} className="flex flex-col border-t border-charcoal/15 pt-7">
                  <Stars value={t.rating} size={13} />
                  <blockquote className="mt-5 flex-1 font-serif text-[22px] leading-[1.45] text-charcoal">&ldquo;{t.body}&rdquo;</blockquote>
                  <footer className="mt-7 flex items-center gap-3.5">
                    {t.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={t.avatar} alt="" className="h-11 w-11 rounded-full object-cover" />
                    ) : (
                      <span className="grid h-11 w-11 place-items-center rounded-full bg-champagne font-serif text-[17px]">{initials(t.authorName)}</span>
                    )}
                    <span className="text-[13px] leading-snug">
                      <span className="block font-medium">{t.authorName}</span>
                      <span className="text-stone-500">
                        {t.authorLocation ? `${t.authorLocation}, ` : ""}
                        {formatDate(t.createdAt, { month: "long", year: "numeric" })}
                      </span>
                    </span>
                  </footer>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* Newsletter */}
      <section className="bg-champagne py-20 sm:py-24" aria-labelledby="nl-h">
        <div className="container-site grid items-end gap-10 md:grid-cols-2">
          <div>
            <h2 id="nl-h" className="text-[44px] sm:text-[56px]">
              {s.newsletter.heading}
            </h2>
            <p className="mt-4 max-w-md text-[15px] text-stone-600">{s.newsletter.body}</p>
          </div>
          <NewsletterForm source="home" />
        </div>
      </section>
    </>
  );
}
