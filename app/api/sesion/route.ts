import { development, hostedOnVercel, setupDigest } from "@/db/runtime";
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
const identifier = z.union([
  username,
  z.string().trim().toLowerCase().email().max(254),
]);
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
    username: identifier,
    password: z.string().min(1).max(128),
  }),
  z.object({
    action: z.literal("update"),
    username: identifier,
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
    const owner = await getDb()
      .select({ username: accounts.username })
      .from(accounts)
      .where(eq(accounts.id, "owner"))
      .get();
    if (owner)
      return reply({ setup: false, emailLogin: owner.username.includes("@") });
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
    let checkedPassword = "";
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
        !user ||
        user.disabled
      )
        return fail("Usuario o contraseña incorrectos.", 401);
      account = user.id;
      checkedPassword = user.password;
      if (op.action === "update") {
        if (
          (user.username.includes("@") || op.username.includes("@")) &&
          user.username !== op.username
        )
          return fail(
            "Para cambiar el correo debes verificar la nueva dirección.",
            403,
          );
        const newHash = op.password ? hashPassword(op.password) : user.password;
        const changed = await db
          .update(accounts)
          .set({ username: op.username, password: newHash })
          .where(
            and(
              eq(accounts.id, account),
              eq(accounts.disabled, false),
              eq(accounts.password, user.password),
              eq(accounts.username, user.username),
            ),
          )
          .returning({ id: accounts.id })
          .get();
        if (!changed)
          return fail("La cuenta cambió. Vuelve a iniciar sesión.", 401);
        if (account !== "owner")
          await db.delete(sessions).where(eq(sessions.account, account));
        checkedPassword = newHash;
      }
    }
    const token = secret(),
      now = Date.now();
    stage = "save";
    const sessionWrites = [
      db.delete(attempts).where(eq(attempts.key, rateKey)),
      db.delete(attempts).where(lte(attempts.expires, now)),
      db.delete(sessions).where(lte(sessions.expires, now)),
    ] as const;
    if (op.action === "setup") {
      await db.batch([
        db.insert(accounts).values({
          id: account,
          username: op.username,
          password: hashPassword(op.password),
          role: "Propietario",
        }),
        ...sessionWrites,
        db.insert(sessions).values({
          digest: digest(token),
          account,
          expires: now + ttl * 1000,
        }),
      ]);
    } else {
      // Never sign in an old owner if the handoff completed during verification.
      const [, , , issued] = await db.batch([
        ...sessionWrites,
        db
          .insert(sessions)
          .select(
            db
              .select({
                digest: sql<string>`${digest(token)}`.as("digest"),
                account: accounts.id,
                expires: sql<number>`${now + ttl * 1000}`.as("expires"),
              })
              .from(accounts)
              .where(
                and(
                  eq(accounts.id, account),
                  eq(accounts.disabled, false),
                  eq(accounts.password, checkedPassword),
                  eq(accounts.username, op.username),
                ),
              ),
          )
          .returning({ account: sessions.account }),
      ]);
      if (!issued.length)
        return fail("La cuenta cambió. Vuelve a iniciar sesión.", 401);
    }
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
