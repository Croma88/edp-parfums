import type { Metadata } from "next";
import { getSettings } from "@/server/settings";
import { ContactForm } from "./ContactForm";

export const metadata: Metadata = { title: "Contact", description: "Speak to our fragrance concierge in Nairobi by phone, WhatsApp or email.", alternates: { canonical: "/contact" } };

export default async function ContactPage() {
  const s = await getSettings();
  const wa = s.contact.whatsapp.replace(/\D/g, "");
  return (
    <div className="container-site grid gap-16 pb-24 pt-12 sm:pt-16 lg:grid-cols-[1fr_1.1fr] lg:gap-28">
      <div>
        <h1 className="text-[48px] sm:text-[64px]">Contact</h1>
        <p className="mt-4 max-w-md text-[15px] text-stone-600">Our concierge can help you choose a gift, find a discontinued favourite or arrange a private consultation at the atelier.</p>
        <dl className="mt-12 space-y-7 text-[15px]">
          <div><dt className="text-[13px] text-stone-500">Atelier</dt><dd className="mt-1">{s.contact.address}<br />{s.contact.hours}</dd></div>
          <div><dt className="text-[13px] text-stone-500">Telephone</dt><dd className="mt-1"><a href={`tel:${s.contact.phone.replace(/\s/g, "")}`} className="hover:underline">{s.contact.phone}</a></dd></div>
          {wa ? <div><dt className="text-[13px] text-stone-500">WhatsApp</dt><dd className="mt-1"><a href={`https://wa.me/${wa}`} className="hover:underline" target="_blank" rel="noopener noreferrer">{s.contact.whatsapp}</a></dd></div> : null}
          <div><dt className="text-[13px] text-stone-500">Email</dt><dd className="mt-1"><a href={`mailto:${s.contact.email}`} className="hover:underline">{s.contact.email}</a></dd></div>
        </dl>
      </div>
      <div className="bg-white/60 p-7 sm:p-10">
        <h2 className="text-[32px]">Send a message</h2>
        <div className="mt-7"><ContactForm /></div>
      </div>
    </div>
  );
}
