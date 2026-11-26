"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Heart, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { cn, formatKES } from "@/lib/utils";
import { useShop } from "./ShopProvider";

const NAV = [
  { label: "Home", href: "/" },
  { label: "Shop All", href: "/shop" },
  { label: "Men", href: "/shop?gender=men" },
  { label: "Women", href: "/shop?gender=women" },
  { label: "Unisex", href: "/shop?gender=unisex" },
  { label: "Collections", href: "/collections" },
  { label: "Gift Sets", href: "/collections/gift-sets" },
  { label: "Our Story", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export function Wordmark({ name, tagline, logoUrl, light, compact }: { name: string; tagline?: string; logoUrl?: string; light?: boolean; compact?: boolean }) {
  if (logoUrl)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logoUrl} alt={name} className={cn("w-auto", compact ? "h-7" : "h-9")} />;
  return (
    <span className={cn("flex flex-col items-center leading-none", light ? "text-ivory" : "text-charcoal")}>
      <span className={cn("font-serif font-normal tracking-[0.42em] transition-all duration-500", compact ? "text-[22px]" : "text-[26px] sm:text-[30px]")} style={{ marginRight: "-0.42em" }}>
        {name}
      </span>
      {tagline && !compact ? <span className="mt-1.5 text-[8.5px] uppercase tracking-[0.34em] text-current/60 opacity-60">{tagline}</span> : null}
    </span>
  );
}

export function AnnouncementBar({ messages }: { messages: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (messages.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % messages.length), 5000);
    return () => clearInterval(t);
  }, [messages.length]);
  if (!messages.length) return null;
  return (
    <div className="relative h-9 overflow-hidden bg-ink text-ivory">
      {messages.map((m, idx) => (
        <p
          key={idx}
          aria-hidden={idx !== i}
          className={cn(
            "absolute inset-0 flex items-center justify-center px-4 text-center text-[11px] tracking-[0.06em] text-ivory/85 transition-all duration-700 ease-luxe sm:px-6 sm:text-[11.5px] sm:tracking-[0.08em]",
            idx === i ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0",
          )}
        >
          <span className="truncate">{m}</span>
        </p>
      ))}
    </div>
  );
}

type Props = { brandName: string; tagline: string; logoUrl?: string; userName: string | null };

