"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/components/admin/ui";
import { requireStaff } from "@/server/auth";
import { audit, HttpError } from "@/server/security";
import { getSettings, saveSetting } from "@/server/settings";
import { SETTING_KEYS, type SettingKey } from "@/server/settings-defaults";
import { storeImage } from "@/server/storage";

/*
 * Field names are dotted paths into the settings object, with an optional suffix:
 *   hero.heading                  plain string
 *   checkout.giftWrapFee__num     number
 *   announcement.enabled__bool    checkbox (a hidden "off" input precedes it)
 *   announcement.messages__lines  textarea, one item per line
 *   footer.columns.0.links__links textarea, "Label | /link" per line
 *   hero.image__file              image upload; replaces the value at hero.image when a file is chosen
 */

function setPath(obj: Record<string, unknown>, path: string, value: unknown) {
  const parts = path.split(".");
  let cur: Record<string, unknown> = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i]!;
    const nextIsIndex = /^\d+$/.test(parts[i + 1]!);
    if (cur[k] == null || typeof cur[k] !== "object") cur[k] = nextIsIndex ? [] : {};
    cur = cur[k] as Record<string, unknown>;
  }
  cur[parts[parts.length - 1]!] = value;
}

export async function saveContentAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    const u = await requireStaff("admin");
    const section = String(fd.get("__section")) as SettingKey;
    if (!SETTING_KEYS.includes(section)) throw new HttpError(400, "Unknown section");
    const current = structuredClone((await getSettings())[section]) as unknown as Record<string, unknown>;
    const root: Record<string, unknown> = { [section]: current };

    const bools = new Map<string, boolean>();
    for (const [rawKey, raw] of fd.entries()) {
      if (rawKey.startsWith("__") || rawKey.startsWith("$ACTION")) continue;
      const [path, kind] = rawKey.split("__") as [string, string | undefined];
      if (!path.startsWith(`${section}.`) && path !== section) continue;
      if (kind === "file") {
        if (raw instanceof File && raw.size > 0) setPath(root, path, (await storeImage(raw, "content", 2400)).url);
        continue;
      }
      const v = String(raw);
      if (kind === "bool") bools.set(path, v === "on" || bools.get(path) === true);
      else if (kind === "num") setPath(root, path, Number(v) || 0);
      else if (kind === "lines") setPath(root, path, v.split("\n").map((s) => s.trim()).filter(Boolean));
      else if (kind === "links")
        setPath(
          root,
          path,
          v
            .split("\n")
            .map((l) => l.split("|").map((s) => s.trim()))
            .filter((p) => p[0] && p[1])
            .map(([label, href]) => {
              if (!/^(\/|https?:\/\/|mailto:|tel:)/i.test(href!)) throw new HttpError(400, `"${href}" is not a valid link.`);
              return { label, href };
            }),
        );
      else {
        const val = v.trim();
        if (/(href|url|Url)$/i.test(path) && val && !/^(\/|https:\/\/|http:\/\/|mailto:|tel:)/i.test(val)) throw new HttpError(400, `"${val}" is not a valid link. Use a path like /shop or a full https:// address.`);
        setPath(root, path, val);
      }
    }
    for (const [p, b] of bools) setPath(root, p, b);

    await saveSetting(section, root[section] as never);
    await audit(u, "content.update", "settings", section);
    revalidatePath("/", "layout");
    return { ok: "Saved. The website has been updated." };
  } catch (e) {
    if (e instanceof HttpError) return { error: e.message };
    console.error(e);
    return { error: "Could not save." };
  }
}
