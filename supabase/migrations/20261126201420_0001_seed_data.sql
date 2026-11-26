/*
# Seed initial catalog data

Populates the database with:
- 8 categories
- 5 brands
- 17 products with variants, images, stock movements, and category mappings
- 3 delivery zones with 5 delivery rates
- 4 promotions
- 3 featured testimonials/reviews
- 1 admin user (admin@example.com / ChangeMe-2026)

All inserts use ON CONFLICT DO NOTHING so re-running is safe.
*/

-- Categories
INSERT INTO "categories" ("slug", "name", "description", "image", "sort_order", "show_on_home", "is_collection", "is_active") VALUES
('mens-perfumes', 'Men''s Perfumes', 'Woods, leathers, vetivers and fresh aromatics for him.', '/images/categories/mens-perfumes.webp', 1, true, false, true),
('womens-perfumes', 'Women''s Perfumes', 'Florals, ambers and gourmands with lasting presence.', '/images/categories/womens-perfumes.webp', 2, true, false, true),
('unisex-fragrances', 'Unisex Fragrances', 'Compositions written for anyone who wears them.', '/images/categories/unisex-fragrances.webp', 3, true, false, true),
('luxury-collections', 'Luxury Collections', 'Extraits and parfums at their most concentrated.', '/images/categories/luxury-collections.webp', 4, true, true, true),
('gift-sets', 'Gift Sets', 'Coffrets and discovery sets, wrapped and ready to give.', '/images/categories/gift-sets.webp', 5, true, false, true),
('perfume-oils', 'Perfume Oils', 'Alcohol-free oils that sit close and last all day.', '/images/categories/perfume-oils.webp', 6, true, false, true),
('miniatures', 'Miniatures', 'Travel sizes and 10 ml editions to try before you commit.', '/images/categories/miniatures.webp', 7, true, false, true),
('body-mists', 'Body Mists', 'Light, layerable veils of scent for warm days.', '/images/categories/body-mists.webp', 8, true, false, true)
ON CONFLICT ("slug") DO NOTHING;

-- Brands
INSERT INTO "brands" ("name", "slug") VALUES
('Amani Atelier', 'amani-atelier'),
('Maison Lisière', 'maison-lisiere'),
('Casa Bergamo', 'casa-bergamo'),
('Dar Al Oud', 'dar-al-oud'),
('Nordvik', 'nordvik')
ON CONFLICT ("slug") DO NOTHING;

-- Products
INSERT INTO "products" ("slug", "name", "brand_id", "tagline", "description", "gender", "concentration", "family", "top_notes", "heart_notes", "base_notes", "longevity", "sillage", "occasions", "seasons", "tags", "is_featured", "is_bestseller", "is_new_arrival", "sold_count", "created_at")
SELECT 'savanna-dusk', 'Savanna Dusk', b.id, 'The hour the plains turn gold, and the air smells of warm bark and acacia.',
'Savanna Dusk opens with pink pepper and sun-warmed mandarin, then settles into acacia blossom and a quiet thread of Kenyan black tea.

The dry-down is myrrh, tonka and a soft vanilla that stays close to the skin well into the night. Our house signature, and the fragrance most often chosen as a gift.',
'unisex', 'Eau de Parfum', 'Amber', ARRAY['Pink pepper','Mandarin'], ARRAY['Acacia','Kenyan black tea'], ARRAY['Myrrh','Tonka bean','Vanilla'],
4, 3, ARRAY['Evening','Date night','Special occasion'], ARRAY['Cool evenings','All year'], ARRAY['signature','long-lasting','vanilla'],
true, true, false, 64, NOW() - INTERVAL '64 days'
FROM brands b WHERE b.name = 'Amani Atelier'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "products" ("slug", "name", "brand_id", "tagline", "description", "gender", "concentration", "family", "top_notes", "heart_notes", "base_notes", "longevity", "sillage", "occasions", "seasons", "tags", "is_featured", "is_bestseller", "is_new_arrival", "sold_count", "created_at")
SELECT 'lamu-tide', 'Lamu Tide', b.id, 'Salt on the skin, a dhow sail drying in the wind, lime on the jetty.',
'A clean, mineral fragrance inspired by mornings on the Lamu waterfront. Sea salt and lime are bright and immediate, softened by ambrette seed.

Driftwood and white musk give it a dry, sunlit finish that never turns sweet. Effortless in heat.',
'unisex', 'Eau de Parfum', 'Fresh', ARRAY['Sea salt','Lime'], ARRAY['Ambrette','Sage'], ARRAY['Driftwood','White musk'],
3, 2, ARRAY['Everyday','Office','Weekend'], ARRAY['Warm days'], ARRAY['fresh','aquatic','clean'],
false, true, false, 41, NOW() - INTERVAL '60 days'
FROM brands b WHERE b.name = 'Amani Atelier'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "products" ("slug", "name", "brand_id", "tagline", "description", "gender", "concentration", "family", "top_notes", "heart_notes", "base_notes", "longevity", "sillage", "occasions", "seasons", "tags", "is_featured", "is_bestseller", "is_new_arrival", "sold_count", "created_at")
SELECT 'karura-vetiver', 'Karura Vetiver', b.id, 'A walk under the Karura canopy after rain.',
'Grapefruit and green cardamom lift a smoky Haitian vetiver, sharpened by cypress. The base is cedar and a trace of oakmoss, crisp and unmistakably green.

