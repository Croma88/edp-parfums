"use client";

import Image from "next/image";
import Link from "next/link";
import { Heart } from "lucide-react";
import { cn, formatKES } from "@/lib/utils";
import type { ProductCardData } from "@/server/catalog";
import { useShop } from "./ShopProvider";

export function Stars({ value, size = 11, className }: { value: number; size?: number; className?: string }) {
  return (
    <span className={cn("inline-flex gap-[2px]", className)} aria-label={`Rated ${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i + 1));
        return (
          <svg key={i} width={size} height={size} viewBox="0 0 12 12" aria-hidden>
            <path d="M6 .8l1.55 3.3 3.6.42-2.67 2.46.7 3.56L6 8.8 2.82 10.54l.7-3.56L.85 4.52l3.6-.42z" fill="#E4DDD2" />
            <clipPath id={`c${i}-${Math.round(fill * 10)}`}>
              <rect width={12 * fill} height="12" />
            </clipPath>
            <path clipPath={`url(#c${i}-${Math.round(fill * 10)})`} d="M6 .8l1.55 3.3 3.6.42-2.67 2.46.7 3.56L6 8.8 2.82 10.54l.7-3.56L.85 4.52l3.6-.42z" fill="#B99A62" />
          </svg>
        );
      })}
    </span>
  );
}

export function Price({ price, original, className }: { price: number; original: number | null; className?: string }) {
  return (
    <span className={cn("inline-flex items-baseline gap-2 tabular-nums", className)}>
      <span>{formatKES(price)}</span>
      {original ? <span className="text-[0.86em] text-stone-400 line-through">{formatKES(original)}</span> : null}
    </span>
  );
}

export function ProductCard({ p, priority, sizes = "(min-width:1280px) 20vw, (min-width:768px) 33vw, 50vw" }: { p: ProductCardData; priority?: boolean; sizes?: string }) {
  const { add, wishlist, toggleWishlist, setQuickView, busy } = useShop();
  const v = p.from;
  const saved = wishlist.has(p.id);
  const multi = p.variants.length > 1;
  const badge = !p.inStock ? "Sold out" : v?.badge ?? (p.isNewArrival ? "New" : null);

  return (
    <article className="group relative flex flex-col">
      <div className="relative aspect-[4/5] overflow-hidden bg-champagne">
        <Link href={`/products/${p.slug}`} aria-label={p.name} className="absolute inset-0">
          {p.image ? (
            <Image src={p.image} alt={p.imageAlt ?? p.name} fill sizes={sizes} priority={priority} className={cn("object-cover transition-[opacity,transform] duration-[900ms] ease-luxe group-hover:scale-[1.035]", p.hoverImage && "group-hover:opacity-0")} />
          ) : null}
          {p.hoverImage ? <Image src={p.hoverImage} alt="" fill sizes={sizes} className="object-cover opacity-0 transition-opacity duration-[900ms] ease-luxe group-hover:opacity-100" /> : null}
        </Link>
        {badge ? <span className={cn("absolute left-3 top-3 px-2 py-1 text-[10.5px] font-medium tracking-[0.06em]", !p.inStock ? "bg-stone-600 text-ivory" : "bg-ivory text-charcoal")}>{badge}</span> : null}
        <button
          onClick={() => toggleWishlist(p.id, p.name)}
          aria-label={saved ? `Remove ${p.name} from wishlist` : `Save ${p.name} to wishlist`}
          aria-pressed={saved}
          className="absolute right-2 top-2 grid h-9 w-9 place-items-center text-charcoal transition-transform hover:scale-110"
        >
          <Heart size={17} strokeWidth={1.3} fill={saved ? "#171512" : "none"} />
        </button>
        <button
          onClick={() => setQuickView(p.slug)}
          className="absolute inset-x-3 bottom-3 hidden translate-y-2 bg-ivory/95 py-2.5 text-[10.5px] font-medium uppercase tracking-luxe opacity-0 transition-all duration-500 ease-luxe focus:translate-y-0 focus:opacity-100 group-hover:translate-y-0 group-hover:opacity-100 md:block"
        >
          Quick view
        </button>
      </div>
      <div className="flex flex-1 flex-col pt-4">
        <div className="flex items-baseline justify-between gap-3 text-[11.5px] text-stone-500">
          <span className="truncate">{p.brand}</span>
          <span className="shrink-0">{p.concentration}</span>
        </div>
        <h3 className="mt-1 font-serif text-[22px] leading-[1.1]">
          <Link href={`/products/${p.slug}`} className="hover:underline hover:decoration-1 hover:underline-offset-4">
            {p.name}
          </Link>
        </h3>
        <p className="mt-1 text-[12.5px] text-stone-500">{p.family}</p>
        {p.ratingCount ? (
          <div className="mt-2 flex items-center gap-1.5 text-[11.5px] text-stone-500">
            <Stars value={p.rating} /> <span>({p.ratingCount})</span>
          </div>
        ) : null}
        <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-[14px]">
          {v ? (
            <span>
              {multi ? <span className="mr-1 text-[12px] text-stone-500">from</span> : null}
              <Price price={v.price} original={v.original} />
            </span>
          ) : null}
          {p.inStock && v ? (
            <button
              disabled={busy}
              onClick={() => (multi ? setQuickView(p.slug) : add(v.id, 1, { name: p.name, image: p.image, label: v.label }))}
              className="border-b border-charcoal/40 pb-0.5 text-[11px] font-medium uppercase tracking-[0.16em] transition-colors hover:border-charcoal disabled:opacity-40"
            >
              Add to bag
            </button>
          ) : (
            <Link href={`/products/${p.slug}`} className="text-[12px] text-stone-500 underline underline-offset-4">
              Details
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
