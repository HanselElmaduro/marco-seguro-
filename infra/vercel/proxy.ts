import { NextResponse, type NextRequest } from "next/server";
import { hidden, publicDestination, publicRequest } from "@/worker/sites";

export function proxy(request: NextRequest) {
  const host = request.headers.get("host");
  if (!host || !/^[a-z0-9.:-]+$/i.test(host)) return hidden();
  const url = new URL(request.url);
  const incoming = new URL("https://" + host);
  const web = publicDestination(
    incoming,
    {
      CRM_ORIGIN: process.env.CRM_ORIGIN,
      PUBLIC_ORIGIN: process.env.PUBLIC_ORIGIN,
    },
    false,
  );
  if (!web) {
    if (!publicRequest(url, request.method)) return hidden();
    const headers = new Headers(request.headers);
    headers.delete("cookie");
    headers.delete("x-ms-first");
    return NextResponse.next({ request: { headers } });
  }
  if (
    !["GET", "HEAD"].includes(request.method) &&
    request.headers.get("origin") !== incoming.origin
  )
    return hidden();
  const to =
    url.pathname === "/"
      ? incoming.origin + "/crm"
      : url.pathname === "/web"
        ? web + "/"
        : url.pathname === "/proyectos"
          ? web + "/proyectos"
          : null;
  const response = to ? NextResponse.redirect(to, 302) : NextResponse.next();
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Frame-Options", "DENY");
  return response;
}
export const config = { matcher: ["/((?!_next/static/|_next/image/).*)"] };
