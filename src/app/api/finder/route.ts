import { z } from "zod";
import { loadCatalog } from "@/server/catalog";
import { jsonError } from "@/server/security";

const schema = z.object({
  gender: z.enum(["men", "women", "any"]),
  families: z.array(z.string().max(30)).max(6),
  occasions: z.array(z.string().max(30)).max(6),
  intensity: z.number().int().min(1).max(5),
  budget: z.object({ min: z.number().int().min(0), max: z.number().int().nullable() }),
});

export async function POST(req: Request) {
  try {
    const a = schema.parse(await req.json());
    const all = (await loadCatalog()).filter((p) => p.inStock && p.concentration !== "Gift Set");
    const scored = all
      .map((p) => {
        let score = 0;
        const reasons: string[] = [];
        if (a.gender === "any") score += p.gender === "unisex" ? 2 : 0.5;
        else if (p.gender === a.gender) score += 3;
        else if (p.gender === "unisex") score += 2;
        else score -= 6;
        if (a.families.includes(p.family)) {
          score += 5;
          reasons.push(`a ${p.family.toLowerCase()} composition, as you asked`);
        }
        const occ = p.occasions.filter((o) => a.occasions.includes(o));
        if (occ.length) {
          score += 2 * occ.length;
          reasons.push(`made for ${occ.slice(0, 2).join(" and ").toLowerCase()}`);
        }
        const diff = Math.abs(p.sillage - a.intensity);
        score += 3 - diff * 1.5;
        if (diff === 0) reasons.push(p.sillage >= 4 ? "projects the way you want" : "stays close and personal");
        const price = p.from?.price ?? 0;
        const inBudget = price >= a.budget.min && (a.budget.max == null || price <= a.budget.max);
        const anyInBudget = p.variants.some((v) => v.inStock && v.price >= a.budget.min && (a.budget.max == null || v.price <= a.budget.max));
        if (inBudget || anyInBudget) score += 3;
        else score -= 4;
        score += p.rating / 5 + Math.min(p.soldCount, 50) / 100;
        return { p, score, reasons };
      })
      .sort((x, y) => y.score - x.score)
      .slice(0, 3);
    return Response.json({
      results: scored.map(({ p, reasons }) => ({
        product: p,
        why: reasons.length ? `${reasons[0]!.charAt(0).toUpperCase()}${reasons[0]!.slice(1)}${reasons[1] ? `, and ${reasons[1]}` : ""}.` : "A beautifully balanced choice for your profile.",
      })),
    });
  } catch (e) {
    return jsonError(e);
  }
}
