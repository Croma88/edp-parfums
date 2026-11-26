/**
 * Generates the placeholder art direction: flat-colour still lifes (no gradients),
 * rendered from SVG to WebP with sharp. Replace with real photography via Admin.
 *
 *   npx tsx scripts/generate-images.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const OUT = path.join(process.cwd(), "public", "images");
mkdirSync(path.join(OUT, "products"), { recursive: true });
mkdirSync(path.join(OUT, "categories"), { recursive: true });

const SERIF = "Cardo, 'Crimson Text', Lora, serif";

export type Shape = "slab" | "round" | "tall" | "arch" | "faceted" | "hex" | "oil" | "mist" | "gift";
export type Art = { liquid: string; cap: string; shape: Shape; bg: string; floor: string; label?: string; house?: string };

function rgb(hex: string) {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return h.match(/\w\w/g)!.map((x) => parseInt(x, 16));
}
function mix(hex: string, other: string, t: number) {
  const a = rgb(hex);
  const b = rgb(other);
  return "#" + a.map((v, i) => Math.round(v + (b[i]! - v) * t).toString(16).padStart(2, "0")).join("");
}

/** A bottle drawn bottom-centred at (cx, by), roughly 1 unit = 1 px at scale 1 (body ~ 360 px tall). */
export function bottle(shape: Shape, cx: number, by: number, s: number, liquid: string, cap: string, label = "", house = "") {
  const glass = mix(liquid, "#ffffff", 0.18);
  const air = mix(liquid, "#ffffff", 0.55);
  const shade = mix(liquid, "#000000", 0.22);
  const g: string[] = [];
  const S = (n: number) => n * s;
  let bodyW = 280,
    bodyH = 340,
    capW = 130,
    capH = 110,
    neckH = 22,
    radius = 18;
  if (shape === "tall") [bodyW, bodyH, capW, capH] = [190, 430, 92, 120];
  if (shape === "round") [bodyW, bodyH, capW, capH] = [320, 320, 120, 90];
  if (shape === "faceted") [bodyW, bodyH, capW, capH] = [300, 330, 150, 120];
  if (shape === "hex") [bodyW, bodyH, capW, capH] = [260, 360, 120, 150];
  if (shape === "arch") [bodyW, bodyH, capW, capH] = [260, 380, 96, 80];
  if (shape === "oil") [bodyW, bodyH, capW, capH, neckH] = [120, 200, 54, 190, 10];
  if (shape === "mist") [bodyW, bodyH, capW, capH] = [170, 460, 120, 60];

  const x0 = cx - S(bodyW) / 2;
  const top = by - S(bodyH);
  // shadow: flat ellipse, single tone
  g.push(`<ellipse cx="${cx + S(40)}" cy="${by + S(6)}" rx="${S(bodyW * 0.75)}" ry="${S(16)}" fill="#000" opacity="0.16"/>`);

  if (shape === "gift") {
    const w = S(420), h = S(280);
    g.push(`<rect x="${cx - w / 2}" y="${by - h}" width="${w}" height="${h}" fill="${liquid}"/>`);
    g.push(`<rect x="${cx - w / 2}" y="${by - h}" width="${w}" height="${S(60)}" fill="${mix(liquid, "#000", 0.12)}"/>`);
    g.push(`<rect x="${cx - S(18)}" y="${by - h}" width="${S(36)}" height="${h}" fill="${cap}"/>`);
    g.push(`<path d="M${cx} ${by - h} q ${S(-90)} ${S(-90)} ${S(-120)} ${S(-20)} q ${S(40)} ${S(30)} ${S(120)} ${S(20)}z M${cx} ${by - h} q ${S(90)} ${S(-90)} ${S(120)} ${S(-20)} q ${S(-40)} ${S(30)} ${S(-120)} ${S(20)}z" fill="${cap}"/>`);
    g.push(`<text x="${cx}" y="${by - h / 2 + S(30)}" text-anchor="middle" font-family="${SERIF}" font-size="${S(30)}" letter-spacing="${S(10)}" fill="${mix(cap, "#fff", 0.2)}">${house.toUpperCase()}</text>`);
    return g.join("");
  }

  // body path per shape
  let body: string;
  if (shape === "round") {
    const r = S(bodyW / 2);
    body = `<circle cx="${cx}" cy="${by - r}" r="${r}" FILL/>`;
  } else if (shape === "arch") {
    const r = S(bodyW / 2);
    body = `<path d="M${x0} ${by} V${top + r} A${r} ${r} 0 0 1 ${x0 + S(bodyW)} ${top + r} V${by} Z" FILL/>`;
  } else if (shape === "faceted") {
    const c = S(46);
    body = `<path d="M${x0 + c} ${top} H${x0 + S(bodyW) - c} L${x0 + S(bodyW)} ${top + c} V${by - c} L${x0 + S(bodyW) - c} ${by} H${x0 + c} L${x0} ${by - c} V${top + c} Z" FILL/>`;
  } else if (shape === "hex") {
    const c = S(60);
    body = `<path d="M${x0 + c} ${top} H${x0 + S(bodyW) - c} L${x0 + S(bodyW)} ${top + c * 1.4} V${by} H${x0} V${top + c * 1.4} Z" FILL/>`;
  } else if (shape === "oil") {
    body = `<rect x="${x0}" y="${top}" width="${S(bodyW)}" height="${S(bodyH)}" rx="${S(14)}" FILL/>`;
  } else if (shape === "mist") {
    body = `<rect x="${x0}" y="${top}" width="${S(bodyW)}" height="${S(bodyH)}" rx="${S(26)}" FILL/>`;
  } else {
    body = `<rect x="${x0}" y="${top}" width="${S(bodyW)}" height="${S(bodyH)}" rx="${S(radius)}" FILL/>`;
  }
  const clipId = `c${Math.round(cx)}${Math.round(by)}${shape}`;
  g.push(`<clipPath id="${clipId}">${body.replace("FILL", "")}</clipPath>`);
  g.push(body.replace("FILL", `fill="${glass}"`));
  // liquid level with air pocket above
  g.push(`<g clip-path="url(#${clipId})">`);
  g.push(`<rect x="${x0 - 10}" y="${top - 10}" width="${S(bodyW) + 20}" height="${S(bodyH * 0.14) + 10}" fill="${air}"/>`);
  g.push(`<rect x="${x0 - 10}" y="${top + S(bodyH * 0.14)}" width="${S(bodyW) + 20}" height="${S(bodyH)}" fill="${liquid}"/>`);
  // flat facets: right shade band, left highlight band
  g.push(`<rect x="${x0 + S(bodyW * 0.74)}" y="${top - 10}" width="${S(bodyW * 0.3)}" height="${S(bodyH) + 20}" fill="${shade}" opacity="0.55"/>`);
  g.push(`<rect x="${x0 + S(bodyW * 0.1)}" y="${top + S(bodyH * 0.08)}" width="${S(Math.max(8, bodyW * 0.05))}" height="${S(bodyH * 0.8)}" fill="#ffffff" opacity="0.38"/>`);
  g.push(`<rect x="${x0 + S(bodyW * 0.18)}" y="${top + S(bodyH * 0.08)}" width="${S(3)}" height="${S(bodyH * 0.8)}" fill="#ffffff" opacity="0.25"/>`);
  g.push(`</g>`);
  // label
  if (label && shape !== "oil") {
    const lw = S(Math.min(bodyW * 0.62, 190));
    const lh = S(shape === "mist" ? 120 : 92);
    const ly = shape === "round" ? by - S(bodyW / 2) - lh / 2 + S(16) : by - S(bodyH * 0.5) - lh / 2 + S(26);
    g.push(`<rect x="${cx - lw / 2}" y="${ly}" width="${lw}" height="${lh}" fill="#F7F4EF" opacity="0.92"/>`);
    g.push(`<text x="${cx}" y="${ly + lh * 0.42}" text-anchor="middle" font-family="${SERIF}" font-size="${S(11)}" letter-spacing="${S(4)}" fill="#7D7264">${house.toUpperCase()}</text>`);
    const fs = label.length > 12 ? 17 : 21;
    g.push(`<text x="${cx}" y="${ly + lh * 0.75}" text-anchor="middle" font-family="${SERIF}" font-size="${S(fs)}" fill="#171512">${label}</text>`);
  }
  // neck + cap
  const neckY = top - S(neckH);
  g.push(`<rect x="${cx - S(capW * 0.34)}" y="${neckY}" width="${S(capW * 0.68)}" height="${S(neckH) + 2}" fill="${mix(cap, "#000", 0.25)}"/>`);
  if (shape === "round" || shape === "arch") {
    g.push(`<rect x="${cx - S(capW / 2)}" y="${neckY - S(capH)}" width="${S(capW)}" height="${S(capH)}" rx="${S(capW / 2)}" fill="${cap}"/>`);
  } else if (shape === "oil") {
    g.push(`<rect x="${cx - S(capW / 2)}" y="${neckY - S(capH * 0.35)}" width="${S(capW)}" height="${S(capH * 0.35)}" fill="${cap}"/>`);
    g.push(`<rect x="${cx - S(capW * 0.32)}" y="${neckY - S(capH)}" width="${S(capW * 0.64)}" height="${S(capH * 0.66)}" rx="${S(capW * 0.32)}" fill="${mix(cap, "#000", 0.35)}"/>`);
  } else if (shape === "mist") {
    g.push(`<rect x="${cx - S(capW / 2)}" y="${neckY - S(capH)}" width="${S(capW)}" height="${S(capH)}" fill="${cap}"/>`);
    g.push(`<rect x="${cx - S(18)}" y="${neckY - S(capH) - S(30)}" width="${S(36)}" height="${S(30)}" fill="${mix(cap, "#000", 0.3)}"/>`);
  } else {
    g.push(`<rect x="${cx - S(capW / 2)}" y="${neckY - S(capH)}" width="${S(capW)}" height="${S(capH)}" fill="${cap}"/>`);
  }
  // cap highlight facet
  g.push(`<rect x="${cx - S(capW / 2) + S(capW * 0.12)}" y="${neckY - S(capH) + S(10)}" width="${S(6)}" height="${S(capH) - S(20)}" fill="#fff" opacity="0.28"/>`);
  return g.join("");
}

