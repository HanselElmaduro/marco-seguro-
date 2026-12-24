import { env } from "cloudflare:workers";
import { desc, eq, and } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { clients, documents, payments, requests } from "@/db/schema";
import { getChatGPTUser } from "../../chatgpt-auth";
import { jobs, methods, subtotal, day, type Doc } from "../../crm/model";
import { localWrite } from "../access";

export const dynamic = "force-dynamic";
const reply = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const error = (message: string, status = 400) =>
  reply({ error: message }, status);
async function role() {
  const user = await getChatGPTUser();
  if (!user?.email) return null;
  const email = user.email.trim().toLowerCase();
  const config = env as { ADMIN_EMAIL?: string; CRM_SALES_EMAILS?: string };
  if (email && config.ADMIN_EMAIL?.trim().toLowerCase() === email)
    return "Propietario";
  if (
    email &&
    config.CRM_SALES_EMAILS?.split(",").some(
      (x) => x.trim().toLowerCase() === email,
    )
  )
    return "Ventas";
  return "denied";
}
export async function GET() {
  const access = await role();
  if (!access || access === "denied")
    return error("Acceso restringido", access ? 403 : 401);
  try {
    const db = getDb();
    const [customers, docs, paid, orders] = await db.batch([
      db.select().from(clients).orderBy(desc(clients.created)),
      db.select().from(documents).orderBy(desc(documents.id)),
      db.select().from(payments).orderBy(desc(payments.created)),
      db.select().from(requests).orderBy(desc(requests.date)),
    ]);
    return reply({
      role: access,
      clients: customers,
      docs,
      payments: paid,
      orders,
    });
  } catch {
    return error(
      "No se pudo cargar el CRM. Comprueba las migraciones de la base de datos.",
      503,
    );
  }
}

