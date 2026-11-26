"use client";

import { useState } from "react";
import { ActionForm, Submit } from "@/components/admin/ui";
import { savePromotionAction } from "../actions";

type Data = {
  id?: string;
  name: string;
  description: string | null;
  code: string | null;
  type: "percentage" | "fixed" | "bogo";
  value: number;
  scope: "store" | "category" | "product";
  productIds: string[];
  categoryIds: string[];
  minSubtotal: number;
  maxDiscount: number | null;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  firstOrderOnly: boolean;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  showBadge: boolean;
  badgeLabel: string | null;
};

export function PromotionForm({ data, products, categories }: { data: Data; products: { id: string; name: string }[]; categories: { id: string; name: string }[] }) {
  const [type, setType] = useState(data.type);
  const [scope, setScope] = useState(data.scope);
  const [useCode, setUseCode] = useState(!!data.code || !data.id);
  return (
    <ActionForm action={savePromotionAction} className="grid max-w-5xl gap-3 lg:grid-cols-2">
      {data.id ? <input type="hidden" name="id" value={data.id} /> : null}
      <section className="a-card space-y-4 p-6">
        <h2 className="text-[14px] font-medium text-ivory">Offer</h2>
        <div>
          <label className="a-label">Name (for your records)</label>
          <input name="name" className="a-input" defaultValue={data.name} required />
        </div>
        <div>
          <label className="a-label">How it is applied</label>
          <div className="flex gap-4 text-[13px]">
            <label className="flex items-center gap-2"><input type="radio" checked={useCode} onChange={() => setUseCode(true)} /> Customer enters a code</label>
            <label className="flex items-center gap-2"><input type="radio" checked={!useCode} onChange={() => setUseCode(false)} /> Automatic</label>
          </div>
        </div>
        {useCode ? (
          <div>
            <label className="a-label">Coupon code</label>
            <input name="code" className="a-input uppercase tracking-wide" defaultValue={data.code ?? ""} placeholder="e.g. KARIBU10" required />
          </div>
        ) : (
          <input type="hidden" name="code" value="" />
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="a-label">Type</label>
            <select name="type" className="a-input" value={type} onChange={(e) => setType(e.target.value as Data["type"])}>
              <option value="percentage">Percentage off</option>
              <option value="fixed">Fixed amount off (KES)</option>
              <option value="bogo">Buy one, get one free</option>
            </select>
          </div>
          {type !== "bogo" ? (
            <div>
              <label className="a-label">{type === "percentage" ? "Percent" : "Amount in KES"}</label>
              <input name="value" type="number" min={1} className="a-input" defaultValue={data.value} />
            </div>
          ) : (
            <input type="hidden" name="value" value="0" />
          )}
        </div>
        {type === "bogo" ? <p className="text-[12px] text-stone-500">For every two eligible items in the bag, the less expensive one is free.</p> : null}
        <div>
          <label className="a-label">Applies to</label>
          <select name="scope" className="a-input" value={scope} onChange={(e) => setScope(e.target.value as Data["scope"])}>
            <option value="store">The whole store</option>
            <option value="category">Selected categories</option>
            <option value="product">Selected products</option>
          </select>
        </div>
        {scope === "category" ? (
          <div className="max-h-56 space-y-1.5 overflow-y-auto border border-white/[0.07] p-3 text-[13px]">
            {categories.map((c) => (
              <label key={c.id} className="flex items-center gap-2"><input type="checkbox" name="categoryIds" value={c.id} defaultChecked={data.categoryIds.includes(c.id)} /> {c.name}</label>
            ))}
          </div>
        ) : null}
        {scope === "product" ? (
          <div className="max-h-56 space-y-1.5 overflow-y-auto border border-white/[0.07] p-3 text-[13px]">
            {products.map((c) => (
              <label key={c.id} className="flex items-center gap-2"><input type="checkbox" name="productIds" value={c.id} defaultChecked={data.productIds.includes(c.id)} /> {c.name}</label>
            ))}
          </div>
        ) : null}
        <div>
          <label className="a-label">Internal description (optional)</label>
          <input name="description" className="a-input" defaultValue={data.description ?? ""} />
        </div>
      </section>

      <section className="a-card space-y-4 p-6">
        <h2 className="text-[14px] font-medium text-ivory">Rules and schedule</h2>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="a-label">Starts (EAT)</label><input name="startsAt" type="datetime-local" className="a-input" defaultValue={data.startsAt} /></div>
          <div><label className="a-label">Expires (EAT)</label><input name="endsAt" type="datetime-local" className="a-input" defaultValue={data.endsAt} /></div>
          <div><label className="a-label">Minimum spend (KES)</label><input name="minSubtotal" type="number" min={0} className="a-input" defaultValue={data.minSubtotal} /></div>
          <div><label className="a-label">Maximum discount (KES)</label><input name="maxDiscount" type="number" min={0} className="a-input" defaultValue={data.maxDiscount ?? ""} placeholder="No cap" /></div>
          <div><label className="a-label">Total uses allowed</label><input name="usageLimit" type="number" min={0} className="a-input" defaultValue={data.usageLimit ?? ""} placeholder="Unlimited" /></div>
          <div><label className="a-label">Uses per customer</label><input name="perCustomerLimit" type="number" min={0} className="a-input" defaultValue={data.perCustomerLimit ?? ""} placeholder="Unlimited" /></div>
        </div>
        <div className="space-y-2 text-[13px]">
          <label className="flex items-center gap-2"><input type="checkbox" name="firstOrderOnly" defaultChecked={data.firstOrderOnly} /> First-time customers only</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="isActive" defaultChecked={data.isActive} /> Active</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="showBadge" defaultChecked={data.showBadge} /> Show a badge on eligible products (automatic offers)</label>
        </div>
        <div>
          <label className="a-label">Badge text (optional)</label>
          <input name="badgeLabel" className="a-input" defaultValue={data.badgeLabel ?? ""} placeholder="e.g. Festive offer" maxLength={30} />
        </div>
        <p className="text-[12px] leading-relaxed text-stone-500">
          Automatic percentage or fixed offers with no minimum spend reduce the displayed price on product cards. Offers with a minimum spend, first-order rule or buy-one-get-one are applied in the bag. Every discount is recalculated on the server at checkout.
        </p>
        <Submit className="w-full py-3">{data.id ? "Save promotion" : "Create promotion"}</Submit>
      </section>
    </ActionForm>
  );
}
