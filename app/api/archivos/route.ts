import { env } from "cloudflare:workers";
import { isOwner, localWrite, invalid, denied } from "../access";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  if (!localWrite(req) || !(await isOwner())) return denied();
  const mime = req.headers.get("content-type")?.split(";")[0] || "";
  if (
    ![
      "image/jpeg",
      "image/png",
      "image/webp",
      "video/mp4",
      "video/webm",
    ].includes(mime)
  )
    return invalid();
  const size = Number(req.headers.get("content-length"));
  if (!(size > 0 && size <= 25 * 1024 * 1024) || !req.body) return invalid();
  const id = crypto.randomUUID();
  await env.BUCKET!.put(id, await req.arrayBuffer(), {
    httpMetadata: { contentType: mime },
  });
  return Response.json({
    src: "/api/archivos?id=" + id,
    video: mime.startsWith("video"),
  });
}
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id || !/^[-a-f0-9]{36}$/.test(id)) return invalid();
  const f = await env.BUCKET!.get(id, { range: req.headers });
  if (!f) return new Response(null, { status: 404 });
  const headers = new Headers({
    "Content-Type": f.httpMetadata?.contentType || "application/octet-stream",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=86400",
  });
  const r = f.range;
  if (r && "offset" in r && r.offset != null && r.length != null) {
    headers.set(
      "Content-Range",
      "bytes " + r.offset + "-" + (r.offset + r.length - 1) + "/" + f.size,
    );
    return new Response(f.body, { status: 206, headers });
  }
  return new Response(f.body, { headers });
}