export function Header({ brandName, tagline, logoUrl, userName }: Props) {
  const { cart, setCartOpen } = useShop();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [pathname]);
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
  }, [menuOpen]);

  const count = cart?.count ?? 0;

  return (
    <>
      <header className={cn("sticky top-0 z-50 border-b transition-[background,border-color] duration-500", scrolled || searchOpen ? "border-charcoal/10 bg-ivory/95 backdrop-blur-md" : "border-transparent bg-ivory")}>
        <div className={cn("container-site grid grid-cols-[1fr_auto_1fr] items-center transition-[height] duration-500 ease-luxe", scrolled ? "h-16" : "h-[76px]")}>
          <div className="flex items-center gap-1">
            <button className="-ml-2 p-2 lg:hidden" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
              <Menu size={20} strokeWidth={1.3} />
            </button>
            <button className="hidden items-center gap-2.5 p-2 text-[12px] text-stone-600 transition-colors hover:text-charcoal lg:flex" onClick={() => setSearchOpen((v) => !v)} aria-expanded={searchOpen}>
              <Search size={17} strokeWidth={1.3} />
              <span>Search fragrances, notes, houses</span>
            </button>
          </div>
          <Link href="/" aria-label={`${brandName} home`} className="justify-self-center">
            <Wordmark name={brandName} tagline={tagline} logoUrl={logoUrl} compact={scrolled} />
          </Link>
          <nav className="flex items-center justify-end gap-0.5 sm:gap-1.5" aria-label="Account and bag">
            <button className="p-2 lg:hidden" aria-label="Search" onClick={() => setSearchOpen((v) => !v)}>
              <Search size={19} strokeWidth={1.3} />
            </button>
            <Link href={userName ? "/account" : "/account/login"} className="hidden p-2 sm:block" aria-label={userName ? `Account, ${userName}` : "Sign in"}>
              <User size={19} strokeWidth={1.3} />
            </Link>
            <Link href="/wishlist" className="hidden p-2 sm:block" aria-label="Wishlist">
              <Heart size={19} strokeWidth={1.3} />
            </Link>
            <button className="relative -mr-2 p-2" aria-label={`Shopping bag, ${count} items`} onClick={() => setCartOpen(true)}>
              <ShoppingBag size={19} strokeWidth={1.3} />
              <span className={cn("absolute right-0.5 top-0.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-charcoal px-1 text-[9.5px] font-medium text-ivory transition-transform duration-300", count ? "scale-100" : "scale-0")}>{count}</span>
            </button>
          </nav>
        </div>
        <nav aria-label="Main" className={cn("hidden overflow-hidden transition-[height,opacity] duration-500 ease-luxe lg:block", scrolled ? "h-0 opacity-0" : "h-11 opacity-100")}>
          <ul className="flex h-11 items-start justify-center gap-9">
            {NAV.map((n) => {
              const active = n.href === "/" ? pathname === "/" : pathname.startsWith(n.href.split("?")[0]!) && n.href.split("?")[0] !== "/shop";
              return (
                <li key={n.label}>
                  <Link href={n.href} className={cn("group relative text-[11px] uppercase tracking-[0.18em] transition-colors hover:text-charcoal", active ? "text-charcoal" : "text-stone-600")}>
                    {n.label}
                    <span className={cn("absolute -bottom-1.5 left-0 h-px w-full origin-left bg-gold transition-transform duration-500 ease-luxe group-hover:scale-x-100", active ? "scale-x-100" : "scale-x-0")} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        {searchOpen ? <SearchPanel onClose={() => setSearchOpen(false)} /> : null}
      </header>

      {/* Mobile menu */}
      <div className={cn("fixed inset-0 z-[60] lg:hidden", menuOpen ? "pointer-events-auto" : "pointer-events-none")} aria-hidden={!menuOpen}>
        <div className={cn("absolute inset-0 bg-ink/40 transition-opacity duration-500", menuOpen ? "opacity-100" : "opacity-0")} onClick={() => setMenuOpen(false)} />
        <div role="dialog" aria-label="Menu" className={cn("absolute inset-y-0 left-0 flex w-[min(88vw,420px)] flex-col bg-ivory transition-transform duration-500 ease-luxe", menuOpen ? "translate-x-0" : "-translate-x-full")}>
          <div className="flex h-16 items-center justify-between border-b border-charcoal/10 px-5">
            <Wordmark name={brandName} compact />
            <button aria-label="Close menu" className="-mr-2 p-2" onClick={() => setMenuOpen(false)}>
              <X size={20} strokeWidth={1.3} />
            </button>
          </div>
          <ul className="flex-1 overflow-y-auto px-6 py-6">
            {NAV.map((n, i) => (
              <li key={n.label} style={{ transitionDelay: menuOpen ? `${120 + i * 35}ms` : "0ms" }} className={cn("transition-all duration-500 ease-luxe", menuOpen ? "translate-x-0 opacity-100" : "-translate-x-3 opacity-0")}>
                <Link href={n.href} className="block border-b border-charcoal/[0.07] py-3.5 font-serif text-[28px] font-light leading-none">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="grid grid-cols-2 gap-px border-t border-charcoal/10 bg-charcoal/10 text-[12px]">
            <Link href={userName ? "/account" : "/account/login"} className="flex items-center gap-2 bg-ivory px-5 py-4">
              <User size={16} strokeWidth={1.3} /> {userName ? "My account" : "Sign in"}
            </Link>
            <Link href="/wishlist" className="flex items-center gap-2 bg-ivory px-5 py-4">
              <Heart size={16} strokeWidth={1.3} /> Wishlist
            </Link>
            <Link href="/fragrance-finder" className="col-span-2 bg-charcoal px-5 py-4 text-center text-[11px] uppercase tracking-luxe text-ivory">
              Find your fragrance
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}

type Result = { slug: string; name: string; brand: string | null; concentration: string; image: string | null; price: number };

function SearchPanel({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => inputRef.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  useEffect(() => {
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    setLoading(true);
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctl.signal })
        .then((r) => r.json())
        .then((d) => setResults(d.results ?? []))
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 180);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [q]);

  return (
    <div className="absolute inset-x-0 top-full animate-fadeIn border-b border-charcoal/10 bg-ivory shadow-[0_30px_60px_-40px_rgba(9,9,9,.4)]">
      <div className="container-site py-8">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (q.trim()) router.push(`/shop?q=${encodeURIComponent(q.trim())}`);
          }}
          className="flex items-center gap-4 border-b border-charcoal pb-3"
        >
          <Search size={20} strokeWidth={1.2} />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name, house or note, try “oud” or “vanilla”"
            className="flex-1 bg-transparent font-serif text-2xl font-light placeholder:text-stone-400 focus:outline-none sm:text-3xl"
            aria-label="Search"
          />
          <button type="button" onClick={onClose} aria-label="Close search" className="p-1">
            <X size={20} strokeWidth={1.2} />
          </button>
        </form>
        {q.trim().length < 2 ? (
          <div className="mt-6 flex flex-wrap items-center gap-2 text-[13px] text-stone-600">
            <span className="mr-2">Popular:</span>
            {["Oud", "Rose", "Vanilla", "Fresh", "Gift sets", "Long-lasting"].map((s) => (
              <button key={s} onClick={() => setQ(s)} className="border border-charcoal/15 px-3.5 py-1.5 transition-colors hover:border-charcoal">
                {s}
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-6">
            {!loading && !results.length ? <p className="text-sm text-stone-600">Nothing matches “{q}”. Try a note such as amber, bergamot or musk.</p> : null}
            <ul className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-6">
              {results.map((r) => (
                <li key={r.slug}>
                  <Link href={`/products/${r.slug}`} className="group block">
                    <div className="aspect-[4/5] overflow-hidden bg-champagne">
                      {r.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={r.image} alt="" className="h-full w-full object-cover transition-transform duration-700 ease-luxe group-hover:scale-[1.04]" />
                      ) : null}
                    </div>
                    <p className="mt-2.5 font-serif text-lg leading-tight">{r.name}</p>
                    <p className="text-[12px] text-stone-500">
                      {r.concentration}, {formatKES(r.price)}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
            {results.length ? (
              <Link href={`/shop?q=${encodeURIComponent(q)}`} className="link-underline mt-6">
                See all results
              </Link>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
