"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { cn, LONGEVITY_LABEL, SILLAGE_LABEL } from "@/lib/utils";
import type { ProductCardData } from "@/server/catalog";
import { QtyStepper } from "./CartParts";
import { Price, Stars } from "./ProductCard";
import { useShop } from "./ShopProvider";

export function QuickView() {
  const { quickView, setQuickView, add, busy, setCartOpen } = useShop();
  const [p, setP] = useState<ProductCardData | null>(null);
  const [variantId, setVariantId] = useState<string | null>(null);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (!quickView) return;
    setP(null);
    setQty(1);
    fetch(`/api/quick-view?slug=${encodeURIComponent(quickView)}`)
      .then((r) => r.json())
      .then((d) => {
        setP(d.product);
        const first = (d.product as ProductCardData).variants.find((v) => v.inStock) ?? d.product.variants[0];
        setVariantId(first?.id ?? null);
      });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setQuickView(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [quickView, setQuickView]);

  if (!quickView) return null;
  const v = p?.variants.find((x) => x.id === variantId) ?? null;

  return (
    <div className="fixed inset-0 z-[75] grid place-items-center p-0 sm:p-6" role="dialog" aria-modal="true" aria-label="Quick view">
      <div className="absolute inset-0 animate-fadeIn bg-ink/50" onClick={() => setQuickView(null)} />
      <div className="relative grid max-h-[100dvh] w-full max-w-4xl animate-fadeUp overflow-y-auto bg-ivory sm:max-h-[90vh] md:grid-cols-2">
        <button aria-label="Close" onClick={() => setQuickView(null)} className="absolute right-3 top-3 z-10 grid h-10 w-10 place-items-center bg-ivory/80">
          <X size={18} strokeWidth={1.3} />
        </button>
        <div className="relative aspect-[4/5] bg-champagne">{p?.image ? <Image src={p.image} alt={p.imageAlt ?? p.name} fill sizes="(min-width:768px) 450px, 100vw" className="object-cover" /> : null}</div>
        <div className="flex flex-col p-7 sm:p-9">
          {!p ? (
            <p className="text-sm text-stone-500">Loading</p>
          ) : (
            <>
              <p className="text-[12px] text-stone-500">{p.brand}</p>
              <h2 className="mt-1 text-[40px]">{p.name}</h2>
              <p className="mt-1 text-[13px] text-stone-600">
                {p.concentration}, {p.family}
              </p>
              {p.ratingCount ? (
                <p className="mt-3 flex items-center gap-2 text-[12px] text-stone-500">
                  <Stars value={p.rating} /> {p.rating.toFixed(1)} from {p.ratingCount} reviews
                </p>
              ) : null}
              {v ? <Price price={v.price} original={v.original} className="mt-5 text-[19px]" /> : null}
              {p.tagline ? <p className="mt-5 font-serif text-[19px] italic leading-snug text-stone-700">{p.tagline}</p> : null}
              <dl className="mt-6 grid grid-cols-3 gap-4 border-y border-charcoal/10 py-4 text-[12px]">
                <div>
                  <dt className="text-stone-500">Opens with</dt>
                  <dd className="mt-1">{p.topNotes.slice(0, 2).join(", ")}</dd>
                </div>
                <div>
                  <dt className="text-stone-500">Lasts</dt>
                  <dd className="mt-1">{LONGEVITY_LABEL[p.longevity]?.split(",")[0]}</dd>
                </div>
                <div>
                  <dt className="text-stone-500">Projection</dt>
                  <dd className="mt-1">{SILLAGE_LABEL[p.sillage]}</dd>
                </div>
              </dl>
              <fieldset className="mt-6">
                <legend className="mb-2.5 text-[12px] text-stone-500">Size</legend>
                <div className="flex flex-wrap gap-2">
                  {p.variants.map((x) => (
                    <button
                      key={x.id}
                      disabled={!x.inStock}
                      onClick={() => setVariantId(x.id)}
                      aria-pressed={x.id === variantId}
                      className={cn("min-w-[78px] border px-3.5 py-2.5 text-[13px] transition-colors disabled:cursor-not-allowed disabled:text-stone-400 disabled:line-through", x.id === variantId ? "border-charcoal bg-charcoal text-ivory" : "border-charcoal/20 hover:border-charcoal")}
                    >
                      {x.label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <div className="mt-6 flex gap-3">
                <QtyStepper value={qty} onChange={setQty} max={Math.min(10, v?.stock ?? 1)} />
                <button
                  disabled={!v?.inStock || busy}
                  className="btn-dark flex-1"
                  onClick={async () => {
                    if (!v) return;
                    const ok = await add(v.id, qty, { name: p.name, image: p.image, label: v.label, silent: true });
                    if (ok) {
                      setQuickView(null);
                      setCartOpen(true);
                    }
                  }}
                >
                  {v?.inStock ? "Add to bag" : "Sold out"}
                </button>
              </div>
              <Link href={`/products/${p.slug}`} className="link-underline mt-6 self-start" onClick={() => setQuickView(null)}>
                Full details and notes
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
