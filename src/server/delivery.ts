import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { deliveryRates, deliveryZones } from "@/db/schema";
import { sbGetRatesForCounty, sbGetRate, sbFreeDeliveryThreshold, type RateOption as SbRateOption } from "./sb-cart";

export type RateOption = SbRateOption;

export async function getRatesForCounty(county: string, orderValue: number): Promise<RateOption[]> {
  try {
    const zones = await db.query.deliveryZones.findMany({
      where: eq(deliveryZones.isActive, true),
      orderBy: [asc(deliveryZones.sortOrder)],
      with: { rates: { where: eq(deliveryRates.isActive, true), orderBy: [asc(deliveryRates.sortOrder)] } },
    });
    const c = county.trim().toLowerCase();
    const zone =
      zones.find((z) => z.counties.some((x) => x.toLowerCase() === c)) ?? zones.find((z) => z.counties.length === 0);
    if (!zone) return [];
    return zone.rates.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      baseFee: r.fee,
      fee: r.freeOver != null && orderValue >= r.freeOver ? 0 : r.fee,
      freeOver: r.freeOver,
      etaLabel: r.etaLabel,
      zone: zone.name,
    }));
  } catch {
    return await sbGetRatesForCounty(county, orderValue);
  }
}

export async function getRate(rateId: string, county: string, orderValue: number) {
  const rates = await getRatesForCounty(county, orderValue);
  return rates.find((r) => r.id === rateId) ?? null;
}

/** lowest free-delivery threshold, used for the "you're X away from free delivery" nudge */
export async function freeDeliveryThreshold() {
  try {
    const r = await db
      .select({ freeOver: deliveryRates.freeOver })
      .from(deliveryRates)
      .innerJoin(deliveryZones, eq(deliveryZones.id, deliveryRates.zoneId))
      .where(and(eq(deliveryRates.isActive, true), eq(deliveryZones.isActive, true)));
    const vals = r.map((x) => x.freeOver).filter((x): x is number => x != null && x > 0);
    return vals.length ? Math.min(...vals) : null;
  } catch {
    try {
      const { supabase } = await import("@/db/supabase");
      if (!supabase) return null;
      const { data } = await supabase
        .from("delivery_rates")
        .select("free_over, zone_id")
        .eq("is_active", true);
      const { data: zones } = await supabase
        .from("delivery_zones")
        .select("id")
        .eq("is_active", true);
      const zoneIds = new Set((zones ?? []).map((z: { id: string }) => z.id));
      const vals = (data ?? [])
        .filter((r: { free_over: number | null; zone_id: string }) => zoneIds.has(r.zone_id))
        .map((r: { free_over: number | null }) => r.free_over)
        .filter((x: number | null): x is number => x != null && x > 0);
      return vals.length ? Math.min(...vals) : null;
    } catch {
      return null;
    }
  }
}