const text = (n: number) => z.string().trim().max(n);
const id = z.number().int().positive().safe();
const uuid = z.string().uuid();
const amount = z.number().int().nonnegative().max(999999999999);
const calendar = z.union([z.literal(""), z.string().date()]);
const item = z.object({
  label: text(120).min(1),
  quantity: id.max(10000),
  price: amount.max(999999999),
});
const command = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("client"),
    id: uuid.optional(),
    name: text(100).min(2),
    phone: text(24)
      .regex(/^[+\d ()-]+$/)
      .refine((s) => s.replace(/\D/g, "").length >= 7),
    address: text(200),
    email: z.union([z.literal(""), z.string().trim().email().max(120)]),
  }),
  z.object({
    action: z.literal("create"),
    token: uuid,
    clientId: uuid,
    kind: z.enum(["quote", "invoice"]),
    items: z.array(item).min(1).max(40),
    discount: amount,
    due: calendar,
    notes: text(700),
    requestId: uuid.optional(),
  }),
  z.object({ action: z.literal("convert"), id, token: uuid, due: calendar }),
  z.object({
    action: z.literal("pay"),
    id,
    token: uuid,
    amount: amount.positive(),
    method: z.enum(methods),
    reference: text(120),
  }),
  z.object({
    action: z.literal("schedule"),
    id,
    job: z.enum(jobs),
    scheduled: calendar,
    location: text(200),
  }),
  z.object({ action: z.literal("cancel"), id }),
]);
export async function POST(req: Request) {
  if (!localWrite(req)) return error("Origen no permitido", 403);
  const access = await role();
  if (!access || access === "denied") return error("Acceso restringido", 403);
  const parsed = command.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return error("Revisa los campos, las fechas y los importes.");
  const op = parsed.data;
  if (
    (op.action === "cancel" || op.action === "pay") &&
    access !== "Propietario"
  )
    return error("Solo el propietario puede realizar esta operación.", 403);
  const db = getDb(),
    created = new Date().toISOString();
  try {
    if (op.action === "client") {
      const { id, name, phone, email, address } = op;
      const fields = { name, phone, email, address };
      if (id) {
        const row = await db
          .update(clients)
          .set(fields)
          .where(eq(clients.id, id))
          .returning()
          .get();
        return row ? reply({ id }) : error("No se encontró el cliente.", 404);
      }
      const key = crypto.randomUUID();
      await db.insert(clients).values({ ...fields, id: key, created });
      return reply({ id: key }, 201);
    }
    if (op.action === "create" || op.action === "convert") {
      if (op.due && op.due < day(created))
        return error("El vencimiento debe ser hoy o posterior.");
      const prev = await db
        .select()
        .from(documents)
        .where(eq(documents.token, op.token))
        .get();
      if (prev) return reply({ id: prev.id });
      let fields: Pick<
        Doc,
        | "items"
        | "kind"
        | "clientId"
        | "customer"
        | "notes"
        | "discount"
        | "total"
        | "requestId"
        | "source"
      >;
      if (op.action === "create") {
        const { items, discount, clientId, kind, notes } = op;
        const client = await db
          .select()
          .from(clients)
          .where(eq(clients.id, clientId))
          .get();
        if (!client) return error("Selecciona un cliente registrado.");
        const { name, phone, address, email } = client;
        const total = subtotal(items) - discount;
        if (total <= 0 || total > 999999999999)
          return error(
            "El total debe ser positivo y menor de RD$ 10,000 millones.",
          );
        fields = {
          items,
          discount,
          clientId,
          kind,
          notes,
          total,
          customer: { name, phone, address, email },
          requestId: op.requestId ?? null,
          source: null,
        };
      } else {
        const q = await db
          .select()
          .from(documents)
          .where(eq(documents.id, op.id))
          .get();
        if (!q || q.kind !== "quote" || q.canceled)
          return error("Esta cotización no está disponible.");
        const { items, discount, clientId, notes, total, customer, requestId } =
          q;
        fields = {
          items,
          discount,
          clientId,
          notes,
          total,
          customer,
          requestId,
          source: q.id,
          kind: "invoice",
        };
      }
      const insert = db
        .insert(documents)
        .values({
          ...fields,
          created,
          token: op.token,
          due: op.due,
          location: fields.customer.address,
        })
        .returning({ id: documents.id });
      if (fields.requestId) {
        const [rows] = await db.batch([
          insert,
          db
            .update(requests)
            .set({
              status: fields.kind === "invoice" ? "Cerrada" : "En seguimiento",
            })
            .where(eq(requests.id, fields.requestId)),
        ]);
        return reply(rows[0], 201);
      }
      return reply(await insert.get(), 201);
    }
    if (op.action === "pay") {
      const existing = await db
        .select()
        .from(payments)
        .where(eq(payments.id, op.token))
        .get();
      if (existing) {
        if (
          existing.invoice !== op.id ||
          existing.amount !== op.amount ||
          existing.method !== op.method ||
          existing.reference !== op.reference
        )
          return error("Referencia de operación en uso.", 409);
        return reply({ id: op.id });
      }
      // D1 trigger also checks the balance at insert time, even with concurrent payments.
      await db
        .insert(payments)
        .values({
          id: op.token,
          invoice: op.id,
          amount: op.amount,
          method: op.method,
          reference: op.reference,
          created,
        });
      return reply({ id: op.id }, 201);
    }
    const available = and(
      eq(documents.id, op.id),
      eq(documents.canceled, false),
    );
    if (op.action === "schedule") {
      const { job, scheduled, location } = op;
      if (job === "Programada" && !scheduled)
        return error("Elige la fecha de instalación.");
      const row = await db
        .update(documents)
        .set({
          job,
          scheduled:
            job === "Sin programar" || job === "No aplica" ? "" : scheduled,
          location,
        })
        .where(and(available, eq(documents.kind, "invoice")))
        .returning()
        .get();
      return row ? reply({ id: op.id }) : error("Factura no disponible.");
    }
    const canceled = await db
      .update(documents)
      .set({ canceled: true })
      .where(available)
      .returning()
      .get();
    return canceled ? reply({ id: op.id }) : error("Documento no disponible.");
  } catch (e) {
    const reason = String(e) + " " + String((e as Error)?.cause);
    if (reason.includes("crm_balance"))
      return error(
        "El abono supera el saldo o la factura ya no está disponible.",
        409,
      );
    if (reason.includes("crm_linked"))
      return error(
        "No se puede anular un documento con abonos o una factura vinculada.",
        409,
      );
    if (/crm_source|UNIQUE constraint/.test(reason))
      return error("El documento ya fue procesado. Actualiza el panel.", 409);
    if (reason.includes("FOREIGN KEY"))
      return error("El cliente o la solicitud ya no está disponible.", 409);
    return error(
      "No se pudo guardar. Actualiza el panel y revisa el historial antes de reintentar.",
      500,
    );
  }
}