function svg(w: number, h: number, inner: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`;
}

function petal(cx: number, cy: number, r: number, rot: number, fill: string) {
  return `<ellipse cx="${cx}" cy="${cy - r * 0.55}" rx="${r * 0.34}" ry="${r * 0.6}" fill="${fill}" transform="rotate(${rot} ${cx} ${cy})"/>`;
}
function flower(cx: number, cy: number, r: number, fill = "#F7F4EF", centre = "#D9B25F") {
  let s = "";
  for (let i = 0; i < 5; i++) s += petal(cx, cy, r, i * 72 + 12, fill);
  return s + `<circle cx="${cx}" cy="${cy}" r="${r * 0.14}" fill="${centre}"/>`;
}
function leaf(x: number, y: number, len: number, rot: number, fill: string) {
  return `<path d="M${x} ${y} q ${len * 0.5} ${-len * 0.32} ${len} 0 q ${-len * 0.5} ${len * 0.32} ${-len} 0z" fill="${fill}" transform="rotate(${rot} ${x} ${y})"/>`;
}
function stone(x: number, y: number, w: number, h: number, fill: string, line: string) {
  return `<path d="M${x} ${y + h} L${x + w * 0.04} ${y + h * 0.12} L${x + w * 0.5} ${y} L${x + w * 0.96} ${y + h * 0.1} L${x + w} ${y + h} Z" fill="${fill}"/>` + `<path d="M${x + w * 0.2} ${y + h * 0.5} h ${w * 0.3} M${x + w * 0.58} ${y + h * 0.72} h ${w * 0.26}" stroke="${line}" stroke-width="2"/>`;
}

export function productFront(a: Art) {
  const W = 1200,
    H = 1500;
  const floorY = 1180;
  const inner =
    `<rect width="${W}" height="${H}" fill="${a.bg}"/>` +
    `<rect y="${floorY}" width="${W}" height="${H - floorY}" fill="${a.floor}"/>` +
    // plinth
    `<rect x="230" y="${floorY - 70}" width="740" height="70" fill="${mix(a.floor, "#000", 0.08)}"/>` +
    `<rect x="230" y="${floorY - 70}" width="740" height="8" fill="${mix(a.floor, "#fff", 0.3)}"/>` +
    bottle(a.shape, 600, floorY - 70, a.shape === "oil" ? 2.4 : a.shape === "gift" ? 1.5 : a.shape === "tall" || a.shape === "mist" ? 1.6 : 1.75, a.liquid, a.cap, a.label, a.house);
  return svg(W, H, inner);
}

