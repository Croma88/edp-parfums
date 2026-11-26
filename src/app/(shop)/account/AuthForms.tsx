"use client";

import Link from "next/link";
import { useActionState } from "react";
import { KENYA_COUNTIES } from "@/lib/utils";
import { addAddressAction, forgotAction, loginAction, registerAction, resetAction, updateProfileAction, type FormState } from "./actions";

function Msg({ s }: { s: FormState }) {
  if (!s) return null;
  if (s.error) return <p className="text-[13.5px] text-[#7d2f24]" role="alert">{s.error}</p>;
  if (s.ok) return <p className="text-[13.5px] text-[#4f5e33]" role="status">{s.ok}</p>;
  return null;
}

export function LoginForm({ next, notice }: { next: string; notice?: string }) {
  const [s, act, pending] = useActionState(loginAction, undefined);
  return (
    <form action={act} className="space-y-5">
      {notice ? <p className="text-[13.5px] text-[#4f5e33]">{notice}</p> : null}
      <input type="hidden" name="next" value={next} />
      <div>
        <label className="field-label" htmlFor="email">Email address</label>
        <input id="email" name="email" type="email" autoComplete="email" className="field" defaultValue={s?.fields?.email} required />
      </div>
      <div>
        <div className="flex items-baseline justify-between">
          <label className="field-label" htmlFor="password">Password</label>
          <Link href="/account/forgot" className="text-[12.5px] text-stone-500 underline underline-offset-4">Forgot password?</Link>
        </div>
        <input id="password" name="password" type="password" autoComplete="current-password" className="field" required />
      </div>
      <Msg s={s} />
      <button className="btn-dark w-full" disabled={pending}>{pending ? "Signing in" : "Sign in"}</button>
    </form>
  );
}

export function RegisterForm({ next }: { next: string }) {
  const [s, act, pending] = useActionState(registerAction, undefined);
  return (
    <form action={act} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      <div>
        <label className="field-label" htmlFor="name">Full name</label>
        <input id="name" name="name" autoComplete="name" className="field" defaultValue={s?.fields?.name} required />
      </div>
      <div>
        <label className="field-label" htmlFor="email">Email address</label>
        <input id="email" name="email" type="email" autoComplete="email" className="field" defaultValue={s?.fields?.email} required />
      </div>
      <div>
        <label className="field-label" htmlFor="phone">Mobile number (optional)</label>
        <input id="phone" name="phone" type="tel" autoComplete="tel" className="field" defaultValue={s?.fields?.phone} placeholder="0712 345 678" />
      </div>
      <div>
        <label className="field-label" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" className="field" minLength={8} required />
        <p className="mt-1 text-[12px] text-stone-500">At least 8 characters, with letters and numbers.</p>
      </div>
      <label className="flex items-start gap-3 text-[13.5px] text-stone-700">
        <input type="checkbox" name="marketing" className="mt-0.5 h-4 w-4 accent-charcoal" />
        Send me new arrivals and private offers
      </label>
      <Msg s={s} />
      <button className="btn-dark w-full" disabled={pending}>{pending ? "Creating account" : "Create account"}</button>
    </form>
  );
}

export function ForgotForm() {
  const [s, act, pending] = useActionState(forgotAction, undefined);
  return (
    <form action={act} className="space-y-5">
      <div>
        <label className="field-label" htmlFor="email">Email address</label>
        <input id="email" name="email" type="email" className="field" required />
      </div>
      <Msg s={s} />
      <button className="btn-dark w-full" disabled={pending}>{pending ? "Sending" : "Send reset link"}</button>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [s, act, pending] = useActionState(resetAction, undefined);
  return (
    <form action={act} className="space-y-5">
      <input type="hidden" name="token" value={token} />
      <div>
        <label className="field-label" htmlFor="password">New password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" className="field" minLength={8} required />
      </div>
      <Msg s={s} />
      <button className="btn-dark w-full" disabled={pending}>{pending ? "Saving" : "Save new password"}</button>
    </form>
  );
}

export function ProfileForm({ name, phone, marketing }: { name: string; phone: string; marketing: boolean }) {
  const [s, act, pending] = useActionState(updateProfileAction, undefined);
  return (
    <form action={act} className="grid gap-5 sm:grid-cols-2">
      <div>
        <label className="field-label" htmlFor="pname">Full name</label>
        <input id="pname" name="name" className="field" defaultValue={name} required />
      </div>
      <div>
        <label className="field-label" htmlFor="pphone">Mobile number</label>
        <input id="pphone" name="phone" className="field" defaultValue={phone} />
      </div>
      <div>
        <label className="field-label" htmlFor="cp">Current password</label>
        <input id="cp" name="currentPassword" type="password" autoComplete="current-password" className="field" />
      </div>
      <div>
        <label className="field-label" htmlFor="np">New password (leave blank to keep)</label>
        <input id="np" name="newPassword" type="password" autoComplete="new-password" className="field" />
      </div>
      <label className="flex items-center gap-3 text-[13.5px] sm:col-span-2">
        <input type="checkbox" name="marketing" defaultChecked={marketing} className="h-4 w-4 accent-charcoal" />
        Send me new arrivals and private offers
      </label>
      <div className="flex items-center gap-5 sm:col-span-2">
        <button className="btn-dark" disabled={pending}>{pending ? "Saving" : "Save details"}</button>
        <Msg s={s} />
      </div>
    </form>
  );
}

export function AddressForm() {
  const [s, act, pending] = useActionState(addAddressAction, undefined);
  return (
    <form action={act} className="grid gap-4 sm:grid-cols-2">
      <input name="label" className="field" placeholder="Label, e.g. Home" defaultValue="Home" />
      <input name="fullName" className="field" placeholder="Recipient name" required />
      <input name="phone" className="field" placeholder="Mobile number" required />
      <select name="county" className="field" defaultValue="Nairobi">
        {KENYA_COUNTIES.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
      <input name="town" className="field" placeholder="Town" required />
      <input name="area" className="field" placeholder="Estate or area" required />
      <input name="addressLine" className="field sm:col-span-2" placeholder="Street, building, house" required />
      <input name="instructions" className="field sm:col-span-2" placeholder="Delivery instructions (optional)" />
      <label className="flex items-center gap-3 text-[13.5px]">
        <input type="checkbox" name="isDefault" className="h-4 w-4 accent-charcoal" /> Use as my default address
      </label>
      <div className="flex items-center gap-4 sm:col-span-2">
        <button className="btn-outline" disabled={pending}>{pending ? "Saving" : "Save address"}</button>
        <Msg s={s} />
      </div>
    </form>
  );
}
