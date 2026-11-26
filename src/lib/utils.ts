import clsx, { type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

const kes = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 });
export function formatKES(amount: number | null | undefined) {
  return `KES ${kes.format(Math.round(amount ?? 0))}`;
}

export function slugify(input: string) {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/**
 * Normalise a Kenyan mobile number to the 2547XXXXXXXX / 2541XXXXXXXX form Daraja expects.
 * Returns null when the number is not a valid Safaricom-style mobile number.
 */
export function normalizeKenyanPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let p = raw.replace(/[\s\-()]/g, "");
  if (p.startsWith("+")) p = p.slice(1);
  if (/^0[17]\d{8}$/.test(p)) p = "254" + p.slice(1);
  else if (/^[17]\d{8}$/.test(p)) p = "254" + p;
  return /^254[17]\d{8}$/.test(p) ? p : null;
}

export function displayPhone(p: string | null | undefined) {
  if (!p) return "";
  const n = normalizeKenyanPhone(p);
  if (!n) return p;
  return `+254 ${n.slice(3, 6)} ${n.slice(6, 9)} ${n.slice(9)}`;
}

export function formatDate(d: Date | string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  if (!d) return ", ";
  return new Intl.DateTimeFormat("en-KE", { timeZone: "Africa/Nairobi", ...opts }).format(new Date(d));
}

export function formatDateTime(d: Date | string | null | undefined) {
  return formatDate(d, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending_payment: "Pending payment",
  paid: "Paid",
  processing: "Processing",
  dispatched: "Dispatched",
  delivered: "Delivered",
  payment_failed: "Payment failed",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  unpaid: "Unpaid",
  pending: "Awaiting M-Pesa",
  paid: "Paid",
  failed: "Failed",
  refunded: "Refunded",
  partially_refunded: "Partially refunded",
};

export const GENDER_LABEL: Record<string, string> = { men: "For Him", women: "For Her", unisex: "Unisex" };

export const CONCENTRATIONS = [
  "Extrait de Parfum",
  "Parfum",
  "Eau de Parfum",
  "Eau de Toilette",
  "Eau de Cologne",
  "Perfume Oil",
  "Body Mist",
  "Gift Set",
] as const;

export const CONCENTRATION_SHORT: Record<string, string> = {
  "Extrait de Parfum": "Extrait",
  Parfum: "Parfum",
  "Eau de Parfum": "EDP",
  "Eau de Toilette": "EDT",
  "Eau de Cologne": "EDC",
  "Perfume Oil": "Oil",
  "Body Mist": "Mist",
  "Gift Set": "Set",
};

export const FAMILIES = ["Floral", "Woody", "Amber", "Fresh", "Citrus", "Gourmand", "Chypre", "Aromatic", "Leather", "Oud"] as const;
export const OCCASIONS = ["Everyday", "Office", "Evening", "Date night", "Special occasion", "Weekend"] as const;
export const SEASONS = ["Warm days", "Cool evenings", "Rainy season", "All year"] as const;

export const LONGEVITY_LABEL = ["", "Fleeting, 1 to 2 hours", "Moderate, 3 to 4 hours", "Lasting, 5 to 7 hours", "Long-lasting, 8 to 10 hours", "Exceptional, 12 hours or more"];
export const SILLAGE_LABEL = ["", "Intimate", "Soft", "Moderate", "Strong", "Enormous"];

export const KENYA_COUNTIES = [
  "Baringo", "Bomet", "Bungoma", "Busia", "Elgeyo-Marakwet", "Embu", "Garissa", "Homa Bay", "Isiolo", "Kajiado",
  "Kakamega", "Kericho", "Kiambu", "Kilifi", "Kirinyaga", "Kisii", "Kisumu", "Kitui", "Kwale", "Laikipia",
  "Lamu", "Machakos", "Makueni", "Mandera", "Marsabit", "Meru", "Migori", "Mombasa", "Murang'a", "Nairobi",
  "Nakuru", "Nandi", "Narok", "Nyamira", "Nyandarua", "Nyeri", "Samburu", "Siaya", "Taita-Taveta", "Tana River",
  "Tharaka-Nithi", "Trans Nzoia", "Turkana", "Uasin Gishu", "Vihiga", "Wajir", "West Pokot",
] as const;

export function percentOff(current: number, original: number | null | undefined) {
  if (!original || original <= current) return 0;
  return Math.round(((original - current) / original) * 100);
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]!.toUpperCase())
    .join("");
}

export function toArray(v: string | string[] | undefined | null): string[] {
  if (!v) return [];
  return (Array.isArray(v) ? v : v.split(",")).map((s) => s.trim()).filter(Boolean);
}

/** Parse a datetime-local value (no zone) as East Africa Time. */
export function parseEat(v: unknown): Date | null {
  if (!v) return null;
  const s = String(v);
  return new Date(/[zZ]|[+-]\d\d:\d\d$/.test(s) ? s : `${s.length === 16 ? `${s}:00` : s}+03:00`);
}

/** Format a Date for a datetime-local input in East Africa Time. */
export function toEatInput(d: Date | null | undefined) {
  return d ? new Date(d.getTime() + 3 * 3600_000).toISOString().slice(0, 16) : "";
}
