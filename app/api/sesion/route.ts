import { env } from "cloudflare:workers";
import { and, eq, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { accounts, attempts, sessions } from "@/db/schema";
import { localWrite, cookieName, currentSession } from "../access";
import { digest, hashPassword, verifyPassword, secret } from "../credentials";

export const dynamic = "force-dynamic";
const ttl = 8 * 60 * 60;
const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9._-]{2,31}$/);
const password = z
  .string()
  .min(12)
  .max(128)
  .refine((s) => s.trim().length > 0);
const input = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("setup"),
    username,
    password,
    code: z.string().trim().min(20).max(256),
  }),
  z.object({
    action: z.literal("login"),
    username,
    password: z.string().min(1).max(128),
  }),
  z.object({
    action: z.literal("update"),
    username,
    password: password.optional(),
    current: z.string().min(1).max(128),
  }),
  z.object({ action: z.literal("sales"), username, password }),
  z.object({ action: z.literal("revoke"), id: z.string().uuid() }),
  z.object({ action: z.literal("logout") }),
]);
function reply(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
const fail = (error: string, status = 400) => reply({ error }, status);
function withCookie(req: Request, token: string) {
  const r = reply({ ok: true });
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  r.headers.set(
    "Set-Cookie",
    cookieName +
      "=" +
      token +
      "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
      (token ? ttl : 0) +
      secure,
  );
  return r;
}
const setupKey = () =>
  (env as { CRM_SETUP_CODE?: string }).CRM_SETUP_CODE?.trim() || "";
async function ownerExists() {
  return !!(await getDb()
    .select({ id: accounts.id })
    .from(accounts)
    .where(eq(accounts.id, "owner"))
    .get());
}
export async function GET() {
  try {
    const session = await currentSession();
    if (!session) {
      const setup = !(await ownerExists());
      return reply({ setup, configured: setupKey().length >= 20 });
    }
    const team =
      session.role === "Propietario"
        ? await getDb()
            .select({ id: accounts.id, username: accounts.username })
            .from(accounts)
            .where(eq(accounts.role, "Ventas"))
        : [];
    return reply({ username: session.username, role: session.role, team });
  } catch {
    return fail("Aplica las migraciones del CRM antes de iniciar sesión.", 503);
  }
}
async function allowed(key: string, limit: number) {
  const now = Date.now(),
    db = getDb();
  const result = await db
    .insert(attempts)
    .values({ key, count: 1, expires: now + 900000 })
    .onConflictDoUpdate({
      target: attempts.key,
      set: {
        count: sql`case when ${attempts.expires}<=${now} then 1 else ${attempts.count}+1 end`,
        expires: sql`case when ${attempts.expires}<=${now} then ${now + 900000} else ${attempts.expires} end`,
      },
    })
    .returning()
    .get();
  return result.count <= limit;
}
export async function POST(req: Request) {
  if (!localWrite(req)) return fail("Acceso restringido.", 403);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return fail("Revisa el usuario, el código y la longitud de la contraseña.");
  const op = parsed.data,
    db = getDb();
  try {
    const sess = await currentSession();
    if (op.action === "logout") {
      if (sess)
        await db.delete(sessions).where(eq(sessions.digest, sess.digest));
      return withCookie(req, "");
    }
    if (op.action === "sales" || op.action === "revoke") {
      if (sess?.role !== "Propietario") return fail("Acceso restringido.", 403);
      if (op.action === "sales")
        await db
          .insert(accounts)
          .values({
            id: crypto.randomUUID(),
            username: op.username,
            password: hashPassword(op.password),
            role: "Ventas",
          });
      else
        await db
          .delete(accounts)
          .where(and(eq(accounts.id, op.id), eq(accounts.role, "Ventas")));
      return reply({ ok: true });
    }
    if (op.action === "update" && !sess) return fail("Sesión caducada.", 401);
    const rateKey = digest(
      "account/" +
        (op.action === "setup"
          ? "@setup"
          : op.action === "update"
            ? sess?.username
            : op.username),
    );
    const ip = req.headers.get("cf-connecting-ip") || "local";
    if (
      !(await allowed(digest("network/" + ip), 60)) ||
      !(await allowed(rateKey, 8))
    )
      return fail(
        "Demasiados intentos. Vuelve a intentarlo en 15 minutos.",
        429,
      );
    let account: string;
    if (op.action === "setup") {
      const key = setupKey();
      if (
        key.length < 20 ||
        digest(op.code) !== digest(key) ||
        (await ownerExists())
      )
        return fail("El código es incorrecto o ya se utilizó.", 403);
      account = "owner";
      await db
        .insert(accounts)
        .values({
          id: account,
          username: op.username,
          password: hashPassword(op.password),
          role: "Propietario",
        });
    } else {
      const user = await db
        .select()
        .from(accounts)
        .where(
          op.action === "update"
            ? eq(accounts.id, sess!.id)
            : eq(accounts.username, op.username),
        )
        .get();
      if (
        !verifyPassword(
          op.action === "update" ? op.current : op.password,
          user?.password,
        ) ||
        !user
      )
        return fail("Usuario o contraseña incorrectos.", 401);
      account = user.id;
      if (op.action === "update") {
        const newHash = op.password ? hashPassword(op.password) : user.password;
        await db.batch([
          db
            .update(accounts)
            .set({ username: op.username, password: newHash })
            .where(eq(accounts.id, account)),
          db.delete(sessions).where(eq(sessions.account, account)),
        ]);
      }
    }
    const token = secret(),
      now = Date.now();
    await db.batch([
      db.delete(attempts).where(eq(attempts.key, rateKey)),
      db.delete(attempts).where(lte(attempts.expires, now)),
      db.delete(sessions).where(lte(sessions.expires, now)),
      db
        .insert(sessions)
        .values({ digest: digest(token), account, expires: now + ttl * 1000 }),
    ]);
    return withCookie(req, token);
  } catch (e) {
    if (/UNIQUE constraint/.test(String(e) + String((e as Error).cause)))
      return fail("El usuario ya existe o la cuenta ya fue configurada.", 409);
    return fail(
      "No se pudo procesar el acceso. Revisa el servicio del CRM.",
      503,
    );
  }
}