Tailored enough for the boardroom, relaxed enough for the weekend.',
'men', 'Eau de Parfum', 'Woody', ARRAY['Grapefruit','Cardamom'], ARRAY['Vetiver','Cypress'], ARRAY['Cedarwood','Oakmoss'],
4, 3, ARRAY['Office','Everyday'], ARRAY['Rainy season','All year'], ARRAY['green','woody','office'],
false, true, false, 52, NOW() - INTERVAL '56 days'
FROM brands b WHERE b.name = 'Amani Atelier'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "products" ("slug", "name", "brand_id", "tagline", "description", "gender", "concentration", "family", "top_notes", "heart_notes", "base_notes", "longevity", "sillage", "occasions", "seasons", "tags", "is_featured", "is_bestseller", "is_new_arrival", "sold_count", "created_at")
SELECT 'vanilla-ember', 'Vanilla Ember', b.id, 'Vanilla, not as sugar, but as smoke and spice.',
'Bitter orange gives way to vanilla orchid and dark cacao. Tonka bean and smoked woods hold it all together, so it reads as warm and grown-up rather than sweet.

One of our longest-lasting compositions; two sprays carry it through the evening.',
'women', 'Eau de Parfum', 'Gourmand', ARRAY['Bitter orange'], ARRAY['Vanilla orchid','Cacao'], ARRAY['Tonka bean','Smoked woods'],
5, 4, ARRAY['Evening','Date night'], ARRAY['Cool evenings'], ARRAY['vanilla','gourmand','long-lasting'],
false, false, true, 12, NOW() - INTERVAL '3 days'
FROM brands b WHERE b.name = 'Amani Atelier'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "products" ("slug", "name", "brand_id", "tagline", "description", "gender", "concentration", "family", "top_notes", "heart_notes", "base_notes", "longevity", "sillage", "occasions", "seasons", "tags", "is_featured", "is_bestseller", "is_new_arrival", "sold_count", "created_at")
SELECT 'nuit-de-jasmin', 'Nuit de Jasmin', b.id, 'Jasmine at midnight, heavy and luminous.',
'Bergamot and pear open onto a heart of jasmine sambac and orange blossom, picked at night when their scent is strongest.

A base of clean musk and creamy sandalwood keeps the white flowers soft and wearable from morning to night.',
'women', 'Eau de Parfum', 'Floral', ARRAY['Bergamot','Pear'], ARRAY['Jasmine sambac','Orange blossom'], ARRAY['Musk','Sandalwood'],
4, 3, ARRAY['Everyday','Evening','Special occasion'], ARRAY['All year'], ARRAY['white floral','jasmine'],
true, true, false, 58, NOW() - INTERVAL '48 days'
FROM brands b WHERE b.name = 'Maison Lisière'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "products" ("slug", "name", "brand_id", "tagline", "description", "gender", "concentration", "family", "top_notes", "heart_notes", "base_notes", "longevity", "sillage", "occasions", "seasons", "tags", "is_featured", "is_bestseller", "is_new_arrival", "sold_count", "created_at")
SELECT 'rose-velours', 'Rose Velours', b.id, 'A rose in velvet, edged with saffron and oud.',
'Saffron and raspberry set the stage for a dense Turkish rose, deepened with patchouli and a measured touch of oud.

At extrait concentration it lasts from morning to the following day. Our most requested fragrance for weddings.',
'women', 'Extrait de Parfum', 'Floral', ARRAY['Saffron','Raspberry'], ARRAY['Turkish rose'], ARRAY['Patchouli','Oud'],
5, 4, ARRAY['Special occasion','Evening','Date night'], ARRAY['Cool evenings','All year'], ARRAY['rose','oud','wedding','long-lasting'],
true, true, false, 47, NOW() - INTERVAL '44 days'
FROM brands b WHERE b.name = 'Maison Lisière'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "products" ("slug", "name", "brand_id", "tagline", "description", "gender", "concentration", "family", "top_notes", "heart_notes", "base_notes", "longevity", "sillage", "occasions", "seasons", "tags", "is_featured", "is_bestseller", "is_new_arrival", "sold_count", "created_at")
SELECT 'ombre-cuir', 'Ombre Cuir', b.id, 'Supple leather, black pepper and iris.',
'Black pepper gives way to soft suede and powdery iris. Birch tar and labdanum add smoke and depth without heaviness.

A refined leather for evenings and cooler days.',
'men', 'Parfum', 'Leather', ARRAY['Black pepper'], ARRAY['Leather','Iris'], ARRAY['Birch tar','Labdanum'],
5, 3, ARRAY['Evening','Special occasion'], ARRAY['Cool evenings'], ARRAY['leather','iris'],
false, false, false, 19, NOW() - INTERVAL '40 days'
FROM brands b WHERE b.name = 'Maison Lisière'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "products" ("slug", "name", "brand_id", "tagline", "description", "gender", "concentration", "family", "top_notes", "heart_notes", "base_notes", "longevity", "sillage", "occasions", "seasons", "tags", "is_featured", "is_bestseller", "is_new_arrival", "sold_count", "created_at")
SELECT 'bergamo-1907', 'Bergamo 1907', b.id, 'A classic Italian cologne, bright as a Calabrian morning.',
'Bergamot, lemon and petitgrain, lifted by neroli and finished with white musk. Built the traditional way, to be splashed on generously.

