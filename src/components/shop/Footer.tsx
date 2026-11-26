import Link from "next/link";
import type { SiteSettings } from "@/server/settings-defaults";
import { Wordmark } from "./Header";
import { NewsletterForm } from "./Newsletter";

export function Footer({ s }: { s: SiteSettings }) {
  const socials = (
    [
      ["Instagram", s.social.instagram],
      ["TikTok", s.social.tiktok],
      ["Facebook", s.social.facebook],
      ["X", s.social.x],
      ["YouTube", s.social.youtube],
    ] as const
  ).filter(([, url]) => !!url);
  const year = new Date().getFullYear();
  return (
    <footer className="bg-ink text-ivory">
      <div className="container-site grid gap-14 pb-12 pt-20 lg:grid-cols-[1.3fr_2fr]">
        <div className="max-w-sm">
          <div className="inline-block">
            <Wordmark name={s.brand.name} tagline={s.brand.tagline} logoUrl={s.brand.logoUrl} light />
          </div>
          <p className="mt-7 text-[14px] leading-relaxed text-ivory/60">{s.footer.about}</p>
          <div className="mt-10">
            <p className="mb-1 font-serif text-2xl">{s.newsletter.heading}</p>
            <NewsletterForm source="footer" dark />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-10 sm:grid-cols-4">
          {s.footer.columns.map((col) => (
            <div key={col.title}>
              <h3 className="mb-5 font-sans text-[13px] font-medium text-ivory">{col.title}</h3>
              <ul className="space-y-3 text-[13.5px] text-ivory/60">
                {col.links.map((l) => (
                  <li key={l.href + l.label}>
                    <Link href={l.href} className="transition-colors hover:text-ivory">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="col-span-2 sm:col-span-1">
            <h3 className="mb-5 font-sans text-[13px] font-medium text-ivory">Visit us</h3>
            <address className="space-y-3 text-[13.5px] not-italic text-ivory/60">
              <p>{s.contact.address}</p>
              <p>{s.contact.hours}</p>
              <p>
                <a href={`tel:${s.contact.phone.replace(/\s/g, "")}`} className="hover:text-ivory">
                  {s.contact.phone}
                </a>
              </p>
              <p>
                <a href={`mailto:${s.contact.email}`} className="break-all hover:text-ivory">
                  {s.contact.email}
                </a>
              </p>
            </address>
          </div>
        </div>
      </div>
      <div className="container-site flex flex-col gap-6 border-t border-ivory/10 py-7 text-[12.5px] text-ivory/50 md:flex-row md:items-center md:justify-between">
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {socials.map(([label, url]) => (
            <li key={label}>
              <a href={url} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-ivory">
                {label}
              </a>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-3">
          <span>We accept</span>
          <span className="border border-ivory/25 px-2.5 py-1 text-[10.5px] font-medium tracking-[0.14em] text-ivory/80">M-PESA</span>
        </div>
        <p>{s.footer.copyright.replace("{year}", String(year))}</p>
      </div>
    </footer>
  );
}
