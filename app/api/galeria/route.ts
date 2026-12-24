import { env } from "cloudflare:workers";
import { z } from "zod";
import { eq, and, desc, asc, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { galleries, uploads } from "@/db/schema";
import { formats, maxFile, maxShots, matchesMedia } from "../../gallery";
import { isOwner, localWrite } from "../access";
import { readCatalog } from "../catalog";
export const dynamic = "force-dynamic";
const reply = (obj: unknown, status = 200) =>
  Response.json(obj, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (error: string, status = 400) => reply({ error }, status);
const uuid = z.string().uuid();
const key = (id: string) => "galeria/" + id;
async function media(req: Request, id: string) {
  const missing = () =>
    new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  if (!uuid.safeParse(id).success) return missing();
  const row = await getDb()
    .select({ published: galleries.published, mime: uploads.mime })
    .from(uploads)
    .innerJoin(galleries, eq(uploads.gallery, galleries.id))
    .where(eq(uploads.id, id))
    .get();
  if (!row || (!row.published && !(await isOwner()))) return missing();
  const obj = await env.BUCKET!.get(key(id), { range: req.headers });
  if (!obj) return missing();
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "Content-Type": row.mime,
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
  });
  const r = obj.range;
  if (req.headers.has("range") && r) {
    const start =
      "suffix" in r && typeof r.suffix === "number"
        ? Math.max(0, obj.size - r.suffix)
        : "offset" in r
          ? (r.offset ?? 0)
          : 0;
    const length =
      "length" in r && r.length !== undefined
        ? Math.min(obj.size - start, r.length)
        : obj.size - start;
    headers.set(
      "Content-Range",
      "bytes " + start + "-" + (start + length - 1) + "/" + obj.size,
    );
    headers.set("Content-Length", String(length));
    return new Response(obj.body, { status: 206, headers });
  }
  headers.set("Content-Length", String(obj.size));
  return new Response(obj.body, { headers });
}
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const id = params.get("archivo");
  if (id) return media(req, id);
  const manage = params.has("gestionar");
  if (manage && !(await isOwner()))
    return fail("Solo el propietario puede administrar los álbumes.", 403);
  const db = getDb();
  const rows = await db
    .select({ gallery: galleries, upload: uploads })
    .from(galleries)
    .leftJoin(uploads, eq(galleries.id, uploads.gallery))
    .where(manage ? undefined : eq(galleries.published, true))
    .orderBy(desc(galleries.updated), asc(uploads.position));
  const grouped = new Map<
    string,
    typeof galleries.$inferSelect & {
      shots: { id: string; src: string; video: boolean }[];
    }
  >();
  for (const { gallery, upload } of rows) {
    if (!grouped.has(gallery.id))
      grouped.set(gallery.id, { ...gallery, shots: [] });
    if (upload)
      grouped
        .get(gallery.id)!
        .shots.push({
          id: upload.id,
          src: "/api/galeria?archivo=" + upload.id,
          video: upload.mime.startsWith("video/"),
        });
  }
  const albums = Array.from(grouped.values()).filter(
    (a) => manage || a.shots.length,
  );
  return reply({
    albums,
    ...(manage
      ? {
          services: (await readCatalog()).services.map((s) => ({
            id: s.id,
            name: s.name,
          })),
        }
      : {}),
  });
}
const info = z.object({
  id: uuid.optional(),
  title: z.string().trim().min(1).max(90),
  description: z.string().trim().max(600),
  category: z.string().max(64).min(1),
});
const actions = z.discriminatedUnion("action", [
  info.extend({ action: z.literal("save") }),
  z.object({
    action: z.literal("visibility"),
    id: uuid,
    published: z.boolean(),
  }),
  z.object({ action: z.literal("remove"), id: uuid, file: uuid.optional() }),
  z.object({ action: z.literal("cover"), id: uuid, file: uuid }),
]);
export async function POST(req: Request) {
  if (!localWrite(req) || !(await isOwner()))
    return fail("Acceso restringido.", 403);
  const db = getDb();
  const updated = Date.now();
  try {
    const target = new URL(req.url).searchParams.get("album");
    if (target) {
      if (!uuid.safeParse(target).success) return fail("Álbum no válido.");
      const mime = req.headers.get("content-type")?.split(";")[0] || "";
      const length = Number(req.headers.get("content-length"));
      if (
        !formats.some((v) => v === mime) ||
        !Number.isSafeInteger(length) ||
        length <= 0 ||
        length > maxFile
      )
        return fail("Elige una foto o video de hasta 25 MB.");
      const buffer = await req.arrayBuffer();
      if (
        buffer.byteLength !== length ||
        !matchesMedia(new Uint8Array(buffer), mime)
      )
        return fail(
          "El contenido del archivo no corresponde al formato indicado.",
        );
      const id = crypto.randomUUID();
      await env.BUCKET!.put(key(id), buffer, {
        httpMetadata: { contentType: mime },
      });
      try {
        const result =
          await db.run(sql`INSERT INTO web_uploads(id,gallery,mime,position)
 SELECT ${id},${target},${mime},COALESCE((SELECT MAX(position) FROM web_uploads WHERE gallery=${target}),0)+1
 FROM web_galleries WHERE id=${target} AND published=0 AND (SELECT COUNT(*) FROM web_uploads WHERE gallery=${target})<${maxShots}`);
        if (!result.meta.changes) {
          await env.BUCKET!.delete(key(id));
          return fail(
            "El álbum debe ser un borrador con espacio disponible.",
            409,
          );
        }
      } catch (e) {
        await env.BUCKET!.delete(key(id));
        throw e;
      }
      return reply({ id }, 201);
    }
    const parsed = actions.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
      return fail("Revisa el álbum y los datos que introdujiste.");
    const action = parsed.data;
    if (action.action === "save") {
      const { title, description, category } = action;
      if (!(await readCatalog()).services.some((s) => s.id === category))
        return fail("Selecciona un servicio disponible.");
      const fields = { title, description, category, updated };
      const id = action.id || crypto.randomUUID();
      if (action.id) {
        const row = await db
          .update(galleries)
          .set(fields)
          .where(and(eq(galleries.id, id), eq(galleries.published, false)))
          .returning()
          .get();
        if (!row)
          return fail(
            "Retira primero el álbum de la web para poder editarlo.",
            409,
          );
      } else await db.insert(galleries).values({ id, ...fields });
      return reply({ id });
    }
    const id = action.id;
    const draft = and(eq(galleries.id, id), eq(galleries.published, false));
    if (action.action === "visibility") {
      const visible = action.published;
      const row = await db
        .update(galleries)
        .set({ published: visible, updated })
        .where(
          and(
            eq(galleries.id, id),
            visible
              ? sql`EXISTS(SELECT 1 FROM web_uploads WHERE gallery=${id})`
              : undefined,
          ),
        )
        .returning()
        .get();
      if (!row)
        return fail("Añade al menos una foto o video antes de publicar.");
      return reply({ id });
    }
    const file = action.file;
    if (file) {
      const where = and(
        eq(uploads.gallery, id),
        eq(uploads.id, file),
        sql`EXISTS (SELECT 1 FROM web_galleries WHERE id=${id} AND published=0)`,
      );
      const row =
        action.action === "cover"
          ? await db
              .update(uploads)
              .set({
                position: sql`(SELECT MIN(position)-1 FROM web_uploads WHERE gallery=${id})`,
              })
              .where(where)
              .returning()
              .get()
          : await db.delete(uploads).where(where).returning().get();
      if (!row) return fail("El archivo no está disponible para edición.", 409);
      if (action.action === "remove") await env.BUCKET!.delete(key(file));
    } else if (action.action === "remove") {
      const files = await db
        .select({ id: uploads.id })
        .from(uploads)
        .where(eq(uploads.gallery, id));
      const row = await db.delete(galleries).where(draft).returning().get();
      if (!row) return fail("Solo puedes eliminar un borrador.", 409);
      if (files.length) await env.BUCKET!.delete(files.map((f) => key(f.id)));
    }
    return reply({ ok: true });
  } catch {
    return fail(
      "No se pudo guardar. Actualiza la galería y revisa los archivos.",
      500,
    );
  }
}