Perfect after the gym, in the heat of the afternoon, or whenever you want to feel freshly showered.',
'unisex', 'Eau de Cologne', 'Citrus', ARRAY['Bergamot','Lemon','Petitgrain'], ARRAY['Neroli'], ARRAY['White musk'],
2, 2, ARRAY['Everyday','Weekend','Office'], ARRAY['Warm days'], ARRAY['citrus','cologne','fresh'],
false, false, false, 28, NOW() - INTERVAL '36 days'
FROM brands b WHERE b.name = 'Casa Bergamo'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "products" ("slug", "name", "brand_id", "tagline", "description", "gender", "concentration", "family", "top_notes", "heart_notes", "base_notes", "longevity", "sillage", "occasions", "seasons", "tags", "is_featured", "is_bestseller", "is_new_arrival", "sold_count", "created_at")
SELECT 'fico-verde', 'Fico Verde', b.id, 'Fig leaves crushed between your fingers.',
'Green fig leaf and basil open crisp and herbal, warming into milky fig and soft cedar. Unfussy, natural and quietly distinctive.',
'unisex', 'Eau de Toilette', 'Aromatic', ARRAY['Fig leaf','Basil'], ARRAY['Fig'], ARRAY['Cedarwood'],
3, 2, ARRAY['Everyday','Weekend'], ARRAY['Warm days','All year'], ARRAY['fig','green'],
false, false, true, 9, NOW() - INTERVAL '2 days'
FROM brands b WHERE b.name = 'Casa Bergamo'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "products" ("slug", "name", "brand_id", "tagline", "description", "gender", "concentration", "family", "top_notes", "heart_notes", "base_notes", "longevity", "sillage", "occasions", "seasons", "tags", "is_featured", "is_bestseller", "is_new_arrival", "sold_count", "created_at")
SELECT 'majlis-noir', 'Majlis Noir', b.id, 'Incense smoke curling through a gathering at night.',
'Saffron and rose open onto aged oud and frankincense. Amber and leather form a base that lingers on clothing for days.

A ceremonial fragrance, best worn sparingly and remembered long after.',
'men', 'Extrait de Parfum', 'Oud', ARRAY['Saffron','Rose'], ARRAY['Oud','Frankincense'], ARRAY['Amber','Leather'],
5, 5, ARRAY['Special occasion','Evening'], ARRAY['Cool evenings'], ARRAY['oud','incense','long-lasting'],
true, true, false, 39, NOW() - INTERVAL '32 days'
FROM brands b WHERE b.name = 'Dar Al Oud'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "products" ("slug", "name", "brand_id", "tagline", "description", "gender", "concentration", "family", "top_notes", "heart_notes", "base_notes", "longevity", "sillage", "occasions", "seasons", "tags", "is_featured", "is_bestseller", "is_new_arrival", "sold_count", "created_at")
SELECT 'amber-sultan', 'Amber Sultan', b.id, 'Resins and spice, glowing like embers.',
'Cinnamon and clove lead into benzoin and labdanum, rounded with vanilla and sandalwood. Rich, warm and generous.',
'unisex', 'Eau de Parfum', 'Amber', ARRAY['Cinnamon','Clove'], ARRAY['Benzoin','Labdanum'], ARRAY['Vanilla','Sandalwood'],
5, 4, ARRAY['Evening','Special occasion'], ARRAY['Cool evenings'], ARRAY['amber','spice'],
false, false, false, 22, NOW() - INTERVAL '28 days'
FROM brands b WHERE b.name = 'Dar Al Oud'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "products" ("slug", "name", "brand_id", "tagline", "description", "gender", "concentration", "family", "top_notes", "heart_notes", "base_notes", "longevity", "sillage", "occasions", "seasons", "tags", "is_featured", "is_bestseller", "is_new_arrival", "sold_count", "created_at")
SELECT 'oud-oil-royale', 'Oud Oil Royale', b.id, 'Pure oud oil, rolled on the wrist the traditional way.',
'An alcohol-free blend of Cambodian oud, rose and amber in a light carrier oil. It stays close to the skin and lasts all day; a drop on the wrist and behind the ears is enough.',
'unisex', 'Perfume Oil', 'Oud', ARRAY['Rose'], ARRAY['Cambodian oud'], ARRAY['Amber','Musk'],
5, 2, ARRAY['Everyday','Special occasion'], ARRAY['All year'], ARRAY['attar','alcohol-free','oud'],
false, false, false, 31, NOW() - INTERVAL '24 days'
FROM brands b WHERE b.name = 'Dar Al Oud'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "products" ("slug", "name", "brand_id", "tagline", "description", "gender", "concentration", "family", "top_notes", "heart_notes", "base_notes", "longevity", "sillage", "occasions", "seasons", "tags", "is_featured", "is_bestseller", "is_new_arrival", "sold_count", "created_at")
SELECT 'nordic-cedar', 'Nordic Cedar', b.id, 'Cold air, juniper and a cedar cabin.',
'Juniper and bergamot are cool and bracing; cedar and lavender give structure; ambroxan adds a clean, skin-like glow. An easy signature for every day.',
'men', 'Eau de Toilette', 'Woody', ARRAY['Juniper','Bergamot'], ARRAY['Cedarwood','Lavender'], ARRAY['Ambroxan'],
3, 3, ARRAY['Office','Everyday'], ARRAY['All year'], ARRAY['fresh','woody'],
false, false, false, 26, NOW() - INTERVAL '20 days'
FROM brands b WHERE b.name = 'Nordvik'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "products" ("slug", "name", "brand_id", "tagline", "description", "gender", "concentration", "family", "top_notes", "heart_notes", "base_notes", "longevity", "sillage", "occasions", "seasons", "tags", "is_featured", "is_bestseller", "is_new_arrival", "sold_count", "created_at")
SELECT 'snow-musk', 'Snow Musk', b.id, 'Freshly laundered linen and the softest musk.',
'Sparkling aldehydes and pear melt into white musk and iris, finished with cashmere wood. Clean, intimate and endlessly wearable.',
'women', 'Eau de Parfum', 'Fresh', ARRAY['Aldehydes','Pear'], ARRAY['White musk','Iris'], ARRAY['Cashmere wood'],
3, 2, ARRAY['Everyday','Office'], ARRAY['All year'], ARRAY['musk','clean','skin scent'],
false, false, true, 14, NOW() - INTERVAL '1 day'
FROM brands b WHERE b.name = 'Nordvik'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "products" ("slug", "name", "brand_id", "tagline", "description", "gender", "concentration", "family", "top_notes", "heart_notes", "base_notes", "longevity", "sillage", "occasions", "seasons", "tags", "is_featured", "is_bestseller", "is_new_arrival", "sold_count", "created_at")
SELECT 'coastal-fig-body-mist', 'Coastal Fig', b.id, 'A light veil of fig and sea air.',
'A soft body mist of fig, coconut water and sea air. Spray freely after a shower or layer under Fico Verde.',
'women', 'Body Mist', 'Fresh', ARRAY['Sea air'], ARRAY['Fig'], ARRAY['Coconut water','Musk'],
1, 1, ARRAY['Everyday','Weekend'], ARRAY['Warm days'], ARRAY['mist','layering'],
false, false, false, 17, NOW() - INTERVAL '16 days'
FROM brands b WHERE b.name = 'Casa Bergamo'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "products" ("slug", "name", "brand_id", "tagline", "description", "gender", "concentration", "family", "top_notes", "heart_notes", "base_notes", "longevity", "sillage", "occasions", "seasons", "tags", "is_featured", "is_bestseller", "is_new_arrival", "sold_count", "created_at")
SELECT 'atelier-discovery-set', 'Atelier Discovery Set', b.id, 'Five Amani fragrances in 10 ml, to find your signature.',
'Savanna Dusk, Lamu Tide, Karura Vetiver, Vanilla Ember and Nuit de Jasmin in 10 ml sprays, presented in our ivory box.

