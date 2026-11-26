import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSettings } from "@/server/settings";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const page = (await getSettings()).pages[(await params).slug];
  return page ? { title: page.title, alternates: { canonical: `/pages/${(await params).slug}` } } : {};
}

export default async function InfoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = (await getSettings()).pages[slug];
  if (!page || slug === "about") notFound();
  const blocks = page.body.split(/\n{2,}/);
  return (
    <div className="container-site max-w-[860px] pb-24 pt-12 sm:pt-16">
      <h1 className="text-[48px] sm:text-[64px]">{page.title}</h1>
      <div className="prose-amani mt-10">
        {blocks.map((b, i) => {
          const [first, ...rest] = b.split("\n");
          return rest.length && first!.endsWith("?") ? (
            <div key={i} className="mb-8 border-t border-charcoal/10 pt-6">
              <h2 className="!mt-0 !mb-2 font-serif text-[24px]">{first}</h2>
              <p>{rest.join(" ")}</p>
            </div>
          ) : (
            <p key={i}>{b}</p>
          );
        })}
      </div>
    </div>
  );
}
