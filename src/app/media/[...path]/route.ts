import { readFile } from "node:fs/promises";
import path from "node:path";
import { localUploadRoot } from "@/server/storage";

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await params;
  const root = localUploadRoot();
  const file = path.resolve(root, ...parts);
  if (!file.startsWith(root + path.sep) || !/\.(webp|png|jpe?g|avif)$/i.test(file)) return new Response("Not found", { status: 404 });
  try {
    const data = await readFile(file);
    const ext = path.extname(file).slice(1).toLowerCase();
    const type = ext === "jpg" ? "image/jpeg" : `image/${ext}`;
    return new Response(new Uint8Array(data), { headers: { "Content-Type": type, "Cache-Control": "public, max-age=31536000, immutable" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
