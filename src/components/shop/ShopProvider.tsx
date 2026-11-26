"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type CartLine = {
  id: string;
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  brand: string | null;
  concentration: string;
  image: string | null;
  label: string;
  unitPrice: number;
  original: number | null;
  quantity: number;
  lineTotal: number;
  stock: number;
  issue: string | null;
};

export type Cart = {
  id: string | null;
  lines: CartLine[];
  count: number;
  subtotal: number;
  discounts: { promotionId: string; name: string; amount: number; code: string | null }[];
  discountTotal: number;
  total: number;
  couponCode: string | null;
  couponError: string | null;
  couponNote: string | null;
  hasIssues: boolean;
  freeDeliveryThreshold: number | null;
};

type Toast = { id: number; title: string; body?: string; image?: string | null; tone?: "ok" | "error" };

type Ctx = {
  cart: Cart | null;
  cartOpen: boolean;
  setCartOpen: (v: boolean) => void;
  add: (variantId: string, qty?: number, meta?: { name: string; image?: string | null; label?: string; silent?: boolean }) => Promise<boolean>;
  updateLine: (lineId: string, qty: number) => Promise<void>;
  applyCoupon: (code: string) => Promise<string | null>;
  removeCoupon: () => Promise<void>;
  refreshCart: () => Promise<void>;
  wishlist: Set<string>;
  toggleWishlist: (productId: string, name?: string) => Promise<void>;
  toast: (t: Omit<Toast, "id">) => void;
  quickView: string | null;
  setQuickView: (slug: string | null) => void;
  busy: boolean;
};

const ShopContext = createContext<Ctx | null>(null);

export function useShop() {
  const c = useContext(ShopContext);
  if (!c) throw new Error("useShop must be used inside ShopProvider");
  return c;
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || "Something went wrong.");
  return data as T;
}

export function ShopProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<Cart | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlist, setWishlist] = useState<Set<string>>(new Set());
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [quickView, setQuickView] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toast = useCallback((t: Omit<Toast, "id">) => {
    const id = Date.now() + Math.random();
    setToasts((x) => [...x.slice(-2), { ...t, id }]);
    setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), 4200);
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      setCart(await api<Cart>("/api/cart", { cache: "no-store" }));
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    refreshCart();
    api<{ ids: string[] }>("/api/wishlist").then((d) => setWishlist(new Set(d.ids))).catch(() => {});
  }, [refreshCart]);

  const add: Ctx["add"] = useCallback(
    async (variantId, qty = 1, meta) => {
      setBusy(true);
      try {
        const c = await api<Cart>("/api/cart", { method: "POST", body: JSON.stringify({ variantId, quantity: qty }) });
        setCart(c);
        if (!meta?.silent) toast({ title: "Added to your bag", body: meta ? `${meta.name}${meta.label ? `, ${meta.label}` : ""}` : undefined, image: meta?.image });
        return true;
      } catch (e) {
        toast({ title: "Couldn't add to bag", body: (e as Error).message, tone: "error" });
        return false;
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );

  const updateLine: Ctx["updateLine"] = useCallback(
    async (lineId, qty) => {
      setBusy(true);
      try {
        setCart(await api<Cart>("/api/cart", { method: "PATCH", body: JSON.stringify({ lineId, quantity: qty }) }));
      } catch (e) {
        toast({ title: "Couldn't update your bag", body: (e as Error).message, tone: "error" });
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );

  const applyCoupon: Ctx["applyCoupon"] = useCallback(async (code) => {
    try {
      setCart(await api<Cart>("/api/cart/coupon", { method: "POST", body: JSON.stringify({ code }) }));
      return null;
    } catch (e) {
      return (e as Error).message;
    }
  }, []);

  const removeCoupon = useCallback(async () => {
    setCart(await api<Cart>("/api/cart/coupon", { method: "DELETE" }));
  }, []);

  const toggleWishlist: Ctx["toggleWishlist"] = useCallback(
    async (productId, name) => {
      try {
        const d = await api<{ ids: string[]; added: boolean }>("/api/wishlist", { method: "POST", body: JSON.stringify({ productId }) });
        setWishlist(new Set(d.ids));
        toast({ title: d.added ? "Saved to your wishlist" : "Removed from your wishlist", body: name });
      } catch (e) {
        toast({ title: "Couldn't update wishlist", body: (e as Error).message, tone: "error" });
      }
    },
    [toast],
  );

  const value = useMemo(
    () => ({ cart, cartOpen, setCartOpen, add, updateLine, applyCoupon, removeCoupon, refreshCart, wishlist, toggleWishlist, toast, quickView, setQuickView, busy }),
    [cart, cartOpen, add, updateLine, applyCoupon, removeCoupon, refreshCart, wishlist, toggleWishlist, toast, quickView, busy],
  );

  return (
    <ShopContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-5 left-1/2 z-[80] flex w-[min(92vw,380px)] -translate-x-1/2 flex-col gap-2 sm:left-auto sm:right-6 sm:translate-x-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex animate-fadeUp items-center gap-4 px-4 py-3.5 shadow-[0_18px_50px_-20px_rgba(9,9,9,.45)] ${t.tone === "error" ? "bg-[#3a1b17] text-ivory" : "bg-charcoal text-ivory"}`}
          >
            {t.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={t.image} alt="" className="h-12 w-10 bg-champagne object-cover" />
            ) : null}
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium">{t.title}</p>
              {t.body ? <p className="truncate text-[12px] text-ivory/70">{t.body}</p> : null}
            </div>
            {t.tone !== "error" && t.title.startsWith("Added") ? (
              <button onClick={() => setCartOpen(true)} className="text-[11px] uppercase tracking-wide2 text-gold-light underline-offset-4 hover:underline">
                View bag
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </ShopContext.Provider>
  );
}
