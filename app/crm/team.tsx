"use client";
import { useEffect, useState } from "react";
import {
  Mail,
  Send,
  ShieldCheck,
  UserRound,
  RefreshCw,
  UserRoundCheck,
  UserRoundX,
  Clock3,
} from "lucide-react";
type Member = {
  id: string;
  username: string;
  role: "Propietario" | "Ventas";
  disabled: boolean;
};
type Pending = { email: string; expires: number; sentAt: number };
type Directory = { members: Member[]; pending: Pending[]; configured: boolean };
async function request(body?: Record<string, unknown>) {
  const r = await fetch("/api/usuarios", {
    cache: "no-store",
    headers: { "X-Marco": "1", "Content-Type": "application/json" },
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 403) location.reload();
  const json = (await r.json()) as Directory & { error?: string };
  if (!r.ok) throw Error(json.error || "No se pudo completar la operación.");
  return json;
}
export function Team() {
  const [data, set] = useState<Directory | null>(null);
  const [busy, lock] = useState(false),
    [error, warn] = useState(""),
    [success, say] = useState("");
  const [email, change] = useState("");
  const [filter, choose] = useState("Todos"),
    [query, search] = useState("");
  const [time, now] = useState(Date.now);
  useEffect(() => {
    let live = true;
    const refresh = () =>
      request()
        .then((d) => {
          if (live) set(d);
        })
        .catch((e) => {
          if (live) warn(e.message);
        });
    refresh();
    const t = setInterval(() => now(Date.now()), 10000);
    window.addEventListener("focus", refresh);
    return () => {
      live = false;
      clearInterval(t);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  async function run(
    body: Record<string, unknown>,
    message: string,
    created = false,
  ) {
    if (busy) return;
    lock(true);
    warn("");
    say("");
    try {
      await request(body);
      say(message);
      if (created) {
        change("");
        choose("Todos");
        search("");
      }
    } catch (e) {
      warn(e instanceof Error ? e.message : "No se pudo completar el cambio.");
    } finally {
      try {
        set(await request());
        now(Date.now());
      } catch {
        warn("No se pudo actualizar la lista. Recarga la página.");
      }
      lock(false);
    }
  }
  const match = (name: string) =>
    name.toLowerCase().includes(query.trim().toLowerCase());
  const pending = (data?.pending || []).filter(
    (p) => match(p.email) && ["Todos", "Invitaciones"].includes(filter),
  );
  const users = (data?.members || []).filter(
    (m) =>
      match(m.username) &&
      (filter === "Todos" ||
        filter === (m.disabled ? "Suspendidos" : "Activos")),
  );
  function invite(value: string, created = false) {
    return run(
      { action: "invite", email: value },
      "Invitación enviada a " + value + ".",
      created,
    );
  }
  return (
    <>
      <div className="cHeading">
        <div>
          <h1>Usuarios</h1>
          <small>Administra el acceso de tu equipo al CRM</small>
        </div>
      </div>
      <section className="cCard msInvite">
        <h2>Invitar empleado</h2>
        <p>
          El empleado recibirá un enlace para crear su contraseña. Con acceso de
          Ventas podrá gestionar clientes, cotizaciones, facturas e
          instalaciones.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            invite(email.trim(), true);
          }}
        >
          <label>
            Correo del empleado
            <input
              type="email"
              name="email"
              required
              autoCapitalize="none"
              maxLength={254}
              placeholder="empleado@empresa.com"
              value={email}
              onChange={(e) => change(e.target.value)}
            />
          </label>
          <button className="cPrimary" disabled={busy || !data?.configured}>
            <Send />
            Enviar invitación
          </button>
        </form>
        {data && !data.configured && (
          <div className="msMailNotice">
            <Mail />
            El envío de correos aún no está configurado. Puedes gestionar los
            accesos existentes.
          </div>
        )}
      </section>
      {error && (
        <div className="cError msTeamAlert" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="msSuccess msTeamAlert" role="status">
          {success}
        </div>
      )}
      {data ? (
        <section className="cCard msTeam">
          <div className="msTeamTools">
            <input
              type="search"
              placeholder="Buscar usuario o correo"
              aria-label="Buscar usuario o correo"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <select
              aria-label="Estado del usuario"
              value={filter}
              onChange={(e) => choose(e.target.value)}
            >
              {["Todos", "Activos", "Invitaciones", "Suspendidos"].map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </div>
          {!pending.length && !users.length && (
            <p>No hay usuarios con esos filtros.</p>
          )}
          {pending.map((p) => {
            const expired = time >= p.expires;
            return (
              <article key={p.email}>
                <span className="msPerson">
                  <Clock3 />
                </span>
                <div>
                  <strong>{p.email}</strong>
                  <small>
                    Invitación de Ventas · {expired ? "Venció" : "Vence"} el{" "}
                    {new Date(p.expires).toLocaleString("es-DO", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </small>
                </div>
                <span className="cBadge gold">
                  {expired ? "Vencida" : "Pendiente"}
                </span>
                <div className="cActions">
                  <button
                    className="cSecondary"
                    disabled={
                      !data.configured || busy || time < p.sentAt + 60000
                    }
                    onClick={() => invite(p.email)}
                  >
                    <RefreshCw />
                    {time < p.sentAt + 60000 ? "Reenviar en 1 min" : "Reenviar"}
                  </button>
                  <button
                    className="cSecondary"
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm("¿Cancelar la invitación de " + p.email + "?")
                      )
                        run(
                          { action: "cancel", email: p.email },
                          "Invitación cancelada.",
                        );
                    }}
                  >
                    Cancelar
                  </button>
                </div>
              </article>
            );
          })}
          {users.map((m) => {
            const owner = m.role === "Propietario";
            return (
              <article key={m.id}>
                <span className="msPerson">
                  {owner ? <ShieldCheck /> : <UserRound />}
                </span>
                <div>
                  <strong>{m.username}</strong>
                  <small>
                    {owner ? "Administrador · Tu cuenta" : "Empleado · Ventas"}
                  </small>
                </div>
                <span className={"cBadge " + (m.disabled ? "gold" : "green")}>
                  {m.disabled ? "Suspendido" : "Activo"}
                </span>
                {!owner && (
                  <div className="cActions">
                    <button
                      className="cSecondary"
                      disabled={busy}
                      onClick={() => {
                        if (
                          m.disabled ||
                          confirm(
                            "¿Suspender a " +
                              m.username +
                              "? Se cerrarán sus sesiones.",
                          )
                        )
                          run(
                            {
                              action: "access",
                              id: m.id,
                              disabled: !m.disabled,
                            },
                            m.disabled
                              ? "Acceso reactivado."
                              : "Acceso suspendido.",
                          );
                      }}
                    >
                      {m.disabled ? <UserRoundCheck /> : <UserRoundX />}
                      {m.disabled ? "Reactivar" : "Suspender"}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      ) : (
        !error && <p>Cargando usuarios…</p>
      )}
    </>
  );
}