export function productAngle(a: Art) {
  const W = 1200,
    H = 1500;
  const dark = mix(a.liquid, "#000", 0.72);
  const inner =
    `<rect width="${W}" height="${H}" fill="${dark}"/>` +
    // light shaft: a single flat translucent plane
    `<path d="M520 0 L1200 0 L1200 520 L700 1500 L180 1500 Z" fill="#F7F4EF" opacity="0.07"/>` +
    stone(-60, 1060, 1320, 520, mix(a.floor, "#000", 0.45), mix(a.floor, "#000", 0.6)) +
    bottle(a.shape, 640, 1150, a.shape === "oil" ? 2.1 : 1.6, a.liquid, a.cap, a.label, a.house) +
    flower(300, 1130, 90, "#EFE6D8") +
    leaf(150, 1210, 210, -18, mix(a.floor, "#3d4a2a", 0.7));
  return svg(W, H, inner);
}

async function write(file: string, svgText: string, width?: number) {
  let img = sharp(Buffer.from(svgText));
  if (width) img = img.resize({ width });
  await img.webp({ quality: 86 }).toFile(path.join(OUT, file));
}

/* ───── Product art definitions (also consumed by the seed) ───── */
export const PRODUCT_ART: Record<string, Art> = {
  "savanna-dusk": { liquid: "#B8743A", cap: "#B99A62", shape: "arch", bg: "#E9DED0", floor: "#D8C8B3", label: "Savanna Dusk", house: "Amani Atelier" },
  "lamu-tide": { liquid: "#8FA7A3", cap: "#E9E4DA", shape: "tall", bg: "#DCE1DC", floor: "#C9CFC8", label: "Lamu Tide", house: "Amani Atelier" },
  "karura-vetiver": { liquid: "#6E7444", cap: "#171512", shape: "slab", bg: "#E4E0D2", floor: "#CFC9B4", label: "Karura Vetiver", house: "Amani Atelier" },
  "vanilla-ember": { liquid: "#A0582B", cap: "#3B2416", shape: "round", bg: "#EADBCB", floor: "#D9C3AC", label: "Vanilla Ember", house: "Amani Atelier" },
  "nuit-de-jasmin": { liquid: "#D9BF7E", cap: "#F2EEE7", shape: "round", bg: "#F0E9DD", floor: "#E0D3BE", label: "Nuit de Jasmin", house: "Maison Lisière" },
  "rose-velours": { liquid: "#9C3B45", cap: "#B99A62", shape: "faceted", bg: "#EBDAD5", floor: "#D9C0B9", label: "Rose Velours", house: "Maison Lisière" },
  "ombre-cuir": { liquid: "#4A2E22", cap: "#171512", shape: "slab", bg: "#D9CFC4", floor: "#C2B4A5", label: "Ombre Cuir", house: "Maison Lisière" },
  "bergamo-1907": { liquid: "#E6CF72", cap: "#F7F4EF", shape: "tall", bg: "#EFE9D6", floor: "#E0D7BC", label: "Bergamo 1907", house: "Casa Bergamo" },
  "fico-verde": { liquid: "#7C8B4E", cap: "#E9DED0", shape: "round", bg: "#E1E4D4", floor: "#CDD1BB", label: "Fico Verde", house: "Casa Bergamo" },
  "majlis-noir": { liquid: "#2A1A16", cap: "#B99A62", shape: "hex", bg: "#D6CBBE", floor: "#BFAF9D", label: "Majlis Noir", house: "Dar Al Oud" },
  "amber-sultan": { liquid: "#8E4A1C", cap: "#B99A62", shape: "faceted", bg: "#E6D5C1", floor: "#D2BB9F", label: "Amber Sultan", house: "Dar Al Oud" },
  "oud-oil-royale": { liquid: "#5A3418", cap: "#B99A62", shape: "oil", bg: "#E3D6C6", floor: "#CDBCA7", label: "", house: "Dar Al Oud" },
  "nordic-cedar": { liquid: "#8D9AA3", cap: "#2D3238", shape: "tall", bg: "#DFE0DC", floor: "#C8CAC4", label: "Nordic Cedar", house: "Nordvik" },
  "snow-musk": { liquid: "#E7E1DA", cap: "#C7B8A6", shape: "arch", bg: "#ECE8E2", floor: "#D9D2C8", label: "Snow Musk", house: "Nordvik" },
  "coastal-fig-body-mist": { liquid: "#C9B59A", cap: "#F7F4EF", shape: "mist", bg: "#EEE6DA", floor: "#DDD0BD", label: "Coastal Fig", house: "Casa Bergamo" },
  "atelier-discovery-set": { liquid: "#171512", cap: "#B99A62", shape: "gift", bg: "#E9DED0", floor: "#D8C8B3", label: "", house: "Amani" },
  "rose-velours-coffret": { liquid: "#F2EEE7", cap: "#9C3B45", shape: "gift", bg: "#EBDAD5", floor: "#D9C0B9", label: "", house: "Lisière" },
};

