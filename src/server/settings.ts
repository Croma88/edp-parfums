import "server-only";
import { cache } from "react";
import { db } from "@/db";
import { siteSettings } from "@/db/schema";
import { DEFAULT_SETTINGS, type SettingKey, type SiteSettings } from "./settings-defaults";
import { sbGetSettings } from "./sb-catalog";

function merge<T>(base: T, override: unknown): T {
  if (override === undefined || override === null) return base;
  if (Array.isArray(base)) return (Array.isArray(override) ? override : base) as T;
  if (typeof base === "object" && base !== null && typeof override === "object" && !Array.isArray(override)) {
    const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
    for (const [k, v] of Object.entries(override as Record<string, unknown>)) {
      out[k] = k in out ? merge(out[k], v) : v;
    }
    return out as T;
  }
  return override as T;
}

export const getSettings = cache(async (): Promise<SiteSettings> => {
  try {
    const rows = await db.select().from(siteSettings);
    const out = { ...DEFAULT_SETTINGS } as SiteSettings;
    for (const r of rows) {
      const key = r.key as SettingKey;
      if (key in DEFAULT_SETTINGS) {
        (out as Record<string, unknown>)[key] = merge(DEFAULT_SETTINGS[key], r.value);
      }
    }
    return out;
  } catch {
    return await sbGetSettings();
  }
});

export async function saveSetting<K extends SettingKey>(key: K, value: SiteSettings[K]) {
  await db
    .insert(siteSettings)
    .values({ key, value })
    .onConflictDoUpdate({ target: siteSettings.key, set: { value, updatedAt: new Date() } });
}
