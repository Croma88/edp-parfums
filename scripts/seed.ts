/**
 * Seeds a fresh database with a starter catalogue, categories, delivery zones, promotions,
 * testimonials and the first administrator. Safe to re-run: existing rows are left alone.
 *
 *   ADMIN_EMAIL=you@shop.co.ke ADMIN_PASSWORD='a-strong-pass1' npm run db:seed
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/db/schema";

const url = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL!;
const pool = new Pool({ connectionString: url, ssl: /sslmode=require|supabase\.co|neon\.tech/.test(url) ? { rejectUnauthorized: false } : undefined });
const db = drizzle(pool, { schema });
const { brands, categories, products, productVariants, productImages, productCategories, deliveryZones, deliveryRates, promotions, reviews, users, stockMovements } = schema;

const CATS = [
  { slug: "mens-perfumes", name: "Men's Perfumes", description: "Woods, leathers, vetivers and fresh aromatics for him.", sortOrder: 1 },
  { slug: "womens-perfumes", name: "Women's Perfumes", description: "Florals, ambers and gourmands with lasting presence.", sortOrder: 2 },
  { slug: "unisex-fragrances", name: "Unisex Fragrances", description: "Compositions written for anyone who wears them.", sortOrder: 3 },
  { slug: "luxury-collections", name: "Luxury Collections", description: "Extraits and parfums at their most concentrated.", sortOrder: 4, isCollection: true },
  { slug: "gift-sets", name: "Gift Sets", description: "Coffrets and discovery sets, wrapped and ready to give.", sortOrder: 5 },
  { slug: "perfume-oils", name: "Perfume Oils", description: "Alcohol-free oils that sit close and last all day.", sortOrder: 6 },
  { slug: "miniatures", name: "Miniatures", description: "Travel sizes and 10 ml editions to try before you commit.", sortOrder: 7 },
  { slug: "body-mists", name: "Body Mists", description: "Light, layerable veils of scent for warm days.", sortOrder: 8 },
];

const BRANDS = ["Amani Atelier", "Maison Lisière", "Casa Bergamo", "Dar Al Oud", "Nordvik"];

type P = {
  slug: string;
  name: string;
  brand: string;
  tagline: string;
  description: string;
  gender: "men" | "women" | "unisex";
  concentration: (typeof schema.concentrationEnum.enumValues)[number];
  family: string;
  top: string[];
  heart: string[];
  base: string[];
  longevity: number;
  sillage: number;
  occasions: string[];
  seasons: string[];
  tags: string[];
  cats: string[];
  flags?: { featured?: boolean; bestseller?: boolean; new?: boolean };
  sold?: number;
  variants: { label: string; ml: number | null; price: number; compareAt?: number; stock: number }[];
};

const PRODUCTS: P[] = [
  {
    slug: "savanna-dusk", name: "Savanna Dusk", brand: "Amani Atelier", tagline: "The hour the plains turn gold, and the air smells of warm bark and acacia.",
    description: "Savanna Dusk opens with pink pepper and sun-warmed mandarin, then settles into acacia blossom and a quiet thread of Kenyan black tea.\n\nThe dry-down is myrrh, tonka and a soft vanilla that stays close to the skin well into the night. Our house signature, and the fragrance most often chosen as a gift.",
    gender: "unisex", concentration: "Eau de Parfum", family: "Amber", top: ["Pink pepper", "Mandarin"], heart: ["Acacia", "Kenyan black tea"], base: ["Myrrh", "Tonka bean", "Vanilla"],
    longevity: 4, sillage: 3, occasions: ["Evening", "Date night", "Special occasion"], seasons: ["Cool evenings", "All year"], tags: ["signature", "long-lasting", "vanilla"],
    cats: ["unisex-fragrances", "miniatures"], flags: { featured: true, bestseller: true }, sold: 64,
    variants: [{ label: "10 ml", ml: 10, price: 3900, stock: 30 }, { label: "50 ml", ml: 50, price: 12500, stock: 24 }, { label: "100 ml", ml: 100, price: 18900, stock: 12 }],
  },
  {
    slug: "lamu-tide", name: "Lamu Tide", brand: "Amani Atelier", tagline: "Salt on the skin, a dhow sail drying in the wind, lime on the jetty.",
    description: "A clean, mineral fragrance inspired by mornings on the Lamu waterfront. Sea salt and lime are bright and immediate, softened by ambrette seed.\n\nDriftwood and white musk give it a dry, sunlit finish that never turns sweet. Effortless in heat.",
    gender: "unisex", concentration: "Eau de Parfum", family: "Fresh", top: ["Sea salt", "Lime"], heart: ["Ambrette", "Sage"], base: ["Driftwood", "White musk"],
    longevity: 3, sillage: 2, occasions: ["Everyday", "Office", "Weekend"], seasons: ["Warm days"], tags: ["fresh", "aquatic", "clean"],
    cats: ["unisex-fragrances"], flags: { bestseller: true }, sold: 41,
    variants: [{ label: "50 ml", ml: 50, price: 11800, stock: 18 }, { label: "100 ml", ml: 100, price: 17500, stock: 9 }],
  },
  {
    slug: "karura-vetiver", name: "Karura Vetiver", brand: "Amani Atelier", tagline: "A walk under the Karura canopy after rain.",
    description: "Grapefruit and green cardamom lift a smoky Haitian vetiver, sharpened by cypress. The base is cedar and a trace of oakmoss, crisp and unmistakably green.\n\nTailored enough for the boardroom, relaxed enough for the weekend.",
    gender: "men", concentration: "Eau de Parfum", family: "Woody", top: ["Grapefruit", "Cardamom"], heart: ["Vetiver", "Cypress"], base: ["Cedarwood", "Oakmoss"],
    longevity: 4, sillage: 3, occasions: ["Office", "Everyday"], seasons: ["Rainy season", "All year"], tags: ["green", "woody", "office"],
    cats: ["mens-perfumes"], flags: { bestseller: true }, sold: 52,
    variants: [{ label: "50 ml", ml: 50, price: 13200, stock: 16 }, { label: "100 ml", ml: 100, price: 19800, stock: 4 }],
  },
  {
    slug: "vanilla-ember", name: "Vanilla Ember", brand: "Amani Atelier", tagline: "Vanilla, not as sugar, but as smoke and spice.",
    description: "Bitter orange gives way to vanilla orchid and dark cacao. Tonka bean and smoked woods hold it all together, so it reads as warm and grown-up rather than sweet.\n\nOne of our longest-lasting compositions; two sprays carry it through the evening.",
    gender: "women", concentration: "Eau de Parfum", family: "Gourmand", top: ["Bitter orange"], heart: ["Vanilla orchid", "Cacao"], base: ["Tonka bean", "Smoked woods"],
    longevity: 5, sillage: 4, occasions: ["Evening", "Date night"], seasons: ["Cool evenings"], tags: ["vanilla", "gourmand", "long-lasting"],
    cats: ["womens-perfumes"], flags: { new: true }, sold: 12,
    variants: [{ label: "50 ml", ml: 50, price: 12900, stock: 20 }, { label: "100 ml", ml: 100, price: 19400, stock: 10 }],
  },
  {
    slug: "nuit-de-jasmin", name: "Nuit de Jasmin", brand: "Maison Lisière", tagline: "Jasmine at midnight, heavy and luminous.",
    description: "Bergamot and pear open onto a heart of jasmine sambac and orange blossom, picked at night when their scent is strongest.\n\nA base of clean musk and creamy sandalwood keeps the white flowers soft and wearable from morning to night.",
    gender: "women", concentration: "Eau de Parfum", family: "Floral", top: ["Bergamot", "Pear"], heart: ["Jasmine sambac", "Orange blossom"], base: ["Musk", "Sandalwood"],
    longevity: 4, sillage: 3, occasions: ["Everyday", "Evening", "Special occasion"], seasons: ["All year"], tags: ["white floral", "jasmine"],
    cats: ["womens-perfumes", "miniatures"], flags: { featured: true, bestseller: true }, sold: 58,
    variants: [{ label: "10 ml", ml: 10, price: 3600, stock: 25 }, { label: "30 ml", ml: 30, price: 9800, stock: 22 }, { label: "75 ml", ml: 75, price: 16900, stock: 14 }],
  },
  {
    slug: "rose-velours", name: "Rose Velours", brand: "Maison Lisière", tagline: "A rose in velvet, edged with saffron and oud.",
    description: "Saffron and raspberry set the stage for a dense Turkish rose, deepened with patchouli and a measured touch of oud.\n\nAt extrait concentration it lasts from morning to the following day. Our most requested fragrance for weddings.",
    gender: "women", concentration: "Extrait de Parfum", family: "Floral", top: ["Saffron", "Raspberry"], heart: ["Turkish rose"], base: ["Patchouli", "Oud"],
    longevity: 5, sillage: 4, occasions: ["Special occasion", "Evening", "Date night"], seasons: ["Cool evenings", "All year"], tags: ["rose", "oud", "wedding", "long-lasting"],
    cats: ["womens-perfumes", "luxury-collections"], flags: { featured: true, bestseller: true }, sold: 47,
    variants: [{ label: "50 ml", ml: 50, price: 21500, stock: 11 }],
  },
  {
    slug: "ombre-cuir", name: "Ombre Cuir", brand: "Maison Lisière", tagline: "Supple leather, black pepper and iris.",
    description: "Black pepper gives way to soft suede and powdery iris. Birch tar and labdanum add smoke and depth without heaviness.\n\nA refined leather for evenings and cooler days.",
    gender: "men", concentration: "Parfum", family: "Leather", top: ["Black pepper"], heart: ["Leather", "Iris"], base: ["Birch tar", "Labdanum"],
    longevity: 5, sillage: 3, occasions: ["Evening", "Special occasion"], seasons: ["Cool evenings"], tags: ["leather", "iris"],
    cats: ["mens-perfumes", "luxury-collections"], sold: 19,
    variants: [{ label: "75 ml", ml: 75, price: 19500, stock: 8 }],
  },
  {
    slug: "bergamo-1907", name: "Bergamo 1907", brand: "Casa Bergamo", tagline: "A classic Italian cologne, bright as a Calabrian morning.",
    description: "Bergamot, lemon and petitgrain, lifted by neroli and finished with white musk. Built the traditional way, to be splashed on generously.\n\nPerfect after the gym, in the heat of the afternoon, or whenever you want to feel freshly showered.",
    gender: "unisex", concentration: "Eau de Cologne", family: "Citrus", top: ["Bergamot", "Lemon", "Petitgrain"], heart: ["Neroli"], base: ["White musk"],
    longevity: 2, sillage: 2, occasions: ["Everyday", "Weekend", "Office"], seasons: ["Warm days"], tags: ["citrus", "cologne", "fresh"],
    cats: ["unisex-fragrances"], sold: 28,
    variants: [{ label: "100 ml", ml: 100, price: 8900, stock: 26 }, { label: "200 ml", ml: 200, price: 13500, stock: 12 }],
  },
  {
    slug: "fico-verde", name: "Fico Verde", brand: "Casa Bergamo", tagline: "Fig leaves crushed between your fingers.",
    description: "Green fig leaf and basil open crisp and herbal, warming into milky fig and soft cedar. Unfussy, natural and quietly distinctive.",
    gender: "unisex", concentration: "Eau de Toilette", family: "Aromatic", top: ["Fig leaf", "Basil"], heart: ["Fig"], base: ["Cedarwood"],
    longevity: 3, sillage: 2, occasions: ["Everyday", "Weekend"], seasons: ["Warm days", "All year"], tags: ["fig", "green"],
    cats: ["unisex-fragrances"], flags: { new: true }, sold: 9,
    variants: [{ label: "50 ml", ml: 50, price: 7900, stock: 17 }, { label: "100 ml", ml: 100, price: 11900, stock: 10 }],
  },
  {
    slug: "majlis-noir", name: "Majlis Noir", brand: "Dar Al Oud", tagline: "Incense smoke curling through a gathering at night.",
    description: "Saffron and rose open onto aged oud and frankincense. Amber and leather form a base that lingers on clothing for days.\n\nA ceremonial fragrance, best worn sparingly and remembered long after.",
    gender: "men", concentration: "Extrait de Parfum", family: "Oud", top: ["Saffron", "Rose"], heart: ["Oud", "Frankincense"], base: ["Amber", "Leather"],
    longevity: 5, sillage: 5, occasions: ["Special occasion", "Evening"], seasons: ["Cool evenings"], tags: ["oud", "incense", "long-lasting"],
    cats: ["mens-perfumes", "luxury-collections", "miniatures"], flags: { featured: true, bestseller: true }, sold: 39,
    variants: [{ label: "10 ml", ml: 10, price: 6500, stock: 15 }, { label: "50 ml", ml: 50, price: 26500, stock: 6 }],
  },
  {
    slug: "amber-sultan", name: "Amber Sultan", brand: "Dar Al Oud", tagline: "Resins and spice, glowing like embers.",
    description: "Cinnamon and clove lead into benzoin and labdanum, rounded with vanilla and sandalwood. Rich, warm and generous.",
    gender: "unisex", concentration: "Eau de Parfum", family: "Amber", top: ["Cinnamon", "Clove"], heart: ["Benzoin", "Labdanum"], base: ["Vanilla", "Sandalwood"],
    longevity: 5, sillage: 4, occasions: ["Evening", "Special occasion"], seasons: ["Cool evenings"], tags: ["amber", "spice"],
    cats: ["unisex-fragrances"], sold: 22,
    variants: [{ label: "75 ml", ml: 75, price: 18200, compareAt: 21000, stock: 9 }],
  },
  {
    slug: "oud-oil-royale", name: "Oud Oil Royale", brand: "Dar Al Oud", tagline: "Pure oud oil, rolled on the wrist the traditional way.",
    description: "An alcohol-free blend of Cambodian oud, rose and amber in a light carrier oil. It stays close to the skin and lasts all day; a drop on the wrist and behind the ears is enough.",
    gender: "unisex", concentration: "Perfume Oil", family: "Oud", top: ["Rose"], heart: ["Cambodian oud"], base: ["Amber", "Musk"],
    longevity: 5, sillage: 2, occasions: ["Everyday", "Special occasion"], seasons: ["All year"], tags: ["attar", "alcohol-free", "oud"],
    cats: ["perfume-oils"], sold: 31,
    variants: [{ label: "12 ml", ml: 12, price: 9500, stock: 20 }],
  },
  {
    slug: "nordic-cedar", name: "Nordic Cedar", brand: "Nordvik", tagline: "Cold air, juniper and a cedar cabin.",
    description: "Juniper and bergamot are cool and bracing; cedar and lavender give structure; ambroxan adds a clean, skin-like glow. An easy signature for every day.",
    gender: "men", concentration: "Eau de Toilette", family: "Woody", top: ["Juniper", "Bergamot"], heart: ["Cedarwood", "Lavender"], base: ["Ambroxan"],
    longevity: 3, sillage: 3, occasions: ["Office", "Everyday"], seasons: ["All year"], tags: ["fresh", "woody"],
    cats: ["mens-perfumes"], sold: 26,
    variants: [{ label: "50 ml", ml: 50, price: 8400, stock: 21 }, { label: "100 ml", ml: 100, price: 12600, stock: 3 }],
  },
  {
    slug: "snow-musk", name: "Snow Musk", brand: "Nordvik", tagline: "Freshly laundered linen and the softest musk.",
    description: "Sparkling aldehydes and pear melt into white musk and iris, finished with cashmere wood. Clean, intimate and endlessly wearable.",
    gender: "women", concentration: "Eau de Parfum", family: "Fresh", top: ["Aldehydes", "Pear"], heart: ["White musk", "Iris"], base: ["Cashmere wood"],
    longevity: 3, sillage: 2, occasions: ["Everyday", "Office"], seasons: ["All year"], tags: ["musk", "clean", "skin scent"],
    cats: ["womens-perfumes"], flags: { new: true }, sold: 14,
    variants: [{ label: "50 ml", ml: 50, price: 10900, stock: 19 }],
  },
  {
    slug: "coastal-fig-body-mist", name: "Coastal Fig", brand: "Casa Bergamo", tagline: "A light veil of fig and sea air.",
    description: "A soft body mist of fig, coconut water and sea air. Spray freely after a shower or layer under Fico Verde.",
    gender: "women", concentration: "Body Mist", family: "Fresh", top: ["Sea air"], heart: ["Fig"], base: ["Coconut water", "Musk"],
    longevity: 1, sillage: 1, occasions: ["Everyday", "Weekend"], seasons: ["Warm days"], tags: ["mist", "layering"],
    cats: ["body-mists"], sold: 17,
    variants: [{ label: "200 ml", ml: 200, price: 3900, stock: 40 }],
  },
  {
    slug: "atelier-discovery-set", name: "Atelier Discovery Set", brand: "Amani Atelier", tagline: "Five Amani fragrances in 10 ml, to find your signature.",
    description: "Savanna Dusk, Lamu Tide, Karura Vetiver, Vanilla Ember and Nuit de Jasmin in 10 ml sprays, presented in our ivory box.\n\nThe cost of the set is credited against a full bottle of any fragrance within 60 days.",
    gender: "unisex", concentration: "Gift Set", family: "Amber", top: ["Assorted"], heart: ["Assorted"], base: ["Assorted"],
    longevity: 3, sillage: 3, occasions: ["Special occasion"], seasons: ["All year"], tags: ["gift", "discovery", "set"],
    cats: ["gift-sets", "miniatures"], flags: { featured: true }, sold: 33,
    variants: [{ label: "5 x 10 ml", ml: null, price: 8500, stock: 25 }],
  },
  {
    slug: "rose-velours-coffret", name: "Rose Velours Coffret", brand: "Maison Lisière", tagline: "The extrait with a matching scented body cream.",
    description: "A 50 ml Rose Velours Extrait de Parfum with a 100 ml body cream in the same accord, hand-wrapped with ribbon. The most-gifted coffret in our boutique.",
    gender: "women", concentration: "Gift Set", family: "Floral", top: ["Saffron", "Raspberry"], heart: ["Turkish rose"], base: ["Patchouli", "Oud"],
    longevity: 5, sillage: 4, occasions: ["Special occasion"], seasons: ["All year"], tags: ["gift", "rose", "coffret"],
    cats: ["gift-sets", "womens-perfumes", "luxury-collections"], sold: 11,
    variants: [{ label: "Coffret", ml: null, price: 24800, stock: 7 }],
  },
];

const TESTIMONIALS = [
  { authorName: "Wanjiru Kamau", authorLocation: "Kileleshwa", rating: 5, body: "Savanna Dusk is the first perfume I have been stopped and asked about. It lasts from my morning school run to dinner.", product: "savanna-dusk" },
  { authorName: "Brian Otieno", authorLocation: "Kisumu", rating: 5, body: "Ordered Karura Vetiver on Monday, paid by M-Pesa and it was in Kisumu on Wednesday. Beautifully wrapped and exactly as described.", product: "karura-vetiver" },
  { authorName: "Amina Hassan", authorLocation: "Mombasa", rating: 5, body: "I sent the Rose Velours coffret to my sister for her wedding with a handwritten note. She cried. Thank you for making it so easy.", product: "rose-velours-coffret" },
];

async function main() {
  // categories
  for (const c of CATS) {
    await db.insert(categories).values({ ...c, image: `/images/categories/${c.slug}.webp` }).onConflictDoNothing({ target: categories.slug });
  }
  const catRows = await db.select().from(categories);
  const catId = (slug: string) => catRows.find((c) => c.slug === slug)!.id;

  for (const b of BRANDS) {
    await db.insert(brands).values({ name: b, slug: b.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-") }).onConflictDoNothing({ target: brands.slug });
  }
  const brandRows = await db.select().from(brands);

  let created = 0;
  for (const [i, p] of PRODUCTS.entries()) {
    const exists = await db.select({ id: products.id }).from(products).where(eq(products.slug, p.slug)).limit(1);
    if (exists[0]) continue;
    const [row] = await db
      .insert(products)
      .values({
        slug: p.slug,
        name: p.name,
        brandId: brandRows.find((b) => b.name === p.brand)?.id,
        tagline: p.tagline,
        description: p.description,
        gender: p.gender,
        concentration: p.concentration,
        family: p.family,
        topNotes: p.top,
        heartNotes: p.heart,
        baseNotes: p.base,
        longevity: p.longevity,
        sillage: p.sillage,
        occasions: p.occasions,
        seasons: p.seasons,
        tags: p.tags,
        isFeatured: !!p.flags?.featured,
        isBestseller: !!p.flags?.bestseller,
        isNewArrival: !!p.flags?.new,
        soldCount: p.sold ?? 0,
        createdAt: new Date(Date.now() - (PRODUCTS.length - i) * 86400_000 * (p.flags?.new ? 0.2 : 4)),
      })
      .returning();
    for (const [vi, v] of p.variants.entries()) {
      const sku = `${p.slug.split("-").map((w) => w.slice(0, 3)).join("").toUpperCase()}-${v.ml ?? "SET"}`;
      const [vr] = await db.insert(productVariants).values({ productId: row!.id, label: v.label, sizeMl: v.ml, sku, price: v.price, compareAtPrice: v.compareAt ?? null, stock: v.stock, sortOrder: vi }).returning();
      await db.insert(stockMovements).values({ variantId: vr!.id, change: v.stock, balanceAfter: v.stock, reason: "initial", note: "Opening stock" });
    }
    await db.insert(productImages).values([
      { productId: row!.id, url: `/images/products/${p.slug}-1.webp`, alt: `${p.name} ${p.concentration} bottle`, sortOrder: 0, width: 1200, height: 1500 },
      { productId: row!.id, url: `/images/products/${p.slug}-2.webp`, alt: `${p.name} styled with flowers and stone`, sortOrder: 1, width: 1200, height: 1500 },
    ]);
    await db.insert(productCategories).values(p.cats.map((c) => ({ productId: row!.id, categoryId: catId(c) })));
    created++;
  }

  // delivery
  const zoneCount = await db.select({ n: sql<number>`count(*)::int` }).from(deliveryZones);
  if (!zoneCount[0]?.n) {
    const [nbi] = await db.insert(deliveryZones).values({ name: "Nairobi", counties: ["Nairobi"], sortOrder: 1 }).returning();
    const [metro] = await db.insert(deliveryZones).values({ name: "Greater Nairobi", counties: ["Kiambu", "Machakos", "Kajiado", "Murang'a"], sortOrder: 2 }).returning();
    const [rest] = await db.insert(deliveryZones).values({ name: "Rest of Kenya", counties: [], sortOrder: 3 }).returning();
    await db.insert(deliveryRates).values([
      { zoneId: nbi!.id, name: "Same-day rider", description: "Orders confirmed before 2 pm", fee: 350, freeOver: 5000, etaLabel: "Today, or next morning after 2 pm", sortOrder: 1 },
      { zoneId: nbi!.id, name: "Express, within 3 hours", fee: 750, etaLabel: "Within 3 hours, 8 am to 6 pm", sortOrder: 2 },
      { zoneId: nbi!.id, name: "Collect from the atelier", description: "Westlands", fee: 0, etaLabel: "Ready in 2 hours", sortOrder: 3 },
      { zoneId: metro!.id, name: "Next-day rider", fee: 500, freeOver: 7500, etaLabel: "Next business day", sortOrder: 1 },
      { zoneId: rest!.id, name: "Courier", description: "Via G4S or Wells Fargo", fee: 600, freeOver: 10000, etaLabel: "1 to 3 business days", sortOrder: 1 },
    ]);
  }

  // promotions
  const promoCount = await db.select({ n: sql<number>`count(*)::int` }).from(promotions);
  if (!promoCount[0]?.n) {
    await db.insert(promotions).values([
      { name: "Welcome offer", code: "KARIBU10", type: "percentage", value: 10, scope: "store", firstOrderOnly: true, perCustomerLimit: 1, maxDiscount: 3000, description: "10% off a first order, capped at KES 3,000" },
      { name: "Gifting season", type: "percentage", value: 15, scope: "category", categoryIds: [catId("gift-sets")], badgeLabel: "Gifting −15%", endsAt: new Date(Date.now() + 40 * 86400_000), showBadge: true },
      { name: "Spend 20,000, save 2,000", code: "AMANI2000", type: "fixed", value: 2000, scope: "store", minSubtotal: 20000, usageLimit: 200 },
      { name: "Body mist pairs", type: "bogo", value: 0, scope: "category", categoryIds: [catId("body-mists")], badgeLabel: "Buy one, get one", showBadge: true },
    ]);
  }

  // testimonials
  const reviewCount = await db.select({ n: sql<number>`count(*)::int` }).from(reviews);
  if (!reviewCount[0]?.n) {
    const prods = await db.select({ id: products.id, slug: products.slug }).from(products);
    for (const [i, t] of TESTIMONIALS.entries()) {
      const pid = prods.find((p) => p.slug === t.product)?.id ?? null;
      await db.insert(reviews).values({ productId: pid, authorName: t.authorName, authorLocation: t.authorLocation, rating: t.rating, body: t.body, status: "approved", isFeatured: true, isVerified: true, createdAt: new Date(Date.now() - (i + 1) * 9 * 86400_000) });
    }
    await pool.query(`update products p set rating_avg = coalesce(r.a,0), rating_count = coalesce(r.n,0) from (select product_id, round(avg(rating)::numeric,2) a, count(*) n from reviews where status='approved' group by product_id) r where r.product_id = p.id`);
  }

  // first administrator
  const email = (process.env.ADMIN_EMAIL || "admin@example.com").toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "ChangeMe-2026";
  const admin = await db.select().from(users).where(sql`lower(${users.email}) = ${email}`).limit(1);
  if (!admin[0]) {
    await db.insert(users).values({ email, name: process.env.ADMIN_NAME || "Store Administrator", role: "admin", passwordHash: await bcrypt.hash(password, 12) });
    console.log(`✓ Administrator created: ${email} / ${process.env.ADMIN_PASSWORD ? "(password from ADMIN_PASSWORD)" : password}`);
    if (!process.env.ADMIN_PASSWORD) console.log("  Change this password immediately after signing in.");
  }

  console.log(`✓ Seed complete: ${created} products added, ${CATS.length} categories, delivery zones, promotions and testimonials.`);
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
