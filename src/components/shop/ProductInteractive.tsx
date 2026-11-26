"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Heart, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { VariantView } from "@/server/catalog";
import { QtyStepper } from "./CartParts";
import { Price } from "./ProductCard";
import { useShop } from "./ShopProvider";

type Img = { id: string; url: string; alt: string | null; width: number | null; height: number | null };

export function Gallery({ images, name }: { images: Img[]; name: string }) {
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [lightbox, setLightbox] = useState(false);
  const img = images[i];
  if (!img) return <div className="aspect-[4/5] bg-champagne" />;
  return (
    <div className="flex flex-col-reverse gap-4 md:flex-row">
      {images.length > 1 ? (
        <ul className="no-scrollbar flex gap-3 overflow-x-auto md:w-[76px] md:flex-col" aria-label="Product images">
          {images.map((m, idx) => (
            <li key={m.id} className="shrink-0">
              <button onClick={() => setI(idx)} aria-label={`View image ${idx + 1}`} aria-current={idx === i} className={cn("relative block aspect-[4/5] w-[68px] overflow-hidden bg-champagne transition-opacity md:w-full", idx === i ? "opacity-100 outline outline-1 outline-offset-2 outline-charcoal" : "opacity-60 hover:opacity-100")}>
                <Image src={m.url} alt="" fill sizes="80px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div
        className="relative aspect-[4/5] flex-1 cursor-zoom-in overflow-hidden bg-champagne"
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
        }}
        onMouseLeave={() => setZoom(null)}
        onClick={() => setLightbox(true)}
      >
        <Image
          src={img.url}
          alt={img.alt ?? name}
          fill
          priority
          sizes="(min-width:1024px) 50vw, 100vw"
          className="object-cover transition-transform duration-300 ease-out"
          style={zoom ? { transform: "scale(1.9)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
        />
      </div>
      {lightbox ? (
        <div className="fixed inset-0 z-[90] flex flex-col bg-ivory" role="dialog" aria-label="Image viewer">
          <div className="flex items-center justify-between px-5 py-4">
            <p className="text-[13px] text-stone-500">
              {i + 1} of {images.length}
            </p>
            <button aria-label="Close" onClick={() => setLightbox(false)}>
              <X size={22} strokeWidth={1.2} />
            </button>
          </div>
          <div className="relative flex-1">
            <Image src={img.url} alt={img.alt ?? name} fill sizes="100vw" className="object-contain" />
          </div>
          <div className="flex justify-center gap-3 p-4">
            {images.map((m, idx) => (
              <button key={m.id} onClick={() => setI(idx)} aria-label={`Image ${idx + 1}`} className={cn("h-1 w-10", idx === i ? "bg-charcoal" : "bg-charcoal/20")} />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function PurchasePanel({ productId, name, image, variants }: { productId: string; name: string; image: string | null; variants: VariantView[] }) {
  const { add, busy, wishlist, toggleWishlist, setCartOpen } = useShop();
  const router = useRouter();
  const [vid, setVid] = useState((variants.find((v) => v.inStock && (v.sizeMl ?? 50) >= 30) ?? variants.find((v) => v.inStock) ?? variants[0])?.id);
  const [qty, setQty] = useState(1);
  const v = variants.find((x) => x.id === vid);
  const saved = wishlist.has(productId);
  if (!v) return null;
  return (
    <div>
      <div className="flex items-baseline gap-3">
        <Price price={v.price} original={v.original} className="text-[22px]" />
        {v.badge ? <span className="bg-champagne px-2 py-0.5 text-[11.5px]">{v.badge}</span> : null}
      </div>
      <p className="mt-1 text-[12.5px] text-stone-500">Price includes VAT</p>

      <fieldset className="mt-8">
        <legend className="mb-3 text-[13px]">
          Size <span className="text-stone-500">{v.label}</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {variants.map((x) => (
            <button
              key={x.id}
              onClick={() => {
                setVid(x.id);
                setQty(1);
              }}
              aria-pressed={x.id === vid}
              className={cn("min-w-[92px] border px-4 py-3 text-left transition-colors", x.id === vid ? "border-charcoal" : "border-charcoal/15 hover:border-charcoal/50", !x.inStock && "text-stone-400")}
            >
              <span className="block text-[14px]">{x.label}</span>
              <span className="block text-[12px] text-stone-500">{x.inStock ? `KES ${x.price.toLocaleString("en-KE")}` : "Sold out"}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <p className={cn("mt-5 flex items-center gap-2 text-[13px]", v.inStock ? (v.lowStock ? "text-[#8a5a1c]" : "text-[#4f5e33]") : "text-stone-500")}>
        <span className={cn("h-1.5 w-1.5 rounded-full", v.inStock ? (v.lowStock ? "bg-[#b07a2a]" : "bg-[#6a7d44]") : "bg-stone-400")} />
        {v.inStock ? (v.lowStock ? `Only ${v.stock} left in this size` : "In stock, ready to dispatch") : "Sold out in this size"}
      </p>

      <div className="mt-6 flex gap-3">
        <QtyStepper value={qty} onChange={setQty} max={Math.min(10, Math.max(1, v.stock))} disabled={!v.inStock} />
        <button
          disabled={!v.inStock || busy}
          onClick={async () => {
            if (await add(v.id, qty, { name, image, label: v.label, silent: true })) setCartOpen(true);
          }}
          className="btn-dark flex-1"
        >
          Add to bag
        </button>
        <button
          onClick={() => toggleWishlist(productId, name)}
          aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
          aria-pressed={saved}
          className="grid w-12 place-items-center border border-charcoal/20 transition-colors hover:border-charcoal"
        >
          <Heart size={18} strokeWidth={1.3} fill={saved ? "#171512" : "none"} />
        </button>
      </div>
      <button
        disabled={!v.inStock || busy}
        onClick={async () => {
          if (await add(v.id, qty, { name, image, label: v.label, silent: true })) router.push("/checkout");
        }}
        className="btn-outline mt-3 w-full"
      >
        Buy now with M-Pesa
      </button>
    </div>
  );
}

export function ReviewForm({ productId }: { productId: string }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  if (msg?.ok) return <p className="text-[14px] text-stone-700">{msg.text}</p>;
  if (!open)
    return (
      <button className="btn-outline" onClick={() => setOpen(true)}>
        Write a review
      </button>
    );
  return (
    <form
      className="max-w-xl space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setPending(true);
        const res = await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId, rating, title, body }) });
        const d = await res.json().catch(() => ({}));
        setPending(false);
        setMsg({ ok: res.ok, text: res.ok ? d.message : d.error });
      }}
    >
      <fieldset>
        <legend className="field-label">Your rating</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button type="button" key={n} onClick={() => setRating(n)} aria-label={`${n} star${n > 1 ? "s" : ""}`} aria-pressed={rating === n} className="p-0.5">
              <svg width="22" height="22" viewBox="0 0 12 12" aria-hidden>
                <path d="M6 .8l1.55 3.3 3.6.42-2.67 2.46.7 3.56L6 8.8 2.82 10.54l.7-3.56L.85 4.52l3.6-.42z" fill={n <= rating ? "#B99A62" : "#E4DDD2"} />
              </svg>
            </button>
          ))}
        </div>
      </fieldset>
      <div>
        <label className="field-label" htmlFor="rt">
          Title (optional)
        </label>
        <input id="rt" className="field" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
      </div>
      <div>
        <label className="field-label" htmlFor="rb">
          Your review
        </label>
        <textarea id="rb" className="field min-h-[120px]" value={body} onChange={(e) => setBody(e.target.value)} required minLength={10} maxLength={2000} />
      </div>
      {msg && !msg.ok ? <p className="text-[13px] text-[#9a3b2e]">{msg.text}</p> : null}
      <button className="btn-dark" disabled={pending}>
        {pending ? "Submitting" : "Submit review"}
      </button>
    </form>
  );
}
