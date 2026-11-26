"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CouponForm, Totals } from "@/components/shop/CartParts";
import { useShop } from "@/components/shop/ShopProvider";
import { cn, formatKES } from "@/lib/utils";

type Addr = { id: string; label: string; fullName: string; phone: string; county: string; town: string; area: string; addressLine: string; instructions: string };
type Rate = { id: string; name: string; description: string | null; fee: number; baseFee: number; freeOver: number | null; etaLabel: string };

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-charcoal/15 pb-10 pt-7">
      <h2 className="flex items-baseline gap-3 text-[30px]">
        <span className="font-sans text-[13px] text-stone-400">{n}</span>
        {title}
      </h2>
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Field({ label, error, children, className }: { label: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label className="block">
        <span className="field-label">{label}</span>
        {children}
      </label>
      {error ? <p className="mt-1 text-[12.5px] text-[#9a3b2e]" role="alert">{error}</p> : null}
    </div>
  );
}

export function CheckoutClient(props: {
  counties: string[];
  user: { name: string; email: string; phone: string } | null;
  addresses: Addr[];
  giftWrapFee: number;
  giftWrapLabel: string;
  mpesaReady: boolean;
}) {
  const { cart } = useShop();
  const router = useRouter();
  const first = props.addresses[0];
  const [f, setF] = useState({
    fullName: first?.fullName ?? props.user?.name ?? "",
    email: props.user?.email ?? "",
    phone: first?.phone ?? props.user?.phone ?? "",
    county: first?.county ?? "Nairobi",
    town: first?.town ?? "",
    area: first?.area ?? "",
    addressLine: first?.addressLine ?? "",
    instructions: first?.instructions ?? "",
  });
  const [rates, setRates] = useState<Rate[]>([]);
  const [rateId, setRateId] = useState<string>("");
  const [isGift, setIsGift] = useState(false);
  const [giftWrap, setGiftWrap] = useState(true);
  const [gift, setGift] = useState({ giftMessage: "", recipientName: "", recipientPhone: "" });
  const [mpesaPhone, setMpesaPhone] = useState("");
  const [marketing, setMarketing] = useState(false);
  const [reminders, setReminders] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  useEffect(() => {
    if (!f.county) return;
    fetch(`/api/delivery?county=${encodeURIComponent(f.county)}`)
      .then((r) => r.json())
      .then((d: { rates: Rate[] }) => {
        setRates(d.rates);
        setRateId((cur) => (d.rates.some((r) => r.id === cur) ? cur : d.rates[0]?.id ?? ""));
      });
  }, [f.county, cart?.total]);

  const rate = rates.find((r) => r.id === rateId) ?? null;
  const wrapFee = isGift && giftWrap ? props.giftWrapFee : 0;
  const payPhone = mpesaPhone || f.phone;
  const total = useMemo(() => (cart ? cart.total + (rate?.fee ?? 0) + wrapFee : 0), [cart, rate, wrapFee]);

  if (cart && !cart.lines.length)
    return (
      <div className="container-site py-24">
        <h1 className="text-[48px]">Your bag is empty</h1>
        <Link href="/shop" className="btn-dark mt-8">Return to the collection</Link>
      </div>
    );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, deliveryRateId: rateId, isGift, giftWrap: isGift && giftWrap, ...(isGift ? gift : {}), marketingConsent: marketing, reminderConsent: reminders }),
      });
      const d = await res.json();
      if (!res.ok) {
        if (d.issues) {
          const map: Record<string, string> = {};
          for (const i of d.issues as { path: string[]; message: string }[]) map[i.path[0]!] ??= i.message;
          setErrors(map);
        }
        setFormError(d.error);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      router.push(`/order/${d.orderNumber}?t=${d.token}&pay=${encodeURIComponent(payPhone)}`);
    } catch {
      setFormError("We couldn't reach the server. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container-site pb-24 pt-10 sm:pt-14">
      <div className="flex items-end justify-between">
        <h1 className="text-[46px] sm:text-[60px]">Checkout</h1>
        {!props.user ? (
          <p className="mb-2 hidden text-[13px] text-stone-600 sm:block">
            Have an account?{" "}
            <Link href="/account/login?next=/checkout" className="underline underline-offset-4">Sign in</Link>
          </p>
        ) : null}
      </div>
      {formError ? <p className="mt-6 border border-[#9a3b2e]/30 bg-[#9a3b2e]/5 px-4 py-3 text-[14px] text-[#7d2f24]" role="alert">{formError}</p> : null}

      <form onSubmit={submit} className="mt-10 grid gap-12 lg:grid-cols-[1fr_420px] lg:gap-20" noValidate>
        <div>
          <Section n={1} title="Your details">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Full name" error={errors.fullName} className="sm:col-span-2">
                <input className="field" autoComplete="name" value={f.fullName} onChange={set("fullName")} required />
              </Field>
              <Field label="Email address" error={errors.email}>
                <input className="field" type="email" autoComplete="email" value={f.email} onChange={set("email")} required />
              </Field>
              <Field label="Mobile number" error={errors.phone}>
                <input className="field" type="tel" autoComplete="tel" placeholder="0712 345 678" value={f.phone} onChange={set("phone")} required />
              </Field>
            </div>
          </Section>

          <Section n={2} title="Delivery">
            {props.addresses.length > 1 ? (
              <div className="mb-6 flex flex-wrap gap-2">
                {props.addresses.map((a) => (
                  <button type="button" key={a.id} onClick={() => setF((x) => ({ ...x, fullName: a.fullName, phone: a.phone, county: a.county, town: a.town, area: a.area, addressLine: a.addressLine, instructions: a.instructions }))} className="border border-charcoal/20 px-3.5 py-2 text-[13px] hover:border-charcoal">
                    {a.label}: {a.area}, {a.town}
                  </button>
                ))}
              </div>
            ) : null}
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="County" error={errors.county}>
                <select className="field" value={f.county} onChange={set("county")}>
                  {props.counties.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="Town" error={errors.town}>
                <input className="field" autoComplete="address-level2" value={f.town} onChange={set("town")} placeholder="e.g. Nairobi" />
              </Field>
              <Field label="Estate or area" error={errors.area}>
                <input className="field" value={f.area} onChange={set("area")} placeholder="e.g. Kilimani" />
              </Field>
              <Field label="Street, building, house or apartment" error={errors.addressLine}>
                <input className="field" autoComplete="street-address" value={f.addressLine} onChange={set("addressLine")} placeholder="e.g. Argwings Kodhek Rd, Apt 4B" />
              </Field>
              <Field label="Delivery instructions (optional)" className="sm:col-span-2">
                <textarea className="field min-h-[84px]" value={f.instructions} onChange={set("instructions")} placeholder="Gate code, landmark or best time to deliver" maxLength={400} />
              </Field>
            </div>

            <fieldset className="mt-8">
              <legend className="mb-3 text-[14px] font-medium">Delivery method</legend>
              {errors.deliveryRateId ? <p className="mb-2 text-[12.5px] text-[#9a3b2e]">{errors.deliveryRateId}</p> : null}
              {!rates.length ? <p className="text-[13.5px] text-stone-500">Choose your county to see delivery options.</p> : null}
              <div className="divide-y divide-charcoal/10 border border-charcoal/15">
                {rates.map((r) => (
                  <label key={r.id} className={cn("flex cursor-pointer items-start gap-4 px-5 py-4 transition-colors", r.id === rateId ? "bg-white" : "hover:bg-white/50")}>
                    <input type="radio" name="rate" className="mt-1 accent-charcoal" checked={r.id === rateId} onChange={() => setRateId(r.id)} />
                    <span className="flex-1">
                      <span className="block text-[14.5px]">{r.name}</span>
                      <span className="block text-[12.5px] text-stone-500">
                        {r.etaLabel}
                        {r.description ? `. ${r.description}` : ""}
                        {r.freeOver && r.fee > 0 ? `. Free over ${formatKES(r.freeOver)}` : ""}
                      </span>
                    </span>
                    <span className="text-[14px] tabular-nums">{r.fee ? formatKES(r.fee) : r.baseFee ? <span><s className="mr-1.5 text-stone-400">{formatKES(r.baseFee)}</s>Free</span> : "Free"}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </Section>

          <Section n={3} title="Gifting">
            <label className="flex cursor-pointer items-center gap-3 text-[14.5px]">
              <input type="checkbox" className="h-4 w-4 accent-charcoal" checked={isGift} onChange={(e) => setIsGift(e.target.checked)} />
              This order is a gift
            </label>
            {isGift ? (
              <div className="mt-6 grid animate-fadeIn gap-5 sm:grid-cols-2">
                <label className="flex cursor-pointer items-start gap-3 border border-charcoal/15 bg-white/60 p-4 text-[14px] sm:col-span-2">
                  <input type="checkbox" className="mt-1 h-4 w-4 accent-charcoal" checked={giftWrap} onChange={(e) => setGiftWrap(e.target.checked)} />
                  <span className="flex-1">
                    Add gift wrapping
                    <span className="block text-[12.5px] text-stone-500">{props.giftWrapLabel}</span>
                  </span>
                  <span className="tabular-nums">{props.giftWrapFee ? formatKES(props.giftWrapFee) : "Free"}</span>
                </label>
                <Field label="Recipient's name" error={errors.recipientName}>
                  <input className="field" value={gift.recipientName} onChange={(e) => setGift((g) => ({ ...g, recipientName: e.target.value }))} />
                </Field>
                <Field label="Recipient's phone (for the rider)">
                  <input className="field" type="tel" value={gift.recipientPhone} onChange={(e) => setGift((g) => ({ ...g, recipientPhone: e.target.value }))} />
                </Field>
                <Field label="Your message, written by hand on our card" className="sm:col-span-2">
                  <textarea className="field min-h-[100px] font-serif text-[18px]" maxLength={400} value={gift.giftMessage} onChange={(e) => setGift((g) => ({ ...g, giftMessage: e.target.value }))} />
                  <p className="mt-1 text-right text-[12px] text-stone-400">{gift.giftMessage.length}/400</p>
                </Field>
                <p className="text-[12.5px] text-stone-500 sm:col-span-2">Prices are never included in gift parcels. The delivery address above is where the gift will go.</p>
              </div>
            ) : null}
          </Section>

          <Section n={4} title="Payment">
            <div className="border border-charcoal bg-white/70 p-5">
              <div className="flex items-center justify-between">
                <p className="text-[15px]">M-Pesa</p>
                <span className="border border-[#3d8b3d]/50 px-2 py-0.5 text-[10.5px] font-medium tracking-[0.14em] text-[#2f6e2f]">M-PESA</span>
              </div>
              <p className="mt-2 text-[13px] text-stone-600">After you press Pay now, a prompt will appear on your phone. Enter your M-Pesa PIN to complete payment.</p>
              <Field label="M-Pesa number" className="mt-5">
                <input className="field" type="tel" placeholder={f.phone || "0712 345 678"} value={mpesaPhone} onChange={(e) => setMpesaPhone(e.target.value)} />
                <p className="mt-1 text-[12px] text-stone-500">Leave blank to use {f.phone || "your mobile number above"}.</p>
              </Field>
            </div>
            <div className="mt-6 space-y-3 text-[13.5px] text-stone-700">
              <label className="flex cursor-pointer items-start gap-3">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-charcoal" checked={reminders} onChange={(e) => setReminders(e.target.checked)} />
                Remind me by email or SMS if I don't finish this order
              </label>
              <label className="flex cursor-pointer items-start gap-3">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-charcoal" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} />
                Send me new arrivals and private offers
              </label>
            </div>
          </Section>
        </div>

        <aside className="h-fit lg:sticky lg:top-28">
          <div className="bg-white/70 p-7">
            <h2 className="text-[28px]">Order summary</h2>
            <ul className="mt-5 space-y-4">
              {cart?.lines.map((l) => (
                <li key={l.id} className="flex gap-3.5">
                  <div className="relative h-20 w-16 shrink-0 bg-champagne">
                    {l.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={l.image} alt="" className="h-full w-full object-cover" />
                    ) : null}
                    <span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-charcoal px-1 text-[10.5px] text-ivory">{l.quantity}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-serif text-[18px] leading-tight">{l.name}</p>
                    <p className="text-[12px] text-stone-500">
                      {l.concentration}, {l.label}
                    </p>
                    {l.issue ? <p className="text-[12px] text-[#9a3b2e]">{l.issue}</p> : null}
                  </div>
                  <p className="text-[13.5px] tabular-nums">{formatKES(l.lineTotal)}</p>
                </li>
              ))}
            </ul>
            <div className="mt-5 border-t border-charcoal/10">
              <CouponForm />
            </div>
            <div className="border-t border-charcoal/10 pt-4">{cart ? <Totals cart={cart} delivery={rate ? { label: rate.name, fee: rate.fee } : null} giftWrap={wrapFee} /> : null}</div>
            <button type="submit" disabled={submitting || !cart || cart.hasIssues || !rateId || !props.mpesaReady} className="btn-dark mt-7 w-full py-[18px]">
              {submitting ? "Placing your order" : `Pay ${formatKES(total)} now`}
            </button>
            {!props.mpesaReady ? <p className="mt-3 text-[12.5px] text-[#9a3b2e]">Online payment is not configured yet. Please contact us to order.</p> : null}
            <p className="mt-4 text-center text-[12px] leading-relaxed text-stone-500">
              Your order is confirmed only after Safaricom confirms your payment to us. By placing an order you agree to our{" "}
              <Link href="/pages/terms" className="underline">terms of sale</Link>.
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}
