import { z } from "zod";
import { and, eq, gt, lte, exists, notExists, sql, desc } from "drizzle-orm";
import { getDb } from "@/db";
import {
  accounts,
  sessions,
  teamInvites as invites,
  attempts,
  ownerTransfer,
} from "@/db/schema";
import { currentSession, localWrite } from "../access";
import { hashPassword, digest, secret } from "../credentials";
import { mailConfig, sendVerification } from "../entrega/mail";

export const dynamic = "force-dynamic";
const email = z.string().trim().toLowerCase().email().max(254);
const proof = z.string().regex(/^[a-zA-Z0-9_-]{43}$/);
const command = z.discriminatedUnion("action", [
  z.object({ action: z.literal("invite"), email }),
  z.object({ action: z.literal("cancel"), email }),
  z.object({
    action: z.literal("access"),
    id: z.string().min(1).max(100),
    disabled: z.boolean(),
  }),
  z.object({ action: z.literal("inspect"), proof }),
  z
    .object({
      action: z.literal("complete"),
      proof,
      password: z
        .string()
        .min(12)
        .max(128)
        .refine((s) => !!s.trim()),
    })
    .strict(),
]);
const reply = (obj: object, status = 200) =>
  Response.json(obj, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (error: string, status = 400) => reply({ error }, status);
const denied = () =>
  fail("Solo el administrador puede gestionar usuarios.", 403);
const expired = () =>
  fail(
    "Esta invitación venció o ya no está activa. Pide al administrador que te invite de nuevo.",
    410,
  );
async function owner() {
  const s = await currentSession();
  return s?.role === "Propietario" && s.id === "owner" ? s : null;
}
export async function GET() {
  if (!(await owner())) return denied();
  const db = getDb();
  const [members, pending] = await db.batch([
    db
      .select({
        id: accounts.id,
        username: accounts.username,
        role: accounts.role,
        disabled: accounts.disabled,
      })
      .from(accounts)
      .orderBy(accounts.role, accounts.username),
    db
      .select({
        email: invites.email,
        expires: invites.expires,
        sentAt: invites.sentAt,
      })
      .from(invites)
      .orderBy(desc(invites.sentAt)),
  ]);
  return reply({ members, pending, configured: !!mailConfig() });
}
export async function POST(req: Request) {
  if (!localWrite(req)) return denied();
  const body = command.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail("Revisa los datos e inténtalo otra vez.");
  const op = body.data,
    db = getDb(),
    now = Date.now();
  try {
    if (op.action === "inspect" || op.action === "complete") {
      const valid = and(
        eq(invites.proof, digest(op.proof)),
        gt(invites.expires, now),
      );
      const pending = await db
        .select({ email: invites.email })
        .from(invites)
        .where(valid)
        .get();
      if (!pending) return expired();
      if (op.action === "inspect") return reply(pending);
      // The email is read from the invitation. The role is always set server-side.
      const inserted = await db
        .insert(accounts)
        .select(
          db
            .select({
              disabled: sql<boolean>`0`.as("disabled"),
              id: sql<string>`${crypto.randomUUID()}`.as("id"),
              username: invites.email,
              password: sql<string>`${hashPassword(op.password)}`.as(
                "password",
              ),
              role: sql<"Ventas">`'Ventas'`.as("role"),
            })
            .from(invites)
            .where(and(valid, eq(invites.email, pending.email))),
        )
        .onConflictDoNothing()
        .returning({ id: accounts.id })
        .get();
      return inserted ? reply({ ok: true }) : expired();
    }
    const s = await owner();
    if (!s) return denied();
    const active = exists(
      db
        .select({ id: sessions.account })
        .from(sessions)
        .where(
          and(
            eq(sessions.digest, s.digest),
            eq(sessions.account, "owner"),
            gt(sessions.expires, now),
          ),
        ),
    );
    if (op.action === "access") {
      const changed = await db
        .update(accounts)
        .set({ disabled: op.disabled })
        .where(and(eq(accounts.id, op.id), eq(accounts.role, "Ventas"), active))
        .returning({ id: accounts.id })
        .get();
      return changed
        ? reply({ ok: true })
        : fail("Selecciona un empleado.", 404);
    }
    if (op.action === "cancel") {
      await db.delete(invites).where(and(eq(invites.email, op.email), active));
      return reply({ ok: true });
    }
    const config = mailConfig();
    if (!config)
      return fail("Configura el envío de correos antes de invitar.", 503);
    const rate = await db
      .insert(attempts)
      .values({ key: "employee-invitations", count: 1, expires: now + 3600000 })
      .onConflictDoUpdate({
        target: attempts.key,
        set: {
          count: sql`case when ${attempts.expires}<=${now} then 1 else ${attempts.count}+1 end`,
          expires: sql`case when ${attempts.expires}<=${now} then ${now + 3600000} else ${attempts.expires} end`,
        },
      })
      .returning({ count: attempts.count })
      .get();
    if (rate.count > 30)
      return fail("Se alcanzó el límite de invitaciones por hora.", 429);
    const raw = secret(),
      hash = digest(raw),
      expires = now + 48 * 3600000;
    const existing = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(eq(accounts.username, op.email))
      .get();
    if (existing) return fail("Este correo ya tiene una cuenta.", 409);
    const record = await db
      .insert(invites)
      .select(
        db
          .select({
            email: sql<string>`${op.email}`.as("email"),
            proof: sql<string>`${hash}`.as("proof"),
            sentAt: sql<number>`${now}`.as("sent_at"),
            expires: sql<number>`${expires}`.as("expires"),
          })
          .from(accounts)
          .where(
            and(
              eq(accounts.id, "owner"),
              active,
              notExists(
                db
                  .select({ id: accounts.id })
                  .from(accounts)
                  .where(eq(accounts.username, op.email)),
              ),
              notExists(
                db
                  .select({ id: ownerTransfer.id })
                  .from(ownerTransfer)
                  .where(
                    and(
                      eq(ownerTransfer.email, op.email),
                      gt(ownerTransfer.expires, now),
                    ),
                  ),
              ),
            ),
          ),
      )
      .onConflictDoUpdate({
        target: invites.email,
        set: { proof: hash, sentAt: now, expires },
        setWhere: lte(invites.sentAt, now - 60000),
      })
      .returning({ email: invites.email })
      .get();
    if (!record)
      return fail("Comprueba el correo o espera un minuto para reenviar.", 429);
    try {
      await sendVerification(config, op.email, raw, expires, "employee");
    } catch {
      await db.delete(invites).where(eq(invites.proof, hash));
      return fail(
        "No se pudo enviar la invitación. Revisa el remitente e inténtalo de nuevo.",
        502,
      );
    }
    return reply({ ok: true });
  } catch {
    return fail("No se pudo completar la operación.", 503);
  }
}
