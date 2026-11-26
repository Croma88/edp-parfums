import "server-only";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { HttpError, randomToken } from "./security";

/**
 * Image storage. Every upload is validated, resized and converted to WebP, then saved to:
 *   - Cloudinary        when CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET are set
 *   - Supabase Storage  when SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / SUPABASE_BUCKET are set
 *   - local disk        (UPLOAD_DIR, default ./storage/uploads, served at /media) otherwise, fine for development or a VPS, NOT for Vercel.
 */

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/avif"];

export type StoredImage = { url: string; width: number; height: number };

export async function storeImage(file: File, folder = "products", maxWidth = 2000): Promise<StoredImage> {
  if (!ALLOWED.includes(file.type)) throw new HttpError(400, "Please upload a JPG, PNG, WebP or AVIF image.");
  if (file.size > MAX_BYTES) throw new HttpError(400, "Images must be 10 MB or smaller.");
  const input = Buffer.from(await file.arrayBuffer());
  let out: Buffer;
  let meta: sharp.OutputInfo;
  try {
    const r = await sharp(input, { failOn: "error" })
      .rotate()
      .resize({ width: maxWidth, withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer({ resolveWithObject: true });
    out = r.data;
    meta = r.info;
  } catch {
    throw new HttpError(400, "That file doesn't appear to be a valid image.");
  }
  const name = `${folder}/${Date.now()}-${randomToken(6)}.webp`;

  if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const publicId = name.replace(/\.webp$/, "");
    const toSign = `folder=amani&public_id=${publicId}&timestamp=${timestamp}${process.env.CLOUDINARY_API_SECRET}`;
    const signature = createHash("sha1").update(toSign).digest("hex");
    const fd = new FormData();
    fd.set("file", new Blob([new Uint8Array(out)], { type: "image/webp" }));
    fd.set("api_key", process.env.CLOUDINARY_API_KEY);
    fd.set("timestamp", timestamp);
    fd.set("folder", "amani");
    fd.set("public_id", publicId);
    fd.set("signature", signature);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`, { method: "POST", body: fd });
    if (!res.ok) throw new HttpError(502, `Image upload failed: ${await res.text()}`);
    const j = (await res.json()) as { secure_url: string; width: number; height: number };
    return { url: j.secure_url, width: j.width, height: j.height };
  }

  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const bucket = process.env.SUPABASE_BUCKET || "media";
    const res = await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/${bucket}/${name}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "image/webp", "x-upsert": "false" },
      body: new Uint8Array(out),
    });
    if (!res.ok) throw new HttpError(502, `Image upload failed: ${await res.text()}`);
    return { url: `${process.env.SUPABASE_URL}/storage/v1/object/public/${bucket}/${name}`, width: meta.width, height: meta.height };
  }

  const dest = path.join(localUploadRoot(), name);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, out);
  return { url: `/media/${name}`, width: meta.width, height: meta.height };
}

export function localUploadRoot() {
  return path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), "storage", "uploads"));
}