The cost of the set is credited against a full bottle of any fragrance within 60 days.',
'unisex', 'Gift Set', 'Amber', ARRAY['Assorted'], ARRAY['Assorted'], ARRAY['Assorted'],
3, 3, ARRAY['Special occasion'], ARRAY['All year'], ARRAY['gift','discovery','set'],
true, false, false, 33, NOW() - INTERVAL '12 days'
FROM brands b WHERE b.name = 'Amani Atelier'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "products" ("slug", "name", "brand_id", "tagline", "description", "gender", "concentration", "family", "top_notes", "heart_notes", "base_notes", "longevity", "sillage", "occasions", "seasons", "tags", "is_featured", "is_bestseller", "is_new_arrival", "sold_count", "created_at")
SELECT 'rose-velours-coffret', 'Rose Velours Coffret', b.id, 'The extrait with a matching scented body cream.',
'A 50 ml Rose Velours Extrait de Parfum with a 100 ml body cream in the same accord, hand-wrapped with ribbon. The most-gifted coffret in our boutique.',
'women', 'Gift Set', 'Floral', ARRAY['Saffron','Raspberry'], ARRAY['Turkish rose'], ARRAY['Patchouli','Oud'],
5, 4, ARRAY['Special occasion'], ARRAY['All year'], ARRAY['gift','rose','coffret'],
false, false, false, 11, NOW() - INTERVAL '8 days'
FROM brands b WHERE b.name = 'Maison Lisière'
ON CONFLICT ("slug") DO NOTHING;

-- Product variants using a DO block with explicit per-variant stock movement inserts
DO $$
DECLARE
  p_id uuid;
  v_rec RECORD;
