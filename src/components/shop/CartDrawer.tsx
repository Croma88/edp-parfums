"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { CartLineRow, CouponForm, FreeDeliveryNudge, Totals } from "./CartParts";
import { useShop } from "./ShopProvider";

export function CartDrawer() {
  const { cart, cartOpen, setCartOpen } = useShop();
  const pathname = usePathname();
  useEffect(() => setCartOpen(false), [pathname, setCartOpen]);
  useEffect(() => {
    if (!cartOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setCartOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [cartOpen, setCartOpen]);

  return (
    <div className={cn("fixed inset-0 z-[70]", cartOpen ? "pointer-events-auto" : "pointer-events-none")} aria-hidden={!cartOpen}>
      <div className={cn("absolute inset-0 bg-ink/40 transition-opacity duration-500", cartOpen ? "opacity-100" : "opacity-0")} onClick={() => setCartOpen(false)} />
      <aside
        role="dialog"
        aria-label="Shopping bag"
        className={cn("absolute inset-y-0 right-0 flex w-full max-w-[460px] flex-col bg-ivory transition-transform duration-500 ease-luxe", cartOpen ? "translate-x-0" : "translate-x-full")}
      >
        <div className="flex items-center justify-between border-b border-charcoal/10 px-6 py-5">
          <h2 className="text-[28px]">Your bag {cart?.count ? <span className="text-stone-400">({cart.count})</span> : null}</h2>
          <button aria-label="Close bag" className="-mr-2 p-2" onClick={() => setCartOpen(false)}>
            <X size={20} strokeWidth={1.3} />
          </button>
        </div>
        {!cart || !cart.lines.length ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <p className="font-serif text-3xl">Your bag is empty</p>
            <p className="mt-3 max-w-xs text-[14px] text-stone-600">Not sure where to begin? Our Fragrance Finder suggests three scents in under a minute.</p>
            <div className="mt-8 flex flex-col gap-3">
              <Link href="/shop" className="btn-dark">
                Shop the collection
              </Link>
              <Link href="/fragrance-finder" className="btn-outline">
                Take the Fragrance Finder
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-6">
              <FreeDeliveryNudge cart={cart} />
              <ul className="divide-y divide-charcoal/10 border-t border-charcoal/10">
                {cart.lines.map((l) => (
                  <CartLineRow key={l.id} line={l} />
                ))}
              </ul>
            </div>
            <div className="border-t border-charcoal/10 bg-white/50 px-6 pb-6 pt-2">
              <CouponForm />
              <Totals cart={cart} delivery={undefined} />
              <p className="mt-2 text-[12px] text-stone-500">Delivery is calculated at checkout.</p>
              <div className="mt-5 grid gap-2.5">
                <Link href="/checkout" className={cn("btn-dark w-full", cart.hasIssues && "pointer-events-none opacity-50")} aria-disabled={cart.hasIssues}>
                  Checkout
                </Link>
                <Link href="/cart" className="btn-outline w-full">
                  View bag
                </Link>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
