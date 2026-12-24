export type SiteConfig = { CRM_ORIGIN?: string; PUBLIC_ORIGIN?: string };

function configuredOrigin(value?: string) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && url.href === url.origin + "/") return url;
  } catch {}
  return null;
}

// Only an exact, independent origin may serve staff pages. All other domains,
// including preview aliases and deployments without configuration, are public.
export function publicDestination(url: URL, config: SiteConfig, dev: boolean) {
  if (dev && url.protocol === "http:" && url.hostname === "crm.localhost") {
    return "http://localhost" + (url.port ? ":" + url.port : "");
  }
  const staff = configuredOrigin(config.CRM_ORIGIN);
  const web = configuredOrigin(config.PUBLIC_ORIGIN);
  return staff &&
    web &&
    staff.hostname !== web.hostname &&
    url.origin === staff.origin
    ? web.origin
    : null;
}

const pages = new Set([
  "/",
  "/servicios",
  "/proyectos",
  "/nosotros",
  "/contacto",
  "/cotizacion",
]);
export function publicRequest(url: URL, method: string) {
  const path = url.pathname.replace(/\/$/, "") || "/";
  if (method === "POST") return path === "/api/pedidos";
  if (method !== "GET" && method !== "HEAD") return false;
  if (path === "/api/galeria") return !url.searchParams.has("gestionar");
  if (path === "/api/archivos" || path === "/api/catalogo") return true;
  return (
    pages.has(path.replace(/\.rsc$/, "") || "/") ||
    /^\/(?:_next|assets|img|obras|iconos|fonts|thumb|favicon\.(?:svg|ico))(?:\/|$)/.test(
      path,
    )
  );
}

export function hidden() {
  return new Response("Página no encontrada", {
    status: 404,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}
