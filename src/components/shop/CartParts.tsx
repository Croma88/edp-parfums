"use client";

import Link from "next/link";
import { useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import { cn, formatKES } from "@/lib/utils";
import { type Cart, type CartLine, useShop } from "./ShopProvider";

export function QtyStepper({ value, onChange, max = 10, disabled, small }: { value: number; onChange: (n: number) => void; max?: number; disabled?: boolean; small?: boolean }) {
  return (
    <div className={cn("inline-flex items-center border border-charcoal/20", small ? "h-8" : "h-12")}>
      <button type="button" aria-label="Decrease quantity" disabled={disabled || value <= 1} onClick={() => onChange(value - 1)} className={cn("grid h-full place-items-center text-stone-600 transition-colors hover:text-charcoal disabled:opacity-30", small ? "w-8" : "w-11")}>
        <Minus size={13} strokeWidth={1.4} />
      </button>
      <span className={cn("text-center tabular-nums", small ? "w-6 text-[13px]" : "w-8")} aria-live="polite">
        {value}
      </span>
      <button type="button" aria-label="Increase quantity" disabled={disabled || value >= max} onClick={() => onChange(value + 1)} className={cn("grid h-full place-items-center text-stone-600 transition-colors hover:text-charcoal disabled:opacity-30", small ? "w-8" : "w-11")}>
        <Plus size={13} strokeWidth={1.4} />
      </button>
    </div>
  );
}

export function CartLineRow({ line, large }: { line: CartLine; large?: boolean }) {
  const { updateLine, busy } = useShop();
  return (
    <li className={cn("flex gap-4", large ? "py-7" : "py-5")}>
      <Link href={`/products/${line.slug}`} className={cn("shrink-0 overflow-hidden bg-champagne", large ? "h-36 w-28" : "h-28 w-[88px]")}>
        {line.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={line.image} alt={line.name} className="h-full w-full object-cover" />
        ) : null}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {line.brand ? <p className="text-[11px] tracking-wide2 text-stone-500">{line.brand}</p> : null}
            <Link href={`/products/${line.slug}`} className={cn("block font-serif leading-tight hover:underline", large ? "text-2xl" : "text-xl")}>
              {line.name}
            </Link>
            <p className="mt-0.5 text-[12.5px] text-stone-500">
              {line.concentration}, {line.label}
            </p>
          </div>
          <button aria-label={`Remove ${line.name}`} className="-mr-1 -mt-1 p-1 text-stone-400 hover:text-charcoal" disabled={busy} onClick={() => updateLine(line.id, 0)}>
            <X size={16} strokeWidth={1.3} />
          </button>
        </div>
        {line.issue ? <p className="mt-1.5 text-[12.5px] text-[#9a3b2e]">{line.issue}</p> : null}
        <div className="mt-auto flex items-end justify-between pt-3">
          <QtyStepper small value={line.quantity} max={Math.min(10, Math.max(line.stock, 1))} disabled={busy} onChange={(n) => updateLine(line.id, n)} />
          <div className="text-right">
            {line.original ? <p className="text-[12px] text-stone-400 line-through">{formatKES(line.original * line.quantity)}</p> : null}
            <p className="text-[14px] tabular-nums">{formatKES(line.lineTotal)}</p>
          </div>
        </div>
      </div>
    </li>
  );
}

export function FreeDeliveryNudge({ cart }: { cart: Cart }) {
  const t = cart.freeDeliveryThreshold;
  if (!t || !cart.count) return null;
  const left = t - cart.total;
  const pct = Math.min(100, Math.round((cart.total / t) * 100));
  return (
    <div className="py-4">
      <p className="text-[12.5px] text-stone-600">{left > 0 ? <>You are {formatKES(left)} away from complimentary delivery.</> : <>Your order qualifies for complimentary delivery.</>}</p>
      <div className="mt-2 h-px w-full bg-charcoal/10">
        <div className="h-px bg-gold transition-[width] duration-700 ease-luxe" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function CouponForm() {
  const { cart, applyCoupon, removeCoupon } = useShop();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [open, setOpen] = useState(false);
  if (!cart) return null;
  if (cart.couponCode)
    return (
      <div className="flex items-center justify-between py-3 text-[13px]">
        <span>
          Code <span className="font-medium tracking-wide2">{cart.couponCode}</span> applied
          {cart.couponNote ? <span className="block text-[12px] text-stone-500">{cart.couponNote}</span> : null}
        </span>
        <button onClick={() => removeCoupon()} className="text-[12px] text-stone-500 underline underline-offset-4 hover:text-charcoal">
          Remove
        </button>
      </div>
    );
  return (
    <div className="py-3">
      {!open ? (
        <button onClick={() => setOpen(true)} className="text-[13px] text-stone-600 underline underline-offset-4 hover:text-charcoal">
          Have a promotional code?
        </button>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!code.trim()) return;
            setPending(true);
            setError(await applyCoupon(code.trim()));
            setPending(false);
          }}
        >
          <div className="flex">
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Enter code" aria-label="Promotional code" className="field h-11 flex-1 border-r-0 py-0 uppercase tracking-wide2" autoFocus />
            <button className="btn-dark h-11 px-5 py-0" disabled={pending}>
              {pending ? "…" : "Apply"}
            </button>
          </div>
          {error ? <p className="mt-1.5 text-[12.5px] text-[#9a3b2e]">{error}</p> : null}
        </form>
      )}
    </div>
  );
}

export function Totals({ cart, delivery, giftWrap }: { cart: Cart; delivery?: { label: string; fee: number } | null; giftWrap?: number }) {
  const total = cart.total + (delivery?.fee ?? 0) + (giftWrap ?? 0);
  return (
    <dl className="space-y-2 text-[14px]">
      <div className="flex justify-between">
        <dt className="text-stone-600">Subtotal</dt>
        <dd className="tabular-nums">{formatKES(cart.subtotal)}</dd>
      </div>
      {cart.discounts.map((d) => (
        <div key={d.promotionId} className="flex justify-between text-[#5b6b3a]">
          <dt>{d.code ? `Code ${d.code}` : d.name}</dt>
          <dd className="tabular-nums">−{formatKES(d.amount)}</dd>
        </div>
      ))}
      {delivery !== undefined ? (
        <div className="flex justify-between">
          <dt className="text-stone-600">{delivery ? delivery.label : "Delivery"}</dt>
          <dd className="tabular-nums">{delivery ? (delivery.fee ? formatKES(delivery.fee) : "Complimentary") : "Calculated next"}</dd>
        </div>
      ) : null}
      {giftWrap ? (
        <div className="flex justify-between">
          <dt className="text-stone-600">Gift wrapping</dt>
          <dd className="tabular-nums">{formatKES(giftWrap)}</dd>
        </div>
      ) : null}
      <div className="flex justify-between border-t border-charcoal/15 pt-3 text-[16px]">
        <dt>Total</dt>
        <dd className="font-medium tabular-nums">{formatKES(total)}</dd>
      </div>
    </dl>
  );
}
