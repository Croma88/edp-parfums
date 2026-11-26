import Link from "next/link";
import { Suspense } from "react";
import { toArray } from "@/lib/utils";
import { getFacets, queryCatalog, type CatalogQuery } from "@/server/catalog";
import { ActiveFilters, Filters, SortSelect } from "./Filters";
import { ProductCard } from "./ProductCard";

export type SP = Record<string, string | string[] | undefined>;

export function parseQuery(sp: SP, fixed: Partial<CatalogQuery> = {}): CatalogQuery {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined));
  const num = (k: string) => {
    const v = Number(one(k));
    return Number.isFinite(v) && one(k) ? v : undefined;
  };
  return {
    q: one("q")?.slice(0, 80),
    gender: toArray(one("gender")),
    brand: toArray(one("brand")),
    concentration: toArray(one("concentration")),
    family: toArray(one("family")),
    occasion: toArray(one("occasion")),
    min: num("min"),
    max: num("max"),
    availability: one("availability") === "in" ? "in" : "all",
    sort: (one("sort") as CatalogQuery["sort"]) ?? "featured",
    page: num("page") ?? 1,
    perPage: 12,
    ...fixed,
  };
}

export async function Listing({ sp, fixed, basePath, hideGender, empty }: { sp: SP; fixed?: Partial<CatalogQuery>; basePath: string; hideGender?: boolean; empty?: React.ReactNode }) {
  const query = parseQuery(sp, fixed);
  const [res, facets] = await Promise.all([queryCatalog(query), getFacets()]);
  const pageHref = (n: number) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === "string" && k !== "page") p.set(k, v);
    if (n > 1) p.set("page", String(n));
    return `${basePath}${p.toString() ? `?${p}` : ""}`;
  };

  return (
    <div className="container-site grid gap-10 pb-24 lg:grid-cols-[240px_1fr] lg:gap-14">
      <Suspense>
        <Filters facets={facets} hideGender={hideGender} total={res.total} />
      </Suspense>
      <div>
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-charcoal/10 pb-4 lg:border-t lg:pt-5">
          <p className="text-[13px] text-stone-600">
            {res.total} {res.total === 1 ? "fragrance" : "fragrances"}
          </p>
          <Suspense>
            <SortSelect />
          </Suspense>
        </div>
        <div className="mt-4">
          <Suspense>
            <ActiveFilters />
          </Suspense>
        </div>
        {res.items.length ? (
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-6 md:grid-cols-3 xl:grid-cols-4">
            {res.items.map((p, i) => (
              <ProductCard key={p.id} p={p} priority={i < 4} sizes="(min-width:1280px) 18vw, (min-width:768px) 28vw, 50vw" />
            ))}
          </div>
        ) : (
          <div className="py-24 text-center">
            {empty ?? (
              <>
                <p className="font-serif text-3xl">No fragrances match these filters</p>
                <p className="mt-3 text-[14px] text-stone-600">Remove a filter or two, or let the Fragrance Finder suggest something.</p>
                <Link href="/fragrance-finder" className="btn-outline mt-8">
                  Take the Fragrance Finder
                </Link>
              </>
            )}
          </div>
        )}
        {res.pages > 1 ? (
          <nav className="mt-16 flex items-center justify-center gap-1" aria-label="Pagination">
            {res.page > 1 ? (
              <Link href={pageHref(res.page - 1)} className="px-3 py-2 text-[13px] hover:underline" rel="prev">
                Previous
              </Link>
            ) : null}
            {Array.from({ length: res.pages }, (_, i) => i + 1).map((n) => (
              <Link key={n} href={pageHref(n)} aria-current={n === res.page ? "page" : undefined} className={n === res.page ? "grid h-9 w-9 place-items-center bg-charcoal text-[13px] text-ivory" : "grid h-9 w-9 place-items-center text-[13px] hover:bg-champagne"}>
                {n}
              </Link>
            ))}
            {res.page < res.pages ? (
              <Link href={pageHref(res.page + 1)} className="px-3 py-2 text-[13px] hover:underline" rel="next">
                Next
              </Link>
            ) : null}
          </nav>
        ) : null}
      </div>
    </div>
  );
}
