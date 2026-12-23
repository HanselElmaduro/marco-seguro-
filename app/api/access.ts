import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../chatgpt-auth";

export async function isOwner() {
  const user = await getChatGPTUser();
  const owner = (env as { ADMIN_EMAIL?: string }).ADMIN_EMAIL;
  return Boolean(
    owner && user && user.email.toLowerCase() === owner.toLowerCase(),
  );
}
export function localWrite(req: Request) {
  const origin = req.headers.get("origin");
  return (
    origin === new URL(req.url).origin && req.headers.get("x-marco") === "1"
  );
}
export const denied = () => new Response("Acceso restringido", { status: 403 });
export const invalid = () => new Response("Datos inválidos", { status: 400 });
