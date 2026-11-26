# Project memory

## Product intent & audience

- E-commerce perfume storefront with admin panel
- Storefront features: hero banner, categories, bestsellers, product catalog, promotions, customer testimonials
- Admin panel manages products, orders, users, delivery zones, promotions, site settings
- Supabase project ref: `ujxededgwbkiweuuugav`

## Brand personality & voice

- No explicit brand guidance provided yet; tone is neutral/professional by default

## Visual design & UX direction

- Next.js App Router with route groups: `(shop)` for storefront, admin panel separate
- Storefront layout queries site settings + current user on every page
- Homepage uses `force-dynamic` (changed from `revalidate = 0`)
- Root layout `generateMetadata` calls `getSettings()` for dynamic metadata

## Decisions, constraints & rationale

- **Database connection**: Uses `pg` (node-postgres) + Drizzle ORM with direct Postgres connection string, not Supabase JS client
- **Lazy DB init**: `db/index.ts` creates connection pool lazily (not at module load) to prevent build crashes when no DB env var is available
- **Env fallback**: `DATABASE_URL` falls back to `SUPABASE_DB_URL` if present
- **All pages dynamic**: `force-dynamic` added to root layout, shop layout, and homepage to avoid pre-rendering pages that query the DB at build time
- **Build tool**: Turbopack; webpack config hack retained in `next.config.ts` for EAGAIN resilience but not active
- **Admin login**: `admin@example.com` / `ChangeMe-2026` — password should be changed after first sign-in
- **Seed data**: 17 perfumes, 8 categories, 5 brands, delivery zones/rates, promotions, reviews/testimonials
- **Supabase connection string format (Session pooler)**: `postgresql://postgres.ujxededgwbkiweuuugav:[PASSWORD]@aws-0-[region].pooler.supabase.com:5432/postgres`

## Open questions & assumptions

- `SUPABASE_DB_URL` is **not** auto-injected by Bolt in this environment — must be set manually if used
- `.env` has `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` but no `DATABASE_URL` — user must add it manually from Supabase dashboard (Project Settings > Database > Connection string)
- Database password for direct Supabase Postgres connection was not available during setup; user needs to obtain it from Supabase dashboard
- No explicit brand/design direction has been provided by the user