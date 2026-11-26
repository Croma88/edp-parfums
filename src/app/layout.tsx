import type { Metadata, Viewport } from "next";
import "./globals.css";
import { getSettings } from "@/server/settings";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const base = process.env.APP_URL || "http://localhost:3000";
  return {
    metadataBase: new URL(base),
    title: { default: s.seo.title, template: `%s | ${s.brand.name}` },
    description: s.seo.description,
    keywords: s.seo.keywords,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      siteName: s.brand.name,
      locale: "en_KE",
      title: s.seo.title,
      description: s.seo.description,
      images: [{ url: s.seo.ogImage, width: 1600, height: 1000 }],
    },
    twitter: { card: "summary_large_image", title: s.seo.title, description: s.seo.description },
    icons: { icon: "/favicon.svg" },
  };
}

export const viewport: Viewport = { themeColor: "#F7F4EF", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-KE">
      <body>{children}</body>
    </html>
  );
}
