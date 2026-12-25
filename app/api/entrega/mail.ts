import { env, hostedOnVercel, development } from "@/db/runtime";
import { z } from "zod";

type Settings = {
  CRM_ORIGIN?: string;
  CRM_MAIL_FROM?: string;
  RESEND_API_KEY?: string;
};
export function mailConfig() {
  const settings = (hostedOnVercel ? process.env : env) as Settings;
  const from = z.string().trim().email().safeParse(settings.CRM_MAIL_FROM);
  const key = settings.RESEND_API_KEY?.trim();
  if (!key || !from.success || !settings.CRM_ORIGIN) return null;
  try {
    const u = new URL(settings.CRM_ORIGIN);
    if (
      u.origin + "/" !== u.href ||
      !(
        u.protocol === "https:" ||
        (development &&
          u.hostname === "crm.localhost" &&
          u.protocol === "http:")
      )
    )
      return null;
    return { origin: u.origin, key, from: from.data };
  } catch {
    return null;
  }
}

export async function sendVerification(
  config: NonNullable<ReturnType<typeof mailConfig>>,
  email: string,
  proof: string,
  expires: number,
  kind: "owner" | "employee" = "owner",
) {
  const employee = kind === "employee";
  const url =
    config.origin + (employee ? "/crm#empleado=" : "/crm#confirmar=") + proof;
  const title = employee ? "Te invitaron a Marco Seguro" : "Confirma tu correo";
  const body = employee
    ? "El administrador te invitó al equipo de ventas de Marco Seguro. Crea tu contraseña para entrar al CRM con este correo."
    : "Verifica tu correo y crea tu contraseña de propietario para entrar al CRM de Marco Seguro.";
  const button = employee ? "Crear mi cuenta" : "Confirmar y crear contraseña";
  const until = new Date(expires).toLocaleString("es-DO", {
    timeZone: "America/Santo_Domingo",
    hour: "2-digit",
    minute: "2-digit",
    day: "numeric",
    month: "short",
  });
  const time = "Válido hasta el " + until + " (hora de República Dominicana).";
  const note =
    "Si no solicitaste el acceso, ignora este correo. No compartas el enlace.";
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(12000),
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + config.key,
    },
    body: JSON.stringify({
      from: "Marco Seguro <" + config.from + ">",
      to: [email],
      subject: employee
        ? "Invitación al equipo de Marco Seguro"
        : "Confirma tu correo para acceder a Marco Seguro",
      text: [body, url, time, note].join("\n\n"),
      html: `<div style="padding:24px;background:#f7f6f2;font:16px/1.6 Arial,sans-serif;color:#25241f"><div style="max-width:490px;margin:auto;background:white;border-radius:16px;overflow:hidden"><div style="background:#171713;color:#efd298;padding:18px 26px;letter-spacing:2px;font-weight:bold">MARCO SEGURO</div><div style="padding:26px"><h1 style="font:30px Georgia,serif;margin:0 0 16px">${title}</h1><p>${body}</p><p style="margin:26px 0"><a href="${url}" style="display:inline-block;background:#edc478;color:#241b0f;border-radius:8px;padding:13px 20px;text-decoration:none;font-weight:bold">${button}</a></p><p>${time}</p><p style="font-size:14px;color:#666">${note}</p><p style="font-size:12px;overflow-wrap:anywhere">Si el botón no abre, copia este enlace completo en tu navegador<br/>${url}</p></div></div></div>`,
    }),
  });
  if (!r.ok || !((await r.json()) as { id?: string }).id)
    throw Error("Email delivery failed");
}
