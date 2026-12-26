import { z } from "zod";
import { and, eq, gt, sql, like, exists, ne, notExists } from "drizzle-orm";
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

export const dynamic = "force-dynamic";
const key = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
// Never accept a link issued under the previous two-step email flow as a direct grant.
const direct = (token: string) => "direct:" + digest(token);
const input = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    current: z.string().min(1).max(128),
  }),
  z.object({ action: z.literal("cancel") }),
  z.object({ action: z.literal("inspect"), invitation: key }).strict(),
  z
    .object({
      action: z.literal("complete"),
      invitation: key,
      email: z.string().trim().toLowerCase().email().max(254),
      password: z
        .string()
        .min(12)
        .max(128)
        .refine((p) => !!p.trim()),
    })
    .strict(),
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
    .where(
      and(
        eq(transfer.id, "owner"),
        like(transfer.invitation, "direct:%"),
        gt(transfer.expires, Date.now()),
      ),
    )
    .get();
  return reply({ expires: item?.expires ?? null });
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
        invitation = direct(raw),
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
    const valid = and(
      eq(transfer.id, "owner"),
      eq(transfer.invitation, direct(op.invitation)),
      gt(transfer.expires, now),
    );
    const row = await db
      .select({ expires: transfer.expires })
      .from(transfer)
      .where(valid)
      .get();
    if (!row) return expired();
    if (op.action === "inspect") return reply(row);

    // Recheck the grant in the write. The owner trigger consumes it and
    // revokes previous sessions atomically, even for simultaneous submissions.
    const password = hashPassword(op.password);
    const updated = await db
      .update(accounts)
      .set({ username: op.email, password })
      .where(
        and(
          eq(accounts.id, "owner"),
          eq(accounts.role, "Propietario"),
          exists(
            db
              .select({ id: transfer.id })
              .from(transfer)
              .where(and(valid, gt(transfer.expires, Date.now()))),
          ),
          notExists(
            db
              .select({ id: accounts.id })
              .from(accounts)
              .where(
                and(ne(accounts.id, "owner"), eq(accounts.username, op.email)),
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
        ),
      )
      .returning({ id: accounts.id })
      .get();
    if (updated) return reply({ ok: true });
    const pending = await db
      .select({ id: transfer.id })
      .from(transfer)
      .where(and(valid, gt(transfer.expires, Date.now())))
      .get();
    return pending
      ? fail(
          "Ese correo ya está en uso o tiene una invitación de empleado. Usa otro correo.",
          409,
        )
      : expired();
  } catch {
    return fail("No pudimos completar la operación. Vuelve a intentarlo.", 503);
  }
}
