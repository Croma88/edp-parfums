import { asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { deliveryRates, deliveryZones } from "@/db/schema";
import { ActionForm, Submit, type ActionResult } from "@/components/admin/ui";
import { Card, PageHeader } from "@/components/admin/server-ui";
import { formatKES, KENYA_COUNTIES } from "@/lib/utils";
import { requireStaff, requireStaffPage } from "@/server/auth";
import { audit } from "@/server/security";

export const metadata = { title: "Delivery" };

async function saveZone(_: ActionResult, fd: FormData): Promise<ActionResult> {
  "use server";
  const u = await requireStaff("admin");
  const id = String(fd.get("id") ?? "");
  const name = String(fd.get("name") ?? "").trim();
  if (!name) return { error: "Zone name is required." };
  const values = { name, counties: fd.getAll("counties").map(String), sortOrder: Number(fd.get("sortOrder") || 0), isActive: fd.get("isActive") === "on" };
  if (id) await db.update(deliveryZones).set(values).where(eq(deliveryZones.id, id));
  else await db.insert(deliveryZones).values(values);
  await audit(u, "delivery.zone", "delivery_zone", id || null, values);
  revalidatePath("/admin/delivery");
  return { ok: "Zone saved." };
}

async function saveRate(_: ActionResult, fd: FormData): Promise<ActionResult> {
  "use server";
  const u = await requireStaff("admin");
  const id = String(fd.get("id") ?? "");
  const name = String(fd.get("name") ?? "").trim();
  if (!name) return { error: "Name is required." };
  const free = String(fd.get("freeOver") ?? "");
  const values = {
    zoneId: String(fd.get("zoneId")),
    name,
    description: String(fd.get("description") ?? "").trim() || null,
    fee: Math.max(0, Number(fd.get("fee") || 0)),
    freeOver: free === "" ? null : Math.max(0, Number(free)),
    etaLabel: String(fd.get("etaLabel") ?? "").trim() || "2 to 4 business days",
    sortOrder: Number(fd.get("sortOrder") || 0),
    isActive: fd.get("isActive") === "on",
  };
  if (id) await db.update(deliveryRates).set(values).where(eq(deliveryRates.id, id));
  else await db.insert(deliveryRates).values(values);
  await audit(u, "delivery.rate", "delivery_rate", id || null, values);
  revalidatePath("/admin/delivery");
  return { ok: "Delivery option saved." };
}

async function removeRate(fd: FormData) {
  "use server";
  const u = await requireStaff("admin");
  await db.delete(deliveryRates).where(eq(deliveryRates.id, String(fd.get("id"))));
  await audit(u, "delivery.rate_delete", "delivery_rate", String(fd.get("id")));
  revalidatePath("/admin/delivery");
}

function RateFields({ r, zoneId }: { r?: typeof deliveryRates.$inferSelect; zoneId: string }) {
  return (
    <>
      {r ? <input type="hidden" name="id" value={r.id} /> : null}
      <input type="hidden" name="zoneId" value={zoneId} />
      <div className="grid gap-2 sm:grid-cols-6">
        <input name="name" className="a-input sm:col-span-2" placeholder="Name, e.g. Same-day rider" defaultValue={r?.name} />
        <input name="fee" type="number" min={0} className="a-input" placeholder="Fee KES" defaultValue={r?.fee} />
        <input name="freeOver" type="number" min={0} className="a-input" placeholder="Free over KES" defaultValue={r?.freeOver ?? ""} />
        <input name="etaLabel" className="a-input sm:col-span-2" placeholder="Estimated time, e.g. Today if ordered by 2 pm" defaultValue={r?.etaLabel} />
        <input name="description" className="a-input sm:col-span-3" placeholder="Short description (optional)" defaultValue={r?.description ?? ""} />
        <input name="sortOrder" type="number" className="a-input" placeholder="Order" defaultValue={r?.sortOrder ?? 0} />
        <label className="flex items-center gap-2 text-[12.5px]"><input type="checkbox" name="isActive" defaultChecked={r?.isActive ?? true} /> Active</label>
        <Submit variant={r ? "ghost" : "primary"}>{r ? "Save" : "Add option"}</Submit>
      </div>
    </>
  );
}

export default async function DeliveryPage() {
  await requireStaffPage("admin");
  const zones = await db.query.deliveryZones.findMany({ orderBy: [asc(deliveryZones.sortOrder)], with: { rates: { orderBy: [asc(deliveryRates.sortOrder)] } } });
  const assigned = new Set(zones.flatMap((z) => z.counties));
  return (
    <>
      <PageHeader title="Delivery" subtitle="Customers see the options for the zone that contains their county. A zone with no counties covers every county not listed elsewhere." />
      <div className="space-y-3">
        {zones.map((z) => (
          <Card key={z.id} title={`${z.name}${z.isActive ? "" : " (inactive)"}`}>
            <details className="mb-5">
              <summary className="cursor-pointer text-[12.5px] text-stone-400">{z.counties.length ? `${z.counties.length} counties: ${z.counties.join(", ")}` : "All other counties"}. Edit zone</summary>
              <ActionForm action={saveZone} className="mt-4">
                <input type="hidden" name="id" value={z.id} />
                <div className="flex flex-wrap gap-2">
                  <input name="name" className="a-input max-w-xs" defaultValue={z.name} />
                  <input name="sortOrder" type="number" className="a-input w-24" defaultValue={z.sortOrder} />
                  <label className="flex items-center gap-2 text-[12.5px]"><input type="checkbox" name="isActive" defaultChecked={z.isActive} /> Active</label>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-1 text-[12px] sm:grid-cols-4 lg:grid-cols-6">
                  {KENYA_COUNTIES.map((c) => (
                    <label key={c} className={`flex items-center gap-1.5 ${!z.counties.includes(c) && assigned.has(c) ? "text-stone-600" : ""}`}>
                      <input type="checkbox" name="counties" value={c} defaultChecked={z.counties.includes(c)} /> {c}
                    </label>
                  ))}
                </div>
                <Submit className="mt-3">Save zone</Submit>
              </ActionForm>
            </details>
            <ul className="space-y-3">
              {z.rates.map((r) => (
                <li key={r.id} className="border border-white/[0.06] p-3">
                  <p className="mb-2 text-[12.5px] text-stone-400">
                    {r.name}: {r.fee ? formatKES(r.fee) : "Free"}{r.freeOver != null ? `, free over ${formatKES(r.freeOver)}` : ""}
                  </p>
                  <ActionForm action={saveRate}><RateFields r={r} zoneId={z.id} /></ActionForm>
                  <form action={removeRate} className="mt-2">
                    <input type="hidden" name="id" value={r.id} />
                    <Submit variant="danger" confirm="Remove this delivery option?">Remove</Submit>
                  </form>
                </li>
              ))}
              <li className="border border-dashed border-white/10 p-3">
                <p className="mb-2 text-[12.5px] text-stone-400">Add a delivery option to this zone</p>
                <ActionForm action={saveRate} resetOnSuccess><RateFields zoneId={z.id} /></ActionForm>
              </li>
            </ul>
          </Card>
        ))}
        <Card title="Add a zone">
          <ActionForm action={saveZone} resetOnSuccess className="flex flex-wrap gap-2">
            <input name="name" className="a-input max-w-xs" placeholder="Zone name, e.g. Coast" />
            <input type="hidden" name="isActive" value="on" />
            <Submit>Create zone</Submit>
          </ActionForm>
          <p className="mt-2 text-[11.5px] text-stone-500">After creating it, open the zone to choose its counties and add delivery options.</p>
        </Card>
      </div>
    </>
  );
}
