import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";

import {
  hidden,
  publicDestination,
  publicRequest,
  type SiteConfig,
} from "./sites";

const worker = {
  async fetch(
    request: Request,
    env: Cloudflare.Env,
    ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>,
  ) {
    const url = new URL(request.url);
    const site = publicDestination(url, env as SiteConfig, import.meta.env.DEV);
    if (!site) {
      if (!publicRequest(url, request.method)) return hidden();
      // A public request never inherits a staff session, even with a copied cookie.
      if (request.headers.has("Cookie")) {
        const headers = new Headers(request.headers);
        headers.delete("Cookie");
        request = new Request(request, { headers });
      }
    } else if (["/", "/web", "/proyectos"].includes(url.pathname)) {
      const location =
        url.pathname === "/"
          ? "/crm"
          : site + (url.pathname === "/web" ? "/" : "/proyectos");
      return new Response(null, {
        status: 302,
        headers: {
          Location: location,
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer",
        },
      });
    }
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt)
            return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return {
              status: "request_context_expired",
              message: "This request has expired. Please try again.",
            };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    const response = await runWithConnectorBinding(binding, () =>
      handler.fetch(request, env, ctx),
    );
    if (!site || response.status === 101) return response;
    const result = new Response(response.body, response);
    result.headers.set("X-Robots-Tag", "noindex, nofollow");
    result.headers.set("Referrer-Policy", "no-referrer");
    result.headers.set("Cache-Control", "private, no-store");
    result.headers.set("X-Frame-Options", "DENY");
    return result;
  },
};

export default worker;