BEGIN
  -- Savanna Dusk
  SELECT id INTO p_id FROM products WHERE slug = 'savanna-dusk' LIMIT 1;
  IF p_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM product_variants WHERE product_id = p_id) THEN
    INSERT INTO product_variants (product_id, label, size_ml, sku, price, stock, sort_order) VALUES
    (p_id, '10 ml', 10, 'SANDUS-10', 3900, 30, 0),
    (p_id, '50 ml', 50, 'SANDUS-50', 12500, 24, 1),
    (p_id, '100 ml', 100, 'SANDUS-100', 18900, 12, 2);
    FOR v_rec IN SELECT id, stock FROM product_variants WHERE product_id = p_id LOOP
      INSERT INTO stock_movements (variant_id, change, balance_after, reason, note) VALUES (v_rec.id, v_rec.stock, v_rec.stock, 'initial', 'Opening stock');
    END LOOP;
  END IF;

  -- Lamu Tide
  SELECT id INTO p_id FROM products WHERE slug = 'lamu-tide' LIMIT 1;
  IF p_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM product_variants WHERE product_id = p_id) THEN
    INSERT INTO product_variants (product_id, label, size_ml, sku, price, stock, sort_order) VALUES
    (p_id, '50 ml', 50, 'LAMTID-50', 11800, 18, 0),
    (p_id, '100 ml', 100, 'LAMTID-100', 17500, 9, 1);
    FOR v_rec IN SELECT id, stock FROM product_variants WHERE product_id = p_id LOOP
      INSERT INTO stock_movements (variant_id, change, balance_after, reason, note) VALUES (v_rec.id, v_rec.stock, v_rec.stock, 'initial', 'Opening stock');
    END LOOP;
  END IF;

  -- Karura Vetiver
  SELECT id INTO p_id FROM products WHERE slug = 'karura-vetiver' LIMIT 1;
  IF p_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM product_variants WHERE product_id = p_id) THEN
    INSERT INTO product_variants (product_id, label, size_ml, sku, price, stock, sort_order) VALUES
    (p_id, '50 ml', 50, 'KARVET-50', 13200, 16, 0),
    (p_id, '100 ml', 100, 'KARVET-100', 19800, 4, 1);
    FOR v_rec IN SELECT id, stock FROM product_variants WHERE product_id = p_id LOOP
      INSERT INTO stock_movements (variant_id, change, balance_after, reason, note) VALUES (v_rec.id, v_rec.stock, v_rec.stock, 'initial', 'Opening stock');
    END LOOP;
  END IF;

  -- Vanilla Ember
  SELECT id INTO p_id FROM products WHERE slug = 'vanilla-ember' LIMIT 1;
  IF p_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM product_variants WHERE product_id = p_id) THEN
    INSERT INTO product_variants (product_id, label, size_ml, sku, price, stock, sort_order) VALUES
    (p_id, '50 ml', 50, 'VANEMB-50', 12900, 20, 0),
    (p_id, '100 ml', 100, 'VANEMB-100', 19400, 10, 1);
    FOR v_rec IN SELECT id, stock FROM product_variants WHERE product_id = p_id LOOP
      INSERT INTO stock_movements (variant_id, change, balance_after, reason, note) VALUES (v_rec.id, v_rec.stock, v_rec.stock, 'initial', 'Opening stock');
    END LOOP;
  END IF;

  -- Nuit de Jasmin
  SELECT id INTO p_id FROM products WHERE slug = 'nuit-de-jasmin' LIMIT 1;
  IF p_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM product_variants WHERE product_id = p_id) THEN
    INSERT INTO product_variants (product_id, label, size_ml, sku, price, stock, sort_order) VALUES
    (p_id, '10 ml', 10, 'NUIJAS-10', 3600, 25, 0),
    (p_id, '30 ml', 30, 'NUIJAS-30', 9800, 22, 1),
    (p_id, '75 ml', 75, 'NUIJAS-75', 16900, 14, 2);
    FOR v_rec IN SELECT id, stock FROM product_variants WHERE product_id = p_id LOOP
      INSERT INTO stock_movements (variant_id, change, balance_after, reason, note) VALUES (v_rec.id, v_rec.stock, v_rec.stock, 'initial', 'Opening stock');
    END LOOP;
  END IF;

  -- Rose Velours
  SELECT id INTO p_id FROM products WHERE slug = 'rose-velours' LIMIT 1;
  IF p_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM product_variants WHERE product_id = p_id) THEN
    INSERT INTO product_variants (product_id, label, size_ml, sku, price, stock, sort_order) VALUES
    (p_id, '50 ml', 50, 'ROSVEL-50', 21500, 11, 0);
    FOR v_rec IN SELECT id, stock FROM product_variants WHERE product_id = p_id LOOP
      INSERT INTO stock_movements (variant_id, change, balance_after, reason, note) VALUES (v_rec.id, v_rec.stock, v_rec.stock, 'initial', 'Opening stock');
    END LOOP;
  END IF;

  -- Ombre Cuir
  SELECT id INTO p_id FROM products WHERE slug = 'ombre-cuir' LIMIT 1;
  IF p_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM product_variants WHERE product_id = p_id) THEN
    INSERT INTO product_variants (product_id, label, size_ml, sku, price, stock, sort_order) VALUES
    (p_id, '75 ml', 75, 'OMBCUI-75', 19500, 8, 0);
    FOR v_rec IN SELECT id, stock FROM product_variants WHERE product_id = p_id LOOP
      INSERT INTO stock_movements (variant_id, change, balance_after, reason, note) VALUES (v_rec.id, v_rec.stock, v_rec.stock, 'initial', 'Opening stock');
    END LOOP;
  END IF;

  -- Bergamo 1907
  SELECT id INTO p_id FROM products WHERE slug = 'bergamo-1907' LIMIT 1;
  IF p_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM product_variants WHERE product_id = p_id) THEN
    INSERT INTO product_variants (product_id, label, size_ml, sku, price, stock, sort_order) VALUES
    (p_id, '100 ml', 100, 'BER190-100', 8900, 26, 0),
    (p_id, '200 ml', 200, 'BER190-200', 13500, 12, 1);
    FOR v_rec IN SELECT id, stock FROM product_variants WHERE product_id = p_id LOOP
      INSERT INTO stock_movements (variant_id, change, balance_after, reason, note) VALUES (v_rec.id, v_rec.stock, v_rec.stock, 'initial', 'Opening stock');
    END LOOP;
  END IF;

  -- Fico Verde
  SELECT id INTO p_id FROM products WHERE slug = 'fico-verde' LIMIT 1;
  IF p_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM product_variants WHERE product_id = p_id) THEN
    INSERT INTO product_variants (product_id, label, size_ml, sku, price, stock, sort_order) VALUES
    (p_id, '50 ml', 50, 'FICVER-50', 7900, 17, 0),
    (p_id, '100 ml', 100, 'FICVER-100', 11900, 10, 1);
    FOR v_rec IN SELECT id, stock FROM product_variants WHERE product_id = p_id LOOP
      INSERT INTO stock_movements (variant_id, change, balance_after, reason, note) VALUES (v_rec.id, v_rec.stock, v_rec.stock, 'initial', 'Opening stock');
    END LOOP;
  END IF;

  -- Majlis Noir
  SELECT id INTO p_id FROM products WHERE slug = 'majlis-noir' LIMIT 1;
  IF p_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM product_variants WHERE product_id = p_id) THEN
    INSERT INTO product_variants (product_id, label, size_ml, sku, price, stock, sort_order) VALUES
    (p_id, '10 ml', 10, 'MAJNOI-10', 6500, 15, 0),
    (p_id, '50 ml', 50, 'MAJNOI-50', 26500, 6, 1);
    FOR v_rec IN SELECT id, stock FROM product_variants WHERE product_id = p_id LOOP
      INSERT INTO stock_movements (variant_id, change, balance_after, reason, note) VALUES (v_rec.id, v_rec.stock, v_rec.stock, 'initial', 'Opening stock');
    END LOOP;
  END IF;

  -- Amber Sultan
  SELECT id INTO p_id FROM products WHERE slug = 'amber-sultan' LIMIT 1;
  IF p_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM product_variants WHERE product_id = p_id) THEN
    INSERT INTO product_variants (product_id, label, size_ml, sku, price, compare_at_price, stock, sort_order) VALUES
    (p_id, '75 ml', 75, 'AMBSUL-75', 18200, 21000, 9, 0);
    FOR v_rec IN SELECT id, stock FROM product_variants WHERE product_id = p_id LOOP
      INSERT INTO stock_movements (variant_id, change, balance_after, reason, note) VALUES (v_rec.id, v_rec.stock, v_rec.stock, 'initial', 'Opening stock');
    END LOOP;
  END IF;

  -- Oud Oil Royale
  SELECT id INTO p_id FROM products WHERE slug = 'oud-oil-royale' LIMIT 1;
  IF p_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM product_variants WHERE product_id = p_id) THEN
    INSERT INTO product_variants (product_id, label, size_ml, sku, price, stock, sort_order) VALUES
    (p_id, '12 ml', 12, 'OUDOIL-12', 9500, 20, 0);
    FOR v_rec IN SELECT id, stock FROM product_variants WHERE product_id = p_id LOOP
      INSERT INTO stock_movements (variant_id, change, balance_after, reason, note) VALUES (v_rec.id, v_rec.stock, v_rec.stock, 'initial', 'Opening stock');
    END LOOP;
  END IF;

  -- Nordic Cedar
  SELECT id INTO p_id FROM products WHERE slug = 'nordic-cedar' LIMIT 1;
  IF p_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM product_variants WHERE product_id = p_id) THEN
    INSERT INTO product_variants (product_id, label, size_ml, sku, price, stock, sort_order) VALUES
    (p_id, '50 ml', 50, 'NORCED-50', 8400, 21, 0),
    (p_id, '100 ml', 100, 'NORCED-100', 12600, 3, 1);
    FOR v_rec IN SELECT id, stock FROM product_variants WHERE product_id = p_id LOOP
      INSERT INTO stock_movements (variant_id, change, balance_after, reason, note) VALUES (v_rec.id, v_rec.stock, v_rec.stock, 'initial', 'Opening stock');
    END LOOP;
  END IF;

  -- Snow Musk
  SELECT id INTO p_id FROM products WHERE slug = 'snow-musk' LIMIT 1;
  IF p_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM product_variants WHERE product_id = p_id) THEN
    INSERT INTO product_variants (product_id, label, size_ml, sku, price, stock, sort_order) VALUES
    (p_id, '50 ml', 50, 'SNOMUS-50', 10900, 19, 0);
    FOR v_rec IN SELECT id, stock FROM product_variants WHERE product_id = p_id LOOP
      INSERT INTO stock_movements (variant_id, change, balance_after, reason, note) VALUES (v_rec.id, v_rec.stock, v_rec.stock, 'initial', 'Opening stock');
    END LOOP;
  END IF;

  -- Coastal Fig Body Mist
  SELECT id INTO p_id FROM products WHERE slug = 'coastal-fig-body-mist' LIMIT 1;
  IF p_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM product_variants WHERE product_id = p_id) THEN
    INSERT INTO product_variants (product_id, label, size_ml, sku, price, stock, sort_order) VALUES
    (p_id, '200 ml', 200, 'COAFIG-200', 3900, 40, 0);
    FOR v_rec IN SELECT id, stock FROM product_variants WHERE product_id = p_id LOOP
      INSERT INTO stock_movements (variant_id, change, balance_after, reason, note) VALUES (v_rec.id, v_rec.stock, v_rec.stock, 'initial', 'Opening stock');
    END LOOP;
  END IF;

  -- Atelier Discovery Set
  SELECT id INTO p_id FROM products WHERE slug = 'atelier-discovery-set' LIMIT 1;
  IF p_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM product_variants WHERE product_id = p_id) THEN
    INSERT INTO product_variants (product_id, label, size_ml, sku, price, stock, sort_order) VALUES
    (p_id, '5 x 10 ml', NULL, 'ATEDIS-SET', 8500, 25, 0);
    FOR v_rec IN SELECT id, stock FROM product_variants WHERE product_id = p_id LOOP
      INSERT INTO stock_movements (variant_id, change, balance_after, reason, note) VALUES (v_rec.id, v_rec.stock, v_rec.stock, 'initial', 'Opening stock');
    END LOOP;
  END IF;

  -- Rose Velours Coffret
  SELECT id INTO p_id FROM products WHERE slug = 'rose-velours-coffret' LIMIT 1;
  IF p_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM product_variants WHERE product_id = p_id) THEN
    INSERT INTO product_variants (product_id, label, size_ml, sku, price, stock, sort_order) VALUES
    (p_id, 'Coffret', NULL, 'ROSVEL-COFFRET', 24800, 7, 0);
    FOR v_rec IN SELECT id, stock FROM product_variants WHERE product_id = p_id LOOP
      INSERT INTO stock_movements (variant_id, change, balance_after, reason, note) VALUES (v_rec.id, v_rec.stock, v_rec.stock, 'initial', 'Opening stock');
    END LOOP;
  END IF;