const CATEGORY_ART: Record<string, Art> = {
  "mens-perfumes": { ...PRODUCT_ART["karura-vetiver"]!, bg: "#CFC9B4", label: "" },
  "womens-perfumes": { ...PRODUCT_ART["rose-velours"]!, bg: "#E3CBC4", label: "" },
  "unisex-fragrances": { ...PRODUCT_ART["savanna-dusk"]!, bg: "#DCCBB6", label: "" },
  "luxury-collections": { ...PRODUCT_ART["majlis-noir"]!, bg: "#2A2420", floor: "#3a322b", label: "" },
  "gift-sets": { ...PRODUCT_ART["atelier-discovery-set"]!, bg: "#D8C8B3" },
  "perfume-oils": { ...PRODUCT_ART["oud-oil-royale"]!, bg: "#D6C4AE" },
  miniatures: { ...PRODUCT_ART["nuit-de-jasmin"]!, bg: "#E6DCCB", label: "" },
  "body-mists": { ...PRODUCT_ART["coastal-fig-body-mist"]!, bg: "#E2D6C3", label: "" },
};

function hero() {
  const W = 2400, H = 1400;
  const inner =
    `<rect width="${W}" height="${H}" fill="#14100c"/>` +
    // warm wall plane on the right where the light falls
    `<rect x="1150" width="${W - 1150}" height="${H}" fill="#3a2a1d"/>` +
    // window light: flat translucent parallelograms
    `<path d="M1500 0 L1900 0 L1640 1400 L1240 1400 Z" fill="#E9C99A" opacity="0.16"/>` +
    `<path d="M1960 0 L2160 0 L1900 1400 L1700 1400 Z" fill="#E9C99A" opacity="0.10"/>` +
    // travertine plinth
    stone(1180, 1040, 1080, 360, "#B79C7C", "#9b8063") +
    `<rect x="1180" y="1040" width="1080" height="10" fill="#cdb393"/>` +
    // a rough rock at the back
    `<path d="M2050 1040 L2090 820 L2230 760 L2360 860 L2400 1040 Z" fill="#5a4330"/>` +
    `<path d="M2090 820 L2230 760 L2250 900 Z" fill="#6b5039"/>` +
    bottle("arch", 1700, 1040, 1.7, "#B8743A", "#B99A62", "Savanna Dusk", "Amani Atelier") +
    flower(1290, 1010, 120, "#F4EDE2", "#D9B25F") +
    leaf(1180, 1060, 260, -14, "#4c5232") +
    leaf(1240, 1070, 200, -40, "#5b6239");
  return svg(W, H, inner);
}

