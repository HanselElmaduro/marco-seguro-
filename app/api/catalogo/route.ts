import { getDb } from "@/db";
import { content } from "@/db/schema";
import { eq } from "drizzle-orm";
import { initial } from "@/app/data";
import { isOwner, localWrite, invalid, denied } from "../access";
import { z } from "zod";
export const dynamic = "force-dynamic";
const path = z
  .string()
  .regex(/^\/(img\/[\w-]+\.webp|api\/archivos\?id=[a-f0-9-]{36})$/);
const item = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,64}$/),
  name: z.string().trim().min(1).max(90),
  description: z.string().trim().min(1).max(600),
  category: z.string().max(64),
  video: z.boolean().optional(),
  src: path,
  before: path.optional(),
});
const schema = z.object({
  services: z.array(item).min(1).max(60),
  projects: z.array(item).max(300),
  instagram: z
    .string()
    .max(30)
    .regex(/^[a-zA-Z0-9._]+$/)
    .optional(),
  brands: z.array(item).max(50).optional(),
});
async function read() {
  const row = await getDb()
    .select()
    .from(content)
    .where(eq(content.id, "catalog"))
    .get();
  return row ? JSON.parse(row.value) : initial;
}
export async function GET() {
  return Response.json(
    { catalog: await read(), owner: await isOwner() },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function PUT(req: Request) {
  if (!localWrite(req) || !(await isOwner())) return denied();
  const data = schema.safeParse(await req.json().catch(() => null));
  if (!data.success) return invalid();
  const { services, projects } = data.data;
  if (
    projects.some((p) => !services.some((s) => s.id === p.category)) ||
    services.some((s) => s.video || s.before) ||
    projects.some((p) => p.before && p.video) ||
    data.data.brands?.some((s) => s.video || s.before)
  )
    return invalid();
  const value = JSON.stringify(data.data);
  await getDb()
    .insert(content)
    .values({ id: "catalog", value })
    .onConflictDoUpdate({ target: content.id, set: { value } });
  return Response.json(data.data);
}