END $$;

-- Product images
INSERT INTO product_images (product_id, url, alt, sort_order, width, height)
SELECT p.id, '/images/products/' || p.slug || '-1.webp', p.name || ' bottle', 0, 1200, 1500
FROM products p
WHERE NOT EXISTS (SELECT 1 FROM product_images pi WHERE pi.product_id = p.id AND pi.sort_order = 0)
ON CONFLICT DO NOTHING;

INSERT INTO product_images (product_id, url, alt, sort_order, width, height)
SELECT p.id, '/images/products/' || p.slug || '-2.webp', p.name || ' styled with flowers and stone', 1, 1200, 1500
FROM products p
WHERE NOT EXISTS (SELECT 1 FROM product_images pi WHERE pi.product_id = p.id AND pi.sort_order = 1)
ON CONFLICT DO NOTHING;

-- Product-category mappings
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'unisex-fragrances' WHERE p.slug = 'savanna-dusk'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'miniatures' WHERE p.slug = 'savanna-dusk'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'unisex-fragrances' WHERE p.slug = 'lamu-tide'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'mens-perfumes' WHERE p.slug = 'karura-vetiver'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'womens-perfumes' WHERE p.slug = 'vanilla-ember'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'womens-perfumes' WHERE p.slug = 'nuit-de-jasmin'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'miniatures' WHERE p.slug = 'nuit-de-jasmin'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'womens-perfumes' WHERE p.slug = 'rose-velours'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'luxury-collections' WHERE p.slug = 'rose-velours'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'mens-perfumes' WHERE p.slug = 'ombre-cuir'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'luxury-collections' WHERE p.slug = 'ombre-cuir'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'unisex-fragrances' WHERE p.slug = 'bergamo-1907'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'unisex-fragrances' WHERE p.slug = 'fico-verde'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'mens-perfumes' WHERE p.slug = 'majlis-noir'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'luxury-collections' WHERE p.slug = 'majlis-noir'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'miniatures' WHERE p.slug = 'majlis-noir'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'unisex-fragrances' WHERE p.slug = 'amber-sultan'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'perfume-oils' WHERE p.slug = 'oud-oil-royale'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'mens-perfumes' WHERE p.slug = 'nordic-cedar'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'womens-perfumes' WHERE p.slug = 'snow-musk'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'body-mists' WHERE p.slug = 'coastal-fig-body-mist'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'gift-sets' WHERE p.slug = 'atelier-discovery-set'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'miniatures' WHERE p.slug = 'atelier-discovery-set'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'gift-sets' WHERE p.slug = 'rose-velours-coffret'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'womens-perfumes' WHERE p.slug = 'rose-velours-coffret'
ON CONFLICT DO NOTHING;
INSERT INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p JOIN categories c ON c.slug = 'luxury-collections' WHERE p.slug = 'rose-velours-coffret'
ON CONFLICT DO NOTHING;

