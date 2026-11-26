export const dynamic = "force-dynamic";

import { CartDrawer } from "@/components/shop/CartDrawer";
import { Footer } from "@/components/shop/Footer";
import { AnnouncementBar, Header } from "@/components/shop/Header";
import { QuickView } from "@/components/shop/QuickView";
import { ShopProvider } from "@/components/shop/ShopProvider";
import { getCurrentUser } from "@/server/auth";
import { getSettings } from "@/server/settings";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [s, user] = await Promise.all([getSettings(), getCurrentUser()]);
  return (
    <ShopProvider>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-charcoal focus:px-4 focus:py-2 focus:text-ivory">
        Skip to content
      </a>
      {s.announcement.enabled ? <AnnouncementBar messages={s.announcement.messages} /> : null}
      <Header brandName={s.brand.name} tagline={s.brand.tagline} logoUrl={s.brand.logoUrl} userName={user?.name ?? null} />
      <main id="main">{children}</main>
      <Footer s={s} />
      <CartDrawer />
      <QuickView />
    </ShopProvider>
  );
}
