import { env } from "@/db/runtime";
import { formats, maxFile, matchesMedia } from "../gallery";
import { chunkSize } from "../upload";

// The calling route must check the owner session before accepting any part.
export async function receiveMedia(req: Request) {
  const mime = req.headers.get("content-type")?.split(";")[0] || "";
  const invalid = () =>
    Response.json(
      { error: "Revisa el formato y el tamaño del archivo (hasta 25 MB)." },
      { status: 400 },
    );
  const id = req.headers.get("x-upload");
  const size = Number(req.headers.get("content-length"));
  if (
    !formats.some((t) => t === mime) ||
    size <= 0 ||
    size > maxFile ||
    !Number.isSafeInteger(size)
  )
    return invalid();
  let buffer = await req.arrayBuffer();
  if (buffer.byteLength !== size) return invalid();
  if (id !== null) {
    const n = Number(req.headers.get("x-part")),
      total = Number(req.headers.get("x-total"));
    if (
      !/^[a-f0-9-]{36}$/.test(id) ||
      !Number.isSafeInteger(n) ||
      n < 0 ||
      !Number.isSafeInteger(total) ||
      total <= chunkSize ||
      total > maxFile ||
      Math.min(chunkSize, total - n * chunkSize) !== size
    )
      return invalid();
    const key = (i: number) => "chunks/" + id + "/" + i;
    if (!n && !matchesMedia(new Uint8Array(buffer), mime)) return invalid();
    if ((n + 1) * chunkSize < total) {
      await env.BUCKET!.put(key(n), buffer, {
        httpMetadata: { contentType: mime },
      });
      return Response.json({ received: n }, { status: 202 });
    }
    const all = new Uint8Array(total);
    for (let i = 0; i < n; i++) {
      const part = await env.BUCKET!.get(key(i));
      if (
        !part ||
        part.size !== chunkSize ||
        part.httpMetadata?.contentType !== mime
      )
        return invalid();
      all.set(new Uint8Array(await part.arrayBuffer()), i * chunkSize);
    }
    all.set(new Uint8Array(buffer), n * chunkSize);
    buffer = all.buffer;
    await env.BUCKET!.delete(Array.from({ length: n }, (_, i) => key(i)));
  }
  if (!matchesMedia(new Uint8Array(buffer), mime)) return invalid();
  return { buffer, mime };
}
