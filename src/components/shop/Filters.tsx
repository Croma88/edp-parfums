"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";

type Opt = { value: string; label: string; count?: number };
export type FacetGroups = {
  brands: Opt[];
  concentrations: Opt[];
  families: Opt[];
  occasions: Opt[];
};

const SORTS = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest arrivals" },
  { value: "bestselling", label: "Bestselling" },
  { value: "price-asc", label: "Price, low to high" },
  { value: "price-desc", label: "Price, high to low" },
  { value: "rating", label: "Highest rated" },
];

const PRICE_PRESETS = [
  { label: "Under KES 5,000", min: "", max: "5000" },
  { label: "KES 5,000 to 10,000", min: "5000", max: "10000" },
  { label: "KES 10,000 to 20,000", min: "10000", max: "20000" },
  { label: "Over KES 20,000", min: "20000", max: "" },
];

function useParamsState() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const set = (mut: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(sp.toString());
    mut(p);
    p.delete("page");
    start(() => router.push(`${pathname}${p.toString() ? `?${p}` : ""}`, { scroll: false }));
  };
  const list = (k: string) => (sp.get(k) ?? "").split(",").filter(Boolean);
  const toggle = (k: string, v: string) =>
    set((p) => {
      const cur = new Set((p.get(k) ?? "").split(",").filter(Boolean));
      if (cur.has(v)) cur.delete(v);
      else cur.add(v);
      if (cur.size) p.set(k, [...cur].join(","));
      else p.delete(k);
    });
  return { sp, set, list, toggle, pending };
}

export function SortSelect() {
  const { sp, set } = useParamsState();
  return (
    <label className="flex items-center gap-2 text-[13px] text-stone-600">
      <span className="hidden sm:inline">Sort by</span>
      <select
        value={sp.get("sort") ?? "featured"}
        onChange={(e) => set((p) => (e.target.value === "featured" ? p.delete("sort") : p.set("sort", e.target.value)))}
        className="cursor-pointer border-0 border-b border-charcoal/30 bg-transparent py-1 pr-6 text-[13px] text-charcoal focus:outline-none"
      >
        {SORTS.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Group({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-t border-charcoal/10 py-5">
      <button className="flex w-full items-center justify-between text-left text-[13px] font-medium" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {title}
        <span className="text-stone-400" aria-hidden>
          {open ? "−" : "+"}
        </span>
      </button>
      {open ? <div className="mt-4 space-y-2.5">{children}</div> : null}
    </div>
  );
}

function Check({ checked, onChange, label, count }: { checked: boolean; onChange: () => void; label: string; count?: number }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-[13.5px] text-stone-700 hover:text-charcoal">
      <input type="checkbox" checked={checked} onChange={onChange} className="peer sr-only" />
      <span className={cn("grid h-4 w-4 place-items-center border transition-colors peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-gold", checked ? "border-charcoal bg-charcoal" : "border-charcoal/30")}>
        {checked ? (
          <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden>
            <path d="M1.5 5.2l2.3 2.3L8.6 2.5" stroke="#F7F4EF" strokeWidth="1.4" fill="none" />
          </svg>
        ) : null}
      </span>
      <span className="flex-1">{label}</span>
      {count != null ? <span className="text-[12px] text-stone-400">{count}</span> : null}
    </label>
  );
}

function PriceRange() {
  const { sp, set } = useParamsState();
  const [min, setMin] = useState(sp.get("min") ?? "");
  const [max, setMax] = useState(sp.get("max") ?? "");
  useEffect(() => {
    setMin(sp.get("min") ?? "");
    setMax(sp.get("max") ?? "");
  }, [sp]);
  const apply = (a: string, b: string) =>
    set((p) => {
      if (a) p.set("min", a);
      else p.delete("min");
      if (b) p.set("max", b);
      else p.delete("max");
    });
  return (
    <div className="space-y-3">
      {PRICE_PRESETS.map((pr) => (
        <Check key={pr.label} label={pr.label} checked={(sp.get("min") ?? "") === pr.min && (sp.get("max") ?? "") === pr.max} onChange={() => apply(pr.min, pr.max)} />
      ))}
      <form
        className="flex items-center gap-2 pt-1"
        onSubmit={(e) => {
          e.preventDefault();
          apply(min, max);
        }}
      >
        <input inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))} placeholder="Min" aria-label="Minimum price" className="field h-9 px-2.5 py-0 text-[13px]" />
        <span className="text-stone-400">to</span>
        <input inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ""))} placeholder="Max" aria-label="Maximum price" className="field h-9 px-2.5 py-0 text-[13px]" />
        <button className="h-9 border border-charcoal px-3 text-[12px]">Go</button>
      </form>
    </div>
  );
}

