import Link from "next/link";
import { ActionForm, Submit } from "@/components/admin/ui";
import { PageHeader } from "@/components/admin/server-ui";
import { cn } from "@/lib/utils";
import { requireStaffPage } from "@/server/auth";
import { getSettings } from "@/server/settings";
import type { SiteSettings } from "@/server/settings-defaults";
import { saveContentAction } from "./actions";

export const metadata = { title: "Website content" };

const TABS = [
  ["home", "Home page"],
  ["brand", "Brand and announcement"],
  ["footer", "Footer and contact"],
  ["pages", "Information pages"],
  ["seo", "Search and sharing"],
  ["checkout", "Checkout settings"],
] as const;

function Text({ name, label, value, hint, area, rows }: { name: string; label: string; value?: string | number; hint?: string; area?: boolean; rows?: number }) {
  return (
    <div>
      <label className="block">
        <span className="a-label">{label}</span>
        {area ? <textarea name={name} defaultValue={value} rows={rows ?? 4} className="a-input" /> : <input name={name} defaultValue={value} className="a-input" />}
      </label>
      {hint ? <p className="mt-1 text-[11.5px] text-stone-500">{hint}</p> : null}
    </div>
  );
}

function Img({ name, label, current }: { name: string; label: string; current: string }) {
  return (
    <div>
      <label className="a-label">{label}</label>
      <input type="hidden" name={name} value={current} />
      <div className="flex items-center gap-3">
        {current ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={current} alt="" className="h-16 w-24 object-cover" />
        ) : null}
        <input type="file" name={`${name}__file`} accept="image/*" className="text-[12px] text-stone-400 file:mr-3 file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-stone-200" />
      </div>
    </div>
  );
}

function Check({ name, label, checked }: { name: string; label: string; checked: boolean }) {
  return (
    <label className="flex items-center gap-2 text-[13px]">
      <input type="hidden" name={`${name}__bool`} value="off" />
      <input type="checkbox" name={`${name}__bool`} defaultChecked={checked} /> {label}
    </label>
  );
}

function Block({ section, title, children, note }: { section: keyof SiteSettings; title: string; children: React.ReactNode; note?: string }) {
  return (
    <ActionForm action={saveContentAction} className="a-card p-6">
      <input type="hidden" name="__section" value={section} />
      <div className="mb-5 flex items-baseline justify-between gap-3">
        <h2 className="text-[14px] font-medium text-ivory">{title}</h2>
        {note ? <p className="text-[11.5px] text-stone-500">{note}</p> : null}
      </div>
      <div className="grid gap-4 md:grid-cols-2">{children}</div>
      <Submit className="mt-5">Save {title.toLowerCase()}</Submit>
    </ActionForm>
  );
}

