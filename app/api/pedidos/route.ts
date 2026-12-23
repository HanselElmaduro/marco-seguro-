import { getDb } from "@/db";
import { requests } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { states } from "@/app/data";
import { isOwner, localWrite, invalid, denied } from "../access";
import { z } from "zod";
export const dynamic = "force-dynamic";
export async function GET() {
  if (!(await isOwner())) return denied();
  return Response.json(
    await getDb().select().from(requests).orderBy(desc(requests.date)),
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function POST(req: Request) {
  if (!localWrite(req)) return denied();
  const order = z
    .object({
      name: z.string().trim().min(2).max(80),
      phone: z
        .string()
        .regex(/^[+\d ()-]{7,24}$/)
        .refine((s) => s.replace(/\D/g, "").length >= 7),
      details: z.string().trim().min(3).max(5000),
    })
    .safeParse(await req.json().catch(() => null));
  if (!order.success) return invalid();
  const id = crypto.randomUUID();
  await getDb()
    .insert(requests)
    .values({ ...order.data, id, date: new Date().toISOString() });
  return Response.json({ id });
}
export async function PATCH(req: Request) {
  if (!localWrite(req) || !(await isOwner())) return denied();
  const { id, status } = (await req.json()) as { id: string; status: string };
  if (!id || !states.includes(status)) return invalid();
  await getDb().update(requests).set({ status }).where(eq(requests.id, id));
  return Response.json({ id, status });
}
