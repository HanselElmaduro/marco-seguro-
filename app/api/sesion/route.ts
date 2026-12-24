import { development, hostedOnVercel, setupDigest } from "@/db/runtime";
import { eq, lte, sql } from "drizzle-orm";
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
  const secure =
    hostedOnVercel || new URL(req.url).protocol === "https:" ? "; Secure" : "";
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
// A live site never lets the first anonymous visitor claim an empty CRM.
function canSetup(req: Request) {
  if (hostedOnVercel) {
    const proof = req.headers.get("x-ms-first") || "";
    return (
      proof.length === 64 &&
      setupDigest.length === 64 &&
      digest(proof) === setupDigest
    );
  }
  const url = new URL(req.url);
  return (
    development && url.protocol === "http:" && url.hostname === "crm.localhost"
  );
}
async function ownerExists() {
  return !!(await getDb()
    .select({ id: accounts.id })
    .from(accounts)
    .where(eq(accounts.id, "owner"))
    .get());
}
export async function GET(req: Request) {
  try {
    const session = await currentSession();
    if (session) return reply({ username: session.username });
    if (await ownerExists()) return reply({ setup: false });
    return canSetup(req)
      ? reply({ setup: true })
      : reply({ setup: false, pending: true });
  } catch {
    return fail(
      "No pudimos comprobar tu cuenta. Inténtalo de nuevo en unos minutos.",
      503,
    );
  }
}
function recordAttempt(key: string) {
  const now = Date.now(),
    db = getDb();
  return db
    .insert(attempts)
    .values({ key, count: 1, expires: now + 900000 })
    .onConflictDoUpdate({
      target: attempts.key,
      set: {
        count: sql`case when ${attempts.expires}<=${now} then 1 else ${attempts.count}+1 end`,
        expires: sql`case when ${attempts.expires}<=${now} then ${now + 900000} else ${attempts.expires} end`,
      },
    })
    .returning({ count: attempts.count });
}
export async function POST(req: Request) {
  if (!localWrite(req)) return fail("Acceso restringido.", 403);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return fail("Revisa el usuario y la longitud de la contraseña.");
  const op = parsed.data,
    db = getDb();
  let stage = "session";
  try {
    const sess = await currentSession();
    if (op.action === "logout") {
      if (sess)
        await db.delete(sessions).where(eq(sessions.digest, sess.digest));
      return withCookie(req, "");
    }
    stage = "owner";
    if (op.action === "setup") {
      if (!canSetup(req)) return fail("Registro no disponible.", 403);
      if (await ownerExists())
        return fail(
          "La cuenta ya existe. Recarga la página para iniciar sesión.",
          409,
        );
    }
    if (op.action === "update" && !sess) return fail("Sesión caducada.", 401);
    const rateKey = digest(
      "account/" +
        (op.action === "setup"
          ? "@first-account"
          : op.action === "update"
            ? sess?.username
            : op.username),
    );
    const ip =
      (hostedOnVercel
        ? req.headers.get("x-vercel-forwarded-for")
        : req.headers.get("cf-connecting-ip")) || "local";
    stage = "attempts";
    const [network, accountAttempts] = await db.batch([
      recordAttempt(digest("network/" + ip)),
      recordAttempt(rateKey),
    ]);
    if (network[0].count > 60 || accountAttempts[0].count > 8)
      return fail(
        "Demasiados intentos. Vuelve a intentarlo en 15 minutos.",
        429,
      );
    stage = "credentials";
    let account = "owner";
    if (op.action !== "setup") {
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
    stage = "save";
    const sessionWrites = [
      db.delete(attempts).where(eq(attempts.key, rateKey)),
      db.delete(attempts).where(lte(attempts.expires, now)),
      db.delete(sessions).where(lte(sessions.expires, now)),
      db
        .insert(sessions)
        .values({ digest: digest(token), account, expires: now + ttl * 1000 }),
    ] as const;
    if (op.action === "setup") {
      await db.batch([
        db
          .insert(accounts)
          .values({
            id: account,
            username: op.username,
            password: hashPassword(op.password),
            role: "Propietario",
          }),
        ...sessionWrites,
      ]);
    } else await db.batch([...sessionWrites]);
    return withCookie(req, token);
  } catch (e) {
    if (/UNIQUE constraint/.test(String(e) + String((e as Error).cause)))
      return fail("El usuario ya existe o la cuenta ya fue configurada.", 409);
    // Report only the operation and error class. Database exceptions can contain credentials.
    const cause = e instanceof Error && e.cause instanceof Error ? e.cause : e;
    console.error(
      "CRM session failure",
      stage,
      cause instanceof Error ? cause.name : "unknown",
    );
    return fail(
      "No pudimos guardar la sesión. Inténtalo de nuevo en unos minutos.",
      503,
    );
  }
}