-- Delivery zones and rates
INSERT INTO delivery_zones (name, counties, sort_order) VALUES
('Nairobi', ARRAY['Nairobi'], 1),
('Greater Nairobi', ARRAY['Kiambu','Machakos','Kajiado','Murang''a'], 2),
('Rest of Kenya', ARRAY[]::text[], 3)
ON CONFLICT DO NOTHING;

INSERT INTO delivery_rates (zone_id, name, description, fee, free_over, eta_label, sort_order)
SELECT dz.id, 'Same-day rider', 'Orders confirmed before 2 pm', 350, 5000, 'Today, or next morning after 2 pm', 1
FROM delivery_zones dz WHERE dz.name = 'Nairobi'
ON CONFLICT DO NOTHING;

INSERT INTO delivery_rates (zone_id, name, fee, eta_label, sort_order)
SELECT dz.id, 'Express, within 3 hours', 750, 'Within 3 hours, 8 am to 6 pm', 2
FROM delivery_zones dz WHERE dz.name = 'Nairobi'
ON CONFLICT DO NOTHING;

INSERT INTO delivery_rates (zone_id, name, description, fee, eta_label, sort_order)
SELECT dz.id, 'Collect from the atelier', 'Westlands', 0, 'Ready in 2 hours', 3
FROM delivery_zones dz WHERE dz.name = 'Nairobi'
ON CONFLICT DO NOTHING;