function Panel({ facets, hideGender }: { facets: FacetGroups; hideGender?: boolean }) {
  const { list, toggle, sp, set } = useParamsState();
  return (
    <div>
      {!hideGender ? (
        <Group title="For">
          {[
            ["men", "Him"],
            ["women", "Her"],
            ["unisex", "Everyone (unisex)"],
          ].map(([v, l]) => (
            <Check key={v} label={l!} checked={list("gender").includes(v!)} onChange={() => toggle("gender", v!)} />
          ))}
        </Group>
      ) : null}
      <Group title="Fragrance family">
        {facets.families.map((o) => (
          <Check key={o.value} label={o.label} count={o.count} checked={list("family").includes(o.value)} onChange={() => toggle("family", o.value)} />
        ))}
      </Group>
      <Group title="Price">
        <PriceRange />
      </Group>
      <Group title="Concentration">
        {facets.concentrations.map((o) => (
          <Check key={o.value} label={o.label} count={o.count} checked={list("concentration").includes(o.value)} onChange={() => toggle("concentration", o.value)} />
        ))}
      </Group>
      <Group title="House" defaultOpen={false}>
        {facets.brands.map((o) => (
          <Check key={o.value} label={o.label} count={o.count} checked={list("brand").includes(o.value)} onChange={() => toggle("brand", o.value)} />
        ))}
      </Group>
      <Group title="Occasion" defaultOpen={false}>
        {facets.occasions.map((o) => (
          <Check key={o.value} label={o.label} count={o.count} checked={list("occasion").includes(o.value)} onChange={() => toggle("occasion", o.value)} />
        ))}
      </Group>
      <Group title="Availability">
        <Check label="In stock only" checked={sp.get("availability") === "in"} onChange={() => set((p) => (p.get("availability") === "in" ? p.delete("availability") : p.set("availability", "in")))} />
      </Group>
    </div>
  );
}

export function ActiveFilters() {
  const { sp, set, pending } = useParamsState();
  const chips: { key: string; value?: string; label: string }[] = [];
  for (const k of ["gender", "family", "concentration", "brand", "occasion"]) {
    (sp.get(k) ?? "")
      .split(",")
      .filter(Boolean)
      .forEach((v) => chips.push({ key: k, value: v, label: k === "gender" ? { men: "For him", women: "For her", unisex: "Unisex" }[v] ?? v : k === "brand" ? v.replace(/-/g, " ") : v }));
  }
  if (sp.get("min") || sp.get("max")) chips.push({ key: "price", label: `KES ${sp.get("min") || "0"} to ${sp.get("max") || "any"}` });
  if (sp.get("availability") === "in") chips.push({ key: "availability", label: "In stock" });
  if (sp.get("q")) chips.push({ key: "q", label: `“${sp.get("q")}”` });
  if (!chips.length) return pending ? <p className="text-[12px] text-stone-400">Updating</p> : null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((c) => (
        <button
          key={c.key + (c.value ?? "")}
          onClick={() =>
            set((p) => {
              if (c.key === "price") {
                p.delete("min");
                p.delete("max");
              } else if (c.value) {
                const rest = (p.get(c.key) ?? "").split(",").filter((x) => x && x !== c.value);
                if (rest.length) p.set(c.key, rest.join(","));
                else p.delete(c.key);
              } else p.delete(c.key);
            })
          }
          className="flex items-center gap-1.5 border border-charcoal/20 px-3 py-1.5 text-[12px] capitalize hover:border-charcoal"
        >
          {c.label} <X size={12} strokeWidth={1.4} />
        </button>
      ))}
      <button onClick={() => set((p) => ["gender", "family", "concentration", "brand", "occasion", "min", "max", "availability", "q"].forEach((k) => p.delete(k)))} className="ml-1 text-[12px] text-stone-500 underline underline-offset-4">
        Clear all
      </button>
    </div>
  );
}

export function Filters({ facets, hideGender, total }: { facets: FacetGroups; hideGender?: boolean; total: number }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);
  return (
    <>
      <aside className="hidden lg:block" aria-label="Filters">
        <Panel facets={facets} hideGender={hideGender} />
      </aside>
      <button onClick={() => setOpen(true)} className="flex items-center gap-2 text-[13px] lg:hidden">
        <SlidersHorizontal size={16} strokeWidth={1.3} /> Filter
      </button>
      {open ? (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-label="Filters">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[min(90vw,400px)] animate-fadeIn flex-col bg-ivory">
            <div className="flex items-center justify-between px-6 py-5">
              <p className="font-serif text-3xl">Filter</p>
              <button aria-label="Close filters" onClick={() => setOpen(false)}>
                <X size={20} strokeWidth={1.3} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6">
              <Panel facets={facets} hideGender={hideGender} />
            </div>
            <div className="border-t border-charcoal/10 p-5">
              <button className="btn-dark w-full" onClick={() => setOpen(false)}>
                Show {total} {total === 1 ? "fragrance" : "fragrances"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
