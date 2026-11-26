"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { cn } from "@/lib/utils";

export type ActionResult = { ok?: string; error?: string; redirect?: string } | undefined;

export function Submit({ children, className, pendingText, variant = "primary", confirm }: { children: React.ReactNode; className?: string; pendingText?: string; variant?: "primary" | "ghost" | "danger"; confirm?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className={cn(variant === "primary" ? "a-btn-primary" : variant === "danger" ? "a-btn-danger" : "a-btn-ghost", className)}
    >
      {pending ? pendingText ?? "Saving" : children}
    </button>
  );
}

/** Form bound to a server action that returns { ok | error }. Shows the result inline. */
export function ActionForm({ action, children, className, resetOnSuccess }: { action: (prev: ActionResult, fd: FormData) => Promise<ActionResult>; children: React.ReactNode; className?: string; resetOnSuccess?: boolean }) {
  const [state, act] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  const [shown, setShown] = useState<ActionResult>(undefined);
  useEffect(() => {
    setShown(state);
    if (state?.ok && resetOnSuccess) ref.current?.reset();
    if (state?.redirect) window.location.href = state.redirect;
    const t = setTimeout(() => setShown(undefined), 6000);
    return () => clearTimeout(t);
  }, [state, resetOnSuccess]);
  return (
    <form ref={ref} action={act} className={className}>
      {children}
      {shown?.error ? <p className="mt-3 text-[13px] text-red-300" role="alert">{shown.error}</p> : null}
      {shown?.ok ? <p className="mt-3 text-[13px] text-emerald-300" role="status">{shown.ok}</p> : null}
    </form>
  );
}

const NAV: { href: string; label: string; admin?: boolean }[] = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/inventory", label: "Inventory" },
  { href: "/admin/promotions", label: "Promotions", admin: true },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/reviews", label: "Reviews" },
  { href: "/admin/categories", label: "Categories and houses", admin: true },
  { href: "/admin/content", label: "Website content", admin: true },
  { href: "/admin/delivery", label: "Delivery", admin: true },
  { href: "/admin/audiences", label: "Subscribers and messages" },
  { href: "/admin/team", label: "Team", admin: true },
  { href: "/admin/audit", label: "Audit log", admin: true },
];

export function Sidebar({ role, brand, name, logout }: { role: string; brand: string; name: string; logout: () => Promise<void> }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const items = NAV.filter((n) => !n.admin || role === "admin");
  const nav = (
    <nav className="flex flex-col gap-0.5 px-3">
      {items.map((n) => {
        const active = n.href === "/admin" ? pathname === "/admin" : pathname.startsWith(n.href);
        return (
          <Link key={n.href} href={n.href} className={cn("flex items-center gap-3 px-3 py-2.5 text-[13px] transition-colors", active ? "bg-white/[0.06] text-ivory" : "text-stone-400 hover:text-ivory")}>
            <span className={cn("h-3.5 w-px", active ? "bg-gold" : "bg-transparent")} />
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
  return (
    <>
      <div className="flex h-14 items-center justify-between border-b border-white/[0.06] px-4 lg:hidden">
        <span className="font-serif text-xl tracking-[0.3em]">{brand}</span>
        <button onClick={() => setOpen((o) => !o)} className="a-btn-ghost px-3 py-1.5" aria-expanded={open}>
          Menu
        </button>
      </div>
      <aside className={cn("w-full shrink-0 border-r border-white/[0.06] bg-[#141210] lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[240px] lg:flex-col", open ? "block" : "hidden")}>
        <div className="hidden px-6 py-7 lg:block">
          <p className="font-serif text-[24px] tracking-[0.36em]">{brand}</p>
          <p className="mt-1 text-[11px] text-stone-500">Back office</p>
        </div>
        <div className="flex-1 overflow-y-auto py-3 lg:py-0">{nav}</div>
        <div className="border-t border-white/[0.06] px-6 py-5 text-[12px]">
          <p className="truncate text-stone-300">{name}</p>
          <p className="capitalize text-stone-500">{role}</p>
          <div className="mt-3 flex gap-4">
            <Link href="/" target="_blank" className="text-stone-400 hover:text-ivory">View store</Link>
            <form action={logout}>
              <button className="text-stone-400 hover:text-ivory">Sign out</button>
            </form>
          </div>
        </div>
      </aside>
    </>
  );
}

export function SearchBox({ placeholder, defaultValue, name = "q" }: { placeholder: string; defaultValue?: string; name?: string }) {
  return <input name={name} defaultValue={defaultValue} placeholder={placeholder} className="a-input max-w-xs" />;
}

export function ImageUploader({ name = "images", multiple = true }: { name?: string; multiple?: boolean }) {
  const [previews, setPreviews] = useState<string[]>([]);
  return (
    <div>
      <label className="flex cursor-pointer flex-col items-center justify-center border border-dashed border-white/15 px-4 py-8 text-center text-[13px] text-stone-400 transition-colors hover:border-gold/60 hover:text-stone-200">
        <span>Choose images to upload</span>
        <span className="mt-1 text-[11.5px] text-stone-500">JPG, PNG or WebP up to 10 MB each. Converted to WebP automatically.</span>
        <input
          type="file"
          name={name}
          accept="image/jpeg,image/png,image/webp,image/avif"
          multiple={multiple}
          className="sr-only"
          onChange={(e) => setPreviews(Array.from(e.target.files ?? []).map((f) => URL.createObjectURL(f)))}
        />
      </label>
      {previews.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {previews.map((p) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p} src={p} alt="" className="h-20 w-16 object-cover" />
          ))}
        </div>
      ) : null}
    </div>
  );
}
