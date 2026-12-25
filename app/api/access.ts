import { development, hostedOnVercel } from "@/db/runtime";
import { cookies } from "next/headers";
import { eq, gt, and } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, sessions } from "@/db/schema";
import { digest } from "./credentials";

export const cookieName = development ? "ms_crm" : "__Host-ms_crm";
export async function currentSession() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[a-zA-Z0-9_-]{43}$/.test(token)) return null;
  return (
    (await getDb()
      .select({
        id: accounts.id,
        username: accounts.username,
        role: accounts.role,
        digest: sessions.digest,
        expires: sessions.expires,
      })
      .from(sessions)
      .innerJoin(accounts, eq(accounts.id, sessions.account))
      .where(
        and(
          eq(accounts.disabled, false),
          eq(sessions.digest, digest(token)),
          gt(sessions.expires, Date.now()),
        ),
      )
      .get()) ?? null
  );
}
export async function isOwner() {
  return (await currentSession())?.role === "Propietario";
}
export function localWrite(req: Request) {
  const origin = req.headers.get("origin");
  return (
    origin ===
      (hostedOnVercel
        ? "https://" + req.headers.get("host")
        : new URL(req.url).origin) && req.headers.get("x-marco") === "1"
  );
}
export const denied = () => new Response("Acceso restringido", { status: 403 });
export const invalid = () => new Response("Datos inválidos", { status: 400 });