function bannerGift() {
  const W = 1600, H = 1200;
  const inner =
    `<rect width="${W}" height="${H}" fill="#1a1511"/>` +
    `<path d="M900 0 L1300 0 L1000 1200 L600 1200 Z" fill="#F7F4EF" opacity="0.05"/>` +
    `<rect y="930" width="${W}" height="270" fill="#2b231c"/>` +
    bottle("gift", 1060, 960, 1.35, "#0f0c0a", "#B99A62", "", "Amani") +
    bottle("tall", 1430, 960, 0.85, "#B8743A", "#B99A62", "", "") +
    bottle("oil", 1300, 960, 1.1, "#5A3418", "#B99A62") +
    flower(760, 950, 80, "#EFE6D8") +
    leaf(640, 990, 170, -10, "#4c5232");
  return svg(W, H, inner);
}

function bannerNew() {
  const W = 1600, H = 1200;
  const lemon = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#E8C64A"/><circle cx="${x}" cy="${y}" r="${r * 0.82}" fill="#F3E3A1"/>` + Array.from({ length: 8 }, (_, i) => `<path d="M${x} ${y} L${x + r * 0.78 * Math.cos((i * Math.PI) / 4)} ${y + r * 0.78 * Math.sin((i * Math.PI) / 4)}" stroke="#E8C64A" stroke-width="5"/>`).join("");
  const inner =
    `<rect width="${W}" height="${H}" fill="#E9DED0"/>` +
    `<rect y="930" width="${W}" height="270" fill="#D8C8B3"/>` +
    leaf(1500, 980, 300, 200, "#5b6239") +
    leaf(1520, 900, 260, 230, "#6d7445") +
    bottle("slab", 1180, 960, 1.25, "#E6CF72", "#171512", "Bergamo 1907", "Casa Bergamo") +
    lemon(1450, 1010, 80) +
    lemon(880, 1030, 64) +
    `<path d="M780 1060 a 70 70 0 0 1 140 0 z" fill="#E8C64A"/>`;
  return svg(W, H, inner);
}

