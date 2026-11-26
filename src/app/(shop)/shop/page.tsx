import type { Metadata } from "next";
import { Listing, type SP } from "@/components/shop/Listing";

const TITLES: Record<string, [string, string]> = {
  men: ["Men's fragrances", "Original men's perfumes in Kenya, from fresh daily scents to rich evening oud."],
  women: ["Women's fragrances", "Original women's perfumes online in Kenya: florals, ambers and long-lasting signatures."],
  unisex: ["Unisex fragrances", "Fragrances composed for anyone: woods, musks, citrus and incense."],
};

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  const sp = await searchParams;
  const g = typeof sp.gender === "string" && !sp.gender.includes(",") ? TITLES[sp.gender] : undefined;
  return {
    title: g?.[0] ?? (sp.q ? `Search: ${sp.q}` : "Shop all fragrances"),
    description: g?.[1] ?? "Shop original luxury perfumes in Kenya. Filter by family, concentration, house and price. M-Pesa checkout and same-day Nairobi delivery.",
    alternates: { canonical: g ? `/shop?gender=${sp.gender}` : "/shop" },
    robots: sp.q ? { index: false } : undefined,
  };
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const g = typeof sp.gender === "string" && !sp.gender.includes(",") ? TITLES[sp.gender] : undefined;
  return (
    <>
      <header className="container-site pb-10 pt-12 sm:pt-16">
        <h1 className="text-[48px] sm:text-[64px]">{sp.q ? <>Results for &ldquo;{sp.q}&rdquo;</> : g?.[0] ?? "The collection"}</h1>
        <p className="mt-3 max-w-xl text-[15px] text-stone-600">{g?.[1] ?? "Every fragrance we carry, chosen one by one. Filter by what you love, or by the moment you are dressing for."}</p>
      </header>
      <Listing sp={sp} basePath="/shop" />
    </>
  );
}