export default async function ContentPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireStaffPage("admin");
  const s = await getSettings();
  const sp = await searchParams;
  const tab = (TABS.find((t) => t[0] === sp.tab)?.[0] ?? "home") as (typeof TABS)[number][0];

  return (
    <>
      <PageHeader title="Website content" subtitle="Every change goes live as soon as you save." actions={<Link href="/" target="_blank" className="a-btn-ghost">View website</Link>} />
      <div className="mb-6 flex flex-wrap gap-1 text-[13px]">
        {TABS.map(([k, l]) => (
          <Link key={k} href={`/admin/content?tab=${k}`} className={cn("px-3 py-1.5", tab === k ? "bg-white/10 text-ivory" : "text-stone-400 hover:text-ivory")}>{l}</Link>
        ))}
      </div>

      <div className="max-w-5xl space-y-3">
        {tab === "home" ? (
          <>
            <Block section="hero" title="Hero">
              <Text name="hero.eyebrow" label="Small line above the headline" value={s.hero.eyebrow} />
              <Text name="hero.heading" label="Headline" value={s.hero.heading} area rows={2} hint="The second line is set in italic." />
              <Text name="hero.subheading" label="Supporting text" value={s.hero.subheading} area rows={2} />
              <Img name="hero.image" label="Hero image (landscape, at least 2400 px wide)" current={s.hero.image} />
              <Text name="hero.imageAlt" label="Image description (alt text)" value={s.hero.imageAlt} />
              <div />
              <Text name="hero.primaryCta.label" label="First button text" value={s.hero.primaryCta.label} />
              <Text name="hero.primaryCta.href" label="First button link" value={s.hero.primaryCta.href} />
              <Text name="hero.secondaryCta.label" label="Second button text" value={s.hero.secondaryCta.label} />
              <Text name="hero.secondaryCta.href" label="Second button link" value={s.hero.secondaryCta.href} />
            </Block>
            <Block section="banners" title="Promotional banners">
              {s.banners.map((b, i) => (
                <div key={i} className="space-y-3 border border-white/[0.07] p-4">
                  <p className="text-[12px] text-stone-400">Banner {i + 1}</p>
                  <Text name={`banners.${i}.eyebrow`} label="Small line" value={b.eyebrow} />
                  <Text name={`banners.${i}.heading`} label="Heading" value={b.heading} />
                  <Text name={`banners.${i}.body`} label="Description" value={b.body} area rows={3} />
                  <Img name={`banners.${i}.image`} label="Image" current={b.image} />
                  <Text name={`banners.${i}.imageAlt`} label="Alt text" value={b.imageAlt} />
                  <Text name={`banners.${i}.cta.label`} label="Button text" value={b.cta.label} />
                  <Text name={`banners.${i}.cta.href`} label="Button link" value={b.cta.href} />
                  <div>
                    <label className="a-label">Panel colour</label>
                    <select name={`banners.${i}.theme`} defaultValue={b.theme} className="a-input">
                      <option value="dark">Dark</option>
                      <option value="light">Light</option>
                    </select>
                  </div>
                </div>
              ))}
            </Block>
            <Block section="benefits" title="Why shop with us" note="Icons: gem, shield, lock, truck">
              {s.benefits.map((b, i) => (
                <div key={i} className="space-y-3 border border-white/[0.07] p-4">
                  <Text name={`benefits.${i}.title`} label="Title" value={b.title} />
                  <Text name={`benefits.${i}.body`} label="Description" value={b.body} area rows={2} />
                  <Text name={`benefits.${i}.icon`} label="Icon" value={b.icon} />
                </div>
              ))}
            </Block>
            <Block section="story" title="Brand story">
              <Text name="story.eyebrow" label="Small line" value={s.story.eyebrow} />
              <Text name="story.heading" label="Heading" value={s.story.heading} area rows={2} />
              <Text name="story.body" label="Text" value={s.story.body} area rows={5} />
              <div className="space-y-3">
                <Img name="story.image" label="Image (portrait)" current={s.story.image} />
                <Text name="story.imageAlt" label="Alt text" value={s.story.imageAlt} />
                <Text name="story.videoUrl" label="Video URL (optional, MP4)" value={s.story.videoUrl} hint="If set, plays silently in place of the image." />
              </div>
              <Text name="story.cta.label" label="Button text" value={s.story.cta.label} />
              <Text name="story.cta.href" label="Button link" value={s.story.cta.href} />
              {s.story.stats.map((st, i) => (
                <div key={i} className="grid grid-cols-2 gap-2">
                  <Text name={`story.stats.${i}.value`} label={`Figure ${i + 1}`} value={st.value} />
                  <Text name={`story.stats.${i}.label`} label="Caption" value={st.label} />
                </div>
              ))}
            </Block>
            <Block section="testimonials" title="Testimonials heading" note="Manage the testimonials themselves under Reviews">
              <Text name="testimonials.eyebrow" label="Small line" value={s.testimonials.eyebrow} />
              <Text name="testimonials.heading" label="Heading" value={s.testimonials.heading} />
            </Block>
            <Block section="newsletter" title="Newsletter">
              <Text name="newsletter.heading" label="Heading" value={s.newsletter.heading} />
              <Text name="newsletter.body" label="Text" value={s.newsletter.body} area rows={2} />
            </Block>
          </>
        ) : null}

        {tab === "brand" ? (
          <>
            <Block section="brand" title="Brand">
              <Text name="brand.name" label="Brand name (wordmark)" value={s.brand.name} />
              <Text name="brand.tagline" label="Tagline under the wordmark" value={s.brand.tagline} />
              <Text name="brand.description" label="Short description" value={s.brand.description} area rows={3} />
              <Img name="brand.logoUrl" label="Logo image (optional, replaces the wordmark)" current={s.brand.logoUrl} />
            </Block>
            <Block section="announcement" title="Announcement bar">
              <Check name="announcement.enabled" label="Show the announcement bar" checked={s.announcement.enabled} />
              <div />
              <Text name="announcement.messages__lines" label="Messages, one per line (they rotate)" value={s.announcement.messages.join("\n")} area rows={4} />
            </Block>
          </>
        ) : null}

        {tab === "footer" ? (
          <>
            <Block section="contact" title="Contact details">
              <Text name="contact.email" label="Email" value={s.contact.email} />
              <Text name="contact.phone" label="Phone" value={s.contact.phone} />
              <Text name="contact.whatsapp" label="WhatsApp" value={s.contact.whatsapp} />
              <Text name="contact.address" label="Address" value={s.contact.address} />
              <Text name="contact.hours" label="Opening hours" value={s.contact.hours} />
            </Block>
            <Block section="social" title="Social media">
              <Text name="social.instagram" label="Instagram URL" value={s.social.instagram} />
              <Text name="social.tiktok" label="TikTok URL" value={s.social.tiktok} />
              <Text name="social.facebook" label="Facebook URL" value={s.social.facebook} />
              <Text name="social.x" label="X URL" value={s.social.x} />
              <Text name="social.youtube" label="YouTube URL" value={s.social.youtube} />
            </Block>
            <Block section="footer" title="Footer">
              <Text name="footer.about" label="About text" value={s.footer.about} area rows={2} />
              <Text name="footer.copyright" label="Copyright line" value={s.footer.copyright} hint="{year} is replaced with the current year." />
              {s.footer.columns.map((c, i) => (
                <div key={i} className="space-y-2">
                  <Text name={`footer.columns.${i}.title`} label={`Column ${i + 1} title`} value={c.title} />
                  <Text name={`footer.columns.${i}.links__links`} label="Links, one per line: Label | /link" value={c.links.map((l) => `${l.label} | ${l.href}`).join("\n")} area rows={6} />
                </div>
              ))}
            </Block>
          </>
        ) : null}

        {tab === "pages" ? (
          <>
            {Object.entries(s.pages).map(([slug, p]) => (
              <Block key={slug} section="pages" title={p.title} note={slug === "about" ? "/about" : `/pages/${slug}`}>
                <Text name={`pages.${slug}.title`} label="Title" value={p.title} />
                <div />
                <div className="md:col-span-2">
                  <Text name={`pages.${slug}.body`} label="Text" value={p.body} area rows={10} hint={slug === "faq" ? "Separate entries with a blank line. Put each question on its own line, ending with a question mark." : "Separate paragraphs with a blank line."} />
                </div>
              </Block>
            ))}
          </>
        ) : null}

        {tab === "seo" ? (
          <Block section="seo" title="Search and sharing">
            <Text name="seo.title" label="Home page title" value={s.seo.title} />
            <Text name="seo.description" label="Meta description" value={s.seo.description} area rows={3} />
            <Text name="seo.keywords" label="Keywords" value={s.seo.keywords} area rows={3} />
            <Img name="seo.ogImage" label="Social sharing image (1200 x 630)" current={s.seo.ogImage} />
          </Block>
        ) : null}

        {tab === "checkout" ? (
          <Block section="checkout" title="Checkout settings" note="Delivery fees and zones are under Delivery">
            <Text name="checkout.giftWrapFee__num" label="Gift wrapping fee (KES)" value={s.checkout.giftWrapFee} />
            <Text name="checkout.giftWrapLabel" label="Gift wrapping description" value={s.checkout.giftWrapLabel} />
            <Text name="checkout.abandonedCartHours__num" label="Send abandoned-bag reminder after (hours)" value={s.checkout.abandonedCartHours} />
            <Text name="checkout.lowStockEmail" label="Send low-stock alerts to (email)" value={s.checkout.lowStockEmail} />
            <Check name="checkout.smsEnabled" label="Send SMS notifications (requires Africa's Talking keys)" checked={s.checkout.smsEnabled} />
          </Block>
        ) : null}
      </div>
    </>
  );
}