function story() {
  const W = 1200, H = 1500;
  const pod = (x: number, y: number, len: number, rot: number) => `<rect x="${x}" y="${y}" width="${len}" height="16" rx="8" fill="#2a1a12" transform="rotate(${rot} ${x} ${y})"/>`;
  const inner =
    `<rect width="${W}" height="${H}" fill="#D8C8B3"/>` +
    `<rect x="0" y="0" width="${W}" height="${H}" fill="#E9DED0"/>` +
    // linen cloth plane
    `<path d="M0 760 L1200 640 L1200 1500 L0 1500 Z" fill="#CDBBA3"/>` +
    `<path d="M0 760 L1200 640 L1200 668 L0 790 Z" fill="#BFA98E"/>` +
    pod(260, 980, 420, -12) + pod(300, 1030, 380, -8) + pod(340, 1080, 300, -14) +
    // resin chunks
    `<path d="M780 1150 l60 -40 l70 20 l-10 70 l-80 20z" fill="#C2862F"/><path d="M880 1240 l40 -30 l50 20 l-20 50 l-60 0z" fill="#A86E22"/>` +
    // cedar shavings
    `<rect x="700" y="900" width="320" height="34" fill="#9c6b45" transform="rotate(18 700 900)"/>` +
    `<rect x="720" y="950" width="260" height="20" fill="#b07b52" transform="rotate(14 720 950)"/>` +
    flower(470, 1270, 120, "#F7F4EF") + flower(640, 1340, 80, "#F7F4EF") +
    petal(900, 1380, 90, 40, "#C9858A") + petal(980, 1350, 80, -20, "#B86A70") +
    bottle("arch", 640, 820, 0.9, "#B8743A", "#B99A62", "", "");
  return svg(W, H, inner);
}

async function main() {
  await write("hero.webp", hero(), 2400);
  await write("banner-gift.webp", bannerGift());
  await write("banner-new.webp", bannerNew());
  await write("story.webp", story());
  for (const [slug, art] of Object.entries(PRODUCT_ART)) {
    await write(`products/${slug}-1.webp`, productFront(art));
    await write(`products/${slug}-2.webp`, productAngle(art));
  }
  for (const [slug, art] of Object.entries(CATEGORY_ART)) {
    const W = 900, H = 1200;
    const inner = `<rect width="${W}" height="${H}" fill="${art.bg}"/><rect y="900" width="${W}" height="300" fill="${art.floor}"/>` + bottle(art.shape, 450, 940, art.shape === "oil" ? 1.6 : art.shape === "gift" ? 1.3 : 1.25, art.liquid, art.cap, art.label, art.house);
    await write(`categories/${slug}.webp`, svg(W, H, inner));
  }
  writeFileSync(path.join(OUT, ".generated"), new Date().toISOString());
  console.log("✓ Images written to public/images");
}

if (process.argv[1]?.endsWith("generate-images.ts")) main();