INSERT INTO delivery_rates (zone_id, name, fee, free_over, eta_label, sort_order)
SELECT dz.id, 'Next-day rider', 500, 7500, 'Next business day', 1
FROM delivery_zones dz WHERE dz.name = 'Greater Nairobi'
ON CONFLICT DO NOTHING;

INSERT INTO delivery_rates (zone_id, name, description, fee, free_over, eta_label, sort_order)
SELECT dz.id, 'Courier', 'Via G4S or Wells Fargo', 600, 10000, '1 to 3 business days', 1
FROM delivery_zones dz WHERE dz.name = 'Rest of Kenya'
ON CONFLICT DO NOTHING;

-- Promotions
INSERT INTO promotions (name, code, type, value, scope, first_order_only, per_customer_limit, max_discount, description)
VALUES ('Welcome offer', 'KARIBU10', 'percentage', 10, 'store', true, 1, 3000, '10% off a first order, capped at KES 3,000')
ON CONFLICT (code) DO NOTHING;

INSERT INTO promotions (name, type, value, scope, category_ids, badge_label, ends_at, show_badge)
SELECT 'Gifting season', 'percentage', 15, 'category', ARRAY[cat.id], 'Gifting −15%', NOW() + INTERVAL '40 days', true
FROM categories cat WHERE cat.slug = 'gift-sets'
ON CONFLICT DO NOTHING;

INSERT INTO promotions (name, code, type, value, scope, min_subtotal, usage_limit)
VALUES ('Spend 20,000, save 2,000', 'AMANI2000', 'fixed', 2000, 'store', 20000, 200)
ON CONFLICT (code) DO NOTHING;

INSERT INTO promotions (name, type, value, scope, category_ids, badge_label, show_badge)
SELECT 'Body mist pairs', 'bogo', 0, 'category', ARRAY[cat.id], 'Buy one, get one', true
FROM categories cat WHERE cat.slug = 'body-mists'
ON CONFLICT DO NOTHING;

-- Featured reviews/testimonials
INSERT INTO reviews (product_id, author_name, author_location, rating, body, status, is_featured, is_verified, created_at)
SELECT p.id, 'Wanjiru Kamau', 'Kileleshwa', 5, 'Savanna Dusk is the first perfume I have been stopped and asked about. It lasts from my morning school run to dinner.', 'approved', true, true, NOW() - INTERVAL '9 days'
FROM products p WHERE p.slug = 'savanna-dusk'
ON CONFLICT DO NOTHING;

INSERT INTO reviews (product_id, author_name, author_location, rating, body, status, is_featured, is_verified, created_at)
SELECT p.id, 'Brian Otieno', 'Kisumu', 5, 'Ordered Karura Vetiver on Monday, paid by M-Pesa and it was in Kisumu on Wednesday. Beautifully wrapped and exactly as described.', 'approved', true, true, NOW() - INTERVAL '18 days'
FROM products p WHERE p.slug = 'karura-vetiver'
ON CONFLICT DO NOTHING;

INSERT INTO reviews (product_id, author_name, author_location, rating, body, status, is_featured, is_verified, created_at)
SELECT p.id, 'Amina Hassan', 'Mombasa', 5, 'I sent the Rose Velours coffret to my sister for her wedding with a handwritten note. She cried. Thank you for making it so easy.', 'approved', true, true, NOW() - INTERVAL '27 days'
FROM products p WHERE p.slug = 'rose-velours-coffret'
ON CONFLICT DO NOTHING;

-- Update product rating averages
UPDATE products p SET rating_avg = COALESCE(r.a, 0), rating_count = COALESCE(r.n, 0)
FROM (SELECT product_id, ROUND(AVG(rating)::numeric, 2) AS a, COUNT(*) AS n FROM reviews WHERE status = 'approved' GROUP BY product_id) r
WHERE r.product_id = p.id;

-- Admin user
INSERT INTO users (email, name, role, password_hash)
VALUES ('admin@example.com', 'Store Administrator', 'admin', '$2b$12$0YbEUM1CF78WRAvU.XjHFOFgAzAllPVlNs/jv5LhAypb7I.uGVgzm')
ON CONFLICT DO NOTHING;
