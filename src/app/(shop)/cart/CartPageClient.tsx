"use client";

import Link from "next/link";
import { CartLineRow, CouponForm, FreeDeliveryNudge, Totals } from "@/components/shop/CartParts";
import { useShop } from "@/components/shop/ShopProvider";

export function CartPageClient() {
  const { cart } = useShop();
  return (
    <div className="container-site pb-24 pt-12 sm:pt-16">
      <h1 className="text-[48px] sm:text-[64px]">Your bag</h1>
      {!cart ? (
        <p className="mt-10 text-stone-500">Loading your bag</p>
      ) : !cart.lines.length ? (
        <div className="mt-10 max-w-md">
          <p className="text-[15px] text-stone-600">There is nothing in your bag yet. Begin with our most loved scents, or let the Fragrance Finder guide you.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/shop?sort=bestselling" className="btn-dark">Shop bestsellers</Link>
            <Link href="/fragrance-finder" className="btn-outline">Take the Fragrance Finder</Link>
          </div>
        </div>
      ) : (
        <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_400px] lg:gap-20">
          <div>
            <ul className="divide-y divide-charcoal/10 border-y border-charcoal/10">
              {cart.lines.map((l) => (
                <CartLineRow key={l.id} line={l} large />
              ))}
            </ul>
            <Link href="/shop" className="link-underline mt-8">Continue shopping</Link>
          </div>
          <aside className="h-fit bg-white/60 p-7 lg:sticky lg:top-28">
            <h2 className="text-[30px]">Summary</h2>
            <FreeDeliveryNudge cart={cart} />
            <div className="border-t border-charcoal/10">
              <CouponForm />
            </div>
            <div className="border-t border-charcoal/10 pt-4">
              <Totals cart={cart} delivery={null} />
            </div>
            {cart.hasIssues ? <p className="mt-4 text-[13px] text-[#9a3b2e]">Please adjust the items marked above before checking out.</p> : null}
            <Link href="/checkout" aria-disabled={cart.hasIssues} className={`btn-dark mt-6 w-full ${cart.hasIssues ? "pointer-events-none opacity-50" : ""}`}>
              Proceed to checkout
            </Link>
            <p className="mt-4 text-center text-[12px] text-stone-500">Secure payment with M-Pesa</p>
          </aside>
        </div>
      )}
    </div>
  );
}
