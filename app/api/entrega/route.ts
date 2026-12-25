import { z } from "zod";
import { and, eq, gt, lte, lt, sql, exists, ne, notExists } from "drizzle-orm";
import { getDb } from "@/db";
import {
  accounts,
  teamInvites,
  attempts,
  ownerTransfer as transfer,
  sessions,
} from "@/db/schema";
import { currentSession, localWrite } from "../access";
import { digest, hashPassword, secret, verifyPassword } from "../credentials";
import { mailConfig, sendVerification } from "./mail";

export const dynamic = "force-dynamic";
const key = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const input = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    current: z.string().min(1).max(128),
  }),
  z.object({ action: z.literal("cancel") }),
  z.object({
    action: z.literal("request"),
    invitation: key,
    email: z.string().trim().toLowerCase().email().max(254),
  }),
  z.object({ action: z.literal("inspect"), proof: key }),
  z.object({
    action: z.literal("complete"),
    proof: key,
    password: z
      .string()
      .min(12)
      .max(128)
      .refine((p) => !!p.trim()),
  }),
]);
const reply = (result: object, status = 200) =>
  Response.json(result, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (error: string, status = 400) => reply({ error }, status);
const expired = () =>
  fail("El enlace venció, se canceló o ya se usó. Solicita uno nuevo.", 410);
async function owner() {
  const s = await currentSession();
  return s?.id === "owner" && s.role === "Propietario" ? s : null;
}
export async function GET() {
  if (!(await owner())) return fail("Acceso restringido.", 403);
  const item = await getDb()
    .select({ expires: transfer.expires })
    .from(transfer)
    .where(and(eq(transfer.id, "owner"), gt(transfer.expires, Date.now())))
    .get();
  return reply({ configured: !!mailConfig(), expires: item?.expires ?? null });
}
export async function POST(req: Request) {
  if (!localWrite(req)) return fail("Acceso restringido.", 403);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return fail("Revisa los datos y el enlace de invitación.");
  const op = parsed.data,
    db = getDb(),
    now = Date.now();
  try {
    if (op.action === "create" || op.action === "cancel") {
      const s = await owner();
      if (!s)
        return fail("Solo el propietario puede gestionar la entrega.", 403);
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
      if (op.action === "cancel") {
        await db.delete(transfer).where(and(eq(transfer.id, "owner"), active));
        return reply({ ok: true });
      }
      if (!mailConfig())
        return fail("Configura primero el envío de correo del CRM.", 503);
      const attemptKey = digest("owner/transfer");
      const rate = await db
        .insert(attempts)
        .values({ key: attemptKey, count: 1, expires: now + 900000 })
        .onConflictDoUpdate({
          target: attempts.key,
          set: {
            count: sql`case when ${attempts.expires}<=${now} then 1 else ${attempts.count}+1 end`,
            expires: sql`case when ${attempts.expires}<=${now} then ${now + 900000} else ${attempts.expires} end`,
          },
        })
        .returning({ count: attempts.count })
        .get();
      if (rate.count > 8)
        return fail("Espera 15 minutos antes de volver a intentarlo.", 429);
      const account = await db
        .select()
        .from(accounts)
        .where(eq(accounts.id, "owner"))
        .get();
      if (!account || !verifyPassword(op.current, account.password))
        return fail("La contraseña actual es incorrecta.", 401);
      const raw = secret(),
        invitation = digest(raw),
        expires = now + 86400000;
      const created = await db
        .insert(transfer)
        .select(
          db
            .select({
              id: accounts.id,
              invitation: sql<string>`${invitation}`.as("invitation"),
              expires: sql<number>`${expires}`.as("expires"),
              email: sql<null>`null`.as("email"),
              proof: sql<null>`null`.as("proof"),
              validUntil: sql<null>`null`.as("valid_until"),
              sentAt: sql<number>`0`.as("sent_at"),
              sends: sql<number>`0`.as("sends"),
            })
            .from(accounts)
            .where(
              and(
                eq(accounts.id, "owner"),
                eq(accounts.password, account.password),
                active,
              ),
            ),
        )
        .onConflictDoUpdate({
          target: transfer.id,
          set: {
            invitation,
            expires,
            email: null,
            proof: null,
            validUntil: null,
            sentAt: 0,
            sends: 0,
          },
        })
        .returning({ id: transfer.id })
        .get();
      if (!created) return fail("Inicia sesión de nuevo.", 401);
      return reply({ invitation: raw, expires });
    }
    if (op.action === "request") {
      const config = mailConfig();
      if (!config)
        return fail(
          "El envío de correos está pendiente de configuración.",
          503,
        );
      const invitation = digest(op.invitation);
      const proof = secret(),
        proofHash = digest(proof);
      const row = await db
        .update(transfer)
        .set({
          email: op.email,
          proof: proofHash,
          validUntil: now + 900000,
          sentAt: now,
          sends: sql`${transfer.sends}+1`,
        })
        .where(
          and(
            eq(transfer.invitation, invitation),
            notExists(
              db
                .select({ id: accounts.id })
                .from(accounts)
                .where(
                  and(
                    ne(accounts.id, "owner"),
                    eq(accounts.username, op.email),
                  ),
                ),
            ),
            notExists(
              db
                .select({ email: teamInvites.email })
                .from(teamInvites)
                .where(
                  and(
                    eq(teamInvites.email, op.email),
                    gt(teamInvites.expires, now),
                  ),
                ),
            ),
            gt(transfer.expires, now),
            lte(transfer.sentAt, now - 60000),
            lt(transfer.sends, 5),
          ),
        )
        .returning({ expires: transfer.expires })
        .get();
      if (!row) {
        const current = await db
          .select({ sends: transfer.sends })
          .from(transfer)
          .where(
            and(eq(transfer.invitation, invitation), gt(transfer.expires, now)),
          )
          .get();
        if (!current) return expired();
        return fail(
          current.sends >= 5
            ? "Se alcanzó el límite de envíos. Solicita otra invitación."
            : "Verifica que no sea un correo de empleado y espera un minuto antes de volver a intentarlo.",
          429,
        );
      }
      try {
        await sendVerification(
          config,
          op.email,
          proof,
          Math.min(row.expires, now + 900000),
        );
      } catch {
        await db
          .update(transfer)
          .set({ email: null, proof: null, validUntil: null })
          .where(eq(transfer.proof, proofHash));
        return fail(
          "No pudimos enviar el mensaje. Revisa el correo e inténtalo en un minuto.",
          502,
        );
      }
      return reply({ ok: true });
    }
    const valid = and(
      eq(transfer.id, "owner"),
      eq(transfer.proof, digest(op.proof)),
      gt(transfer.expires, now),
      gt(transfer.validUntil, now),
    );
    const row = await db
      .select({ email: transfer.email })
      .from(transfer)
      .where(valid)
      .get();
    if (!row?.email) return expired();
    if (op.action === "inspect") return reply({ email: row.email });
    // The database trigger consumes this proof and revokes old sessions atomically.
    const updated = await db
      .update(accounts)
      .set({ username: row.email, password: hashPassword(op.password) })
      .where(
        and(
          eq(accounts.id, "owner"),
          exists(
            db
              .select({ id: transfer.id })
              .from(transfer)
              .where(and(valid, eq(transfer.email, row.email))),
          ),
        ),
      )
      .returning({ id: accounts.id })
      .get();
    return updated ? reply({ ok: true }) : expired();
  } catch {
    return fail("No pudimos completar la operación. Vuelve a intentarlo.", 503);
  }
}
