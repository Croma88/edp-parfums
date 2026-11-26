import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductCard, Stars } from "@/components/shop/ProductCard";
import { Gallery, PurchasePanel, ReviewForm } from "@/components/shop/ProductInteractive";
import { cn, formatDate, GENDER_LABEL, LONGEVITY_LABEL, SILLAGE_LABEL } from "@/lib/utils";
import { getCurrentUser } from "@/server/auth";
import { getProductBySlug } from "@/server/catalog";
import { getSettings } from "@/server/settings";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const data = await getProductBySlug((await params).slug);
  if (!data) return {};
  const { card, product, images } = data;
  const title = product.metaTitle || `${card.name} ${card.concentration}${card.brand ? ` by ${card.brand}` : ""}`;
  const description = product.metaDescription || `${card.tagline ?? ""} ${card.family} fragrance with notes of ${[...card.topNotes, ...card.heartNotes].slice(0, 4).join(", ")}. Buy original in Kenya with M-Pesa.`.trim();
  return {
    title,
    description,
    alternates: { canonical: `/products/${card.slug}` },
    openGraph: { type: "website", title, description, images: images.slice(0, 1).map((i) => ({ url: i.url, alt: i.alt ?? card.name })) },
  };
}

function Meter({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <div className="flex gap-1" aria-hidden>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={cn("h-[3px] flex-1", n <= value ? "bg-charcoal" : "bg-stone-200")} />
        ))}
      </div>
      <p className="mt-2 text-[13px] text-stone-600">{label}</p>
    </div>
  );
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const data = await getProductBySlug((await params).slug);
  if (!data) notFound();
  const { card, product, images, categories, reviews, related } = data;
  const [user, s] = await Promise.all([getCurrentUser(), getSettings()]);
  const base = process.env.APP_URL || "http://localhost:3000";
  const abs = (u: string) => (u.startsWith("http") ? u : `${base}${u}`);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: card.name,
    description: product.description.slice(0, 500),
    image: images.map((i) => abs(i.url)),
    sku: card.variants[0]?.sku,
    brand: card.brand ? { "@type": "Brand", name: card.brand } : undefined,
    category: `Fragrance > ${card.family}`,
    aggregateRating: card.ratingCount ? { "@type": "AggregateRating", ratingValue: card.rating.toFixed(1), reviewCount: card.ratingCount } : undefined,
    review: reviews.slice(0, 5).map((r) => ({ "@type": "Review", author: { "@type": "Person", name: r.authorName }, reviewRating: { "@type": "Rating", ratingValue: r.rating }, reviewBody: r.body, datePublished: r.createdAt.toISOString().slice(0, 10) })),
    offers: card.variants.map((v) => ({
      "@type": "Offer",
      sku: v.sku,
      name: `${card.name} ${v.label}`,
      price: v.price,
      priceCurrency: "KES",
      availability: v.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: `${base}/products/${card.slug}`,
      seller: { "@type": "Organization", name: s.brand.name },
    })),
  };
  const crumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: base },
      { "@type": "ListItem", position: 2, name: "Shop", item: `${base}/shop` },
      { "@type": "ListItem", position: 3, name: card.name, item: `${base}/products/${card.slug}` },
    ],
  };

  const tiers = [
    { name: "Top notes", when: "The first fifteen minutes", notes: card.topNotes, width: "w-[62%]" },
    { name: "Heart notes", when: "The hours that follow", notes: card.heartNotes, width: "w-[81%]" },
    { name: "Base notes", when: "What lingers on skin and cloth", notes: card.baseNotes, width: "w-full" },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs) }} />

      <nav aria-label="Breadcrumb" className="container-site pt-6 text-[12.5px] text-stone-500">
        <ol className="flex flex-wrap gap-2">
          <li>
            <Link href="/" className="hover:text-charcoal">Home</Link> <span aria-hidden>/</span>
          </li>
          <li>
            <Link href={`/shop?gender=${card.gender}`} className="hover:text-charcoal">{GENDER_LABEL[card.gender]}</Link> <span aria-hidden>/</span>
          </li>
          <li aria-current="page" className="text-charcoal">{card.name}</li>
        </ol>
      </nav>

      <section className="container-site grid gap-10 pb-20 pt-6 lg:grid-cols-[1.15fr_1fr] lg:gap-20">
        <Gallery images={images} name={card.name} />
        <div className="lg:sticky lg:top-24 lg:self-start">
          {card.brand ? (
            <Link href={`/shop?brand=${card.brandSlug}`} className="text-[13px] text-stone-500 hover:text-charcoal">
              {card.brand}
            </Link>
          ) : null}
          <h1 className="mt-1 text-[46px] sm:text-[58px]">{card.name}</h1>
          <p className="mt-2 text-[14px] text-stone-600">
            {card.concentration}, {card.family}, {GENDER_LABEL[card.gender]?.toLowerCase()}
          </p>
          {card.ratingCount ? (
            <a href="#reviews" className="mt-3 flex items-center gap-2 text-[12.5px] text-stone-500 hover:text-charcoal">
              <Stars value={card.rating} size={12} /> {card.rating.toFixed(1)} from {card.ratingCount} {card.ratingCount === 1 ? "review" : "reviews"}
            </a>
          ) : null}
          {card.tagline ? <p className="mt-7 font-serif text-[23px] italic leading-snug text-stone-700">{card.tagline}</p> : null}
          <div className="mt-8">
            <PurchasePanel productId={card.id} name={card.name} image={card.image} variants={card.variants} />
          </div>
          <ul className="mt-8 space-y-2 border-t border-charcoal/10 pt-6 text-[13px] text-stone-600">
            <li>Same-day delivery in Nairobi on orders confirmed before 2 pm.</li>
            <li>Pay securely with M-Pesa. Your order is confirmed by Safaricom, not by a button.</li>
            <li>Complimentary gift wrap and handwritten card available at checkout.</li>
          </ul>
        </div>
      </section>

      {/* Story + notes pyramid */}
      <section className="border-t border-charcoal/10 bg-white/40 py-20 sm:py-28" aria-labelledby="notes-h">
        <div className="container-site grid gap-16 lg:grid-cols-[1fr_1.1fr] lg:gap-24">
          <div>
            <h2 className="text-[38px] sm:text-[46px]">About the fragrance</h2>
            <div className="mt-6 space-y-5 text-[15.5px] leading-[1.8] text-stone-700">
              {product.description.split(/\n{2,}/).map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
            <dl className="mt-12 grid grid-cols-2 gap-x-10 gap-y-9">
              <div>
                <dt className="mb-3 text-[13px] font-medium">Longevity</dt>
                <dd>
                  <Meter value={card.longevity} label={LONGEVITY_LABEL[card.longevity] ?? ""} />
                </dd>
              </div>
              <div>
                <dt className="mb-3 text-[13px] font-medium">Sillage</dt>
                <dd>
                  <Meter value={card.sillage} label={`${SILLAGE_LABEL[card.sillage]} projection`} />
                </dd>
              </div>
              {card.occasions.length ? (
                <div>
                  <dt className="mb-2 text-[13px] font-medium">Wear it for</dt>
                  <dd className="text-[13.5px] text-stone-600">{card.occasions.join(", ")}</dd>
                </div>
              ) : null}
              {product.seasons.length ? (
                <div>
                  <dt className="mb-2 text-[13px] font-medium">Best in</dt>
                  <dd className="text-[13.5px] text-stone-600">{product.seasons.join(", ")}</dd>
                </div>
              ) : null}
              {categories.length ? (
                <div className="col-span-2">
                  <dt className="mb-2 text-[13px] font-medium">Found in</dt>
                  <dd className="flex flex-wrap gap-2">
                    {categories.map((c) => (
                      <Link key={c.id} href={`/collections/${c.slug}`} className="border border-charcoal/15 px-3 py-1 text-[12.5px] hover:border-charcoal">
                        {c.name}
                      </Link>
                    ))}
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>
          <div>
            <h2 id="notes-h" className="text-[38px] sm:text-[46px]">
              The composition
            </h2>
            <p className="mt-3 text-[14px] text-stone-600">How {card.name} unfolds on skin, from first spray to dry-down.</p>
            <ol className="mt-10 flex flex-col items-center gap-[3px]">
              {tiers.map((t, i) => (
                <li key={t.name} className={cn("bg-champagne px-6 py-7 text-center sm:px-10", t.width, i === 0 && "arch pt-14", i === 2 && "bg-charcoal text-ivory")}>
                  <h3 className="font-sans text-[13px] font-medium">{t.name}</h3>
                  <p className={cn("text-[12px]", i === 2 ? "text-ivory/60" : "text-stone-500")}>{t.when}</p>
                  <p className="mt-3 font-serif text-[24px] leading-snug">{t.notes.join(", ") || "Undisclosed"}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Reviews */}
      <section id="reviews" className="container-site scroll-mt-28 py-20 sm:py-28" aria-labelledby="rev-h">
        <div className="grid gap-12 lg:grid-cols-[320px_1fr] lg:gap-20">
          <div>
            <h2 id="rev-h" className="text-[38px] sm:text-[46px]">
              Reviews
            </h2>
            {card.ratingCount ? (
              <div className="mt-5">
                <p className="font-serif text-[64px] leading-none">{card.rating.toFixed(1)}</p>
                <Stars value={card.rating} size={15} className="mt-3" />
                <p className="mt-2 text-[13px] text-stone-500">
                  Based on {card.ratingCount} verified {card.ratingCount === 1 ? "purchase" : "purchases"}
                </p>
              </div>
            ) : (
              <p className="mt-4 text-[14px] text-stone-600">No reviews yet.</p>
            )}
            <div className="mt-8">
              {user ? (
                <ReviewForm productId={card.id} />
              ) : (
                <p className="text-[13.5px] text-stone-600">
                  Bought this fragrance?{" "}
                  <Link href={`/account/login?next=/products/${card.slug}%23reviews`} className="underline underline-offset-4">
                    Sign in
                  </Link>{" "}
                  to share your impressions.
                </p>
              )}
            </div>
          </div>
          <ul className="divide-y divide-charcoal/10 border-t border-charcoal/10">
            {reviews.map((r) => (
              <li key={r.id} className="py-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Stars value={r.rating} size={12} />
                  <p className="text-[12.5px] text-stone-500">{formatDate(r.createdAt)}</p>
                </div>
                {r.title ? <h3 className="mt-3 font-serif text-[22px]">{r.title}</h3> : null}
                <p className="mt-2 max-w-[68ch] text-[14.5px] leading-relaxed text-stone-700">{r.body}</p>
                <p className="mt-3 text-[12.5px] text-stone-500">
                  {r.authorName}
                  {r.isVerified ? ", verified purchase" : ""}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {related.length ? (
        <section className="border-t border-charcoal/10 py-20 sm:py-28" aria-labelledby="rel-h">
          <div className="container-site">
            <h2 id="rel-h" className="text-[38px] sm:text-[46px]">
              You may also love
            </h2>
            <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-6 md:grid-cols-3 xl:grid-cols-5">
              {related.map((p) => (
                <ProductCard key={p.id} p={p} />
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
