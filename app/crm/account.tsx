"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  Eye,
  EyeOff,
  ShieldCheck,
  UserPlus,
  LockKeyhole,
  UserMinus,
} from "lucide-react";
type Session = {
  setup?: boolean;
  configured?: boolean;
  username?: string;
  team?: { id: string; username: string }[];
};
export async function session(
  payload?: Record<string, unknown>,
): Promise<Session> {
  const res = await fetch("/api/sesion", {
    cache: "no-store",
    method: payload ? "POST" : "GET",
    headers: { "X-Marco": "1", "Content-Type": "application/json" },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const result = (await res.json()) as Session & { error?: string };
  if (!res.ok) throw Error(result.error || "No se pudo verificar tu cuenta.");
  return result;
}
function Password({
  label = "Contraseña",
  name = "password",
  current = false,
  optional = false,
}: {
  label?: string;
  name?: string;
  current?: boolean;
  optional?: boolean;
}) {
  const [visible, set] = useState(false);
  return (
    <label>
      {label}
      <span className="msSecret">
        <input
          name={name}
          required={!optional}
          type={visible ? "text" : "password"}
          autoComplete={current ? "current-password" : "new-password"}
          maxLength={128}
          minLength={current ? 1 : 12}
          placeholder={current ? "Tu contraseña" : "Mínimo 12 caracteres"}
        />
        <button
          type="button"
          aria-label={(visible ? "Ocultar " : "Mostrar ") + label.toLowerCase()}
          aria-pressed={visible}
          onClick={() => set(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </span>
    </label>
  );
}
function Credentials({
  login = false,
  update = false,
  user = "",
}: {
  login?: boolean;
  update?: boolean;
  user?: string;
}) {
  return (
    <>
      <label>
        Usuario
        <input
          name="username"
          placeholder="Tu usuario"
          minLength={3}
          maxLength={32}
          autoCapitalize="none"
          spellCheck={false}
          autoComplete="username"
          defaultValue={user}
          pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,31}"
          required
        />
      </label>
      {!login && (
        <small>
          De 3 a 32 caracteres. Empieza por letra o número. También admite
          punto, guion y guion bajo.
        </small>
      )}
      {update && <Password current label="Contraseña actual" name="current" />}
      <Password
        current={login}
        optional={update}
        label={update ? "Nueva contraseña (opcional)" : "Contraseña"}
      />
      {!login && (
        <Password optional={update} label="Repetir contraseña" name="repeat" />
      )}
    </>
  );
}
function formPayload(form: HTMLFormElement, action: string) {
  const fields = new FormData(form);
  if (action !== "login" && fields.get("password") !== fields.get("repeat"))
    throw Error("Las contraseñas no coinciden.");
  fields.delete("repeat");
  if (!fields.get("password")) fields.delete("password");
  return { action, ...Object.fromEntries(fields) };
}
export function Login() {
  const [state, set] = useState<Session | null>(null);
  const [busy, lock] = useState(false),
    [error, warn] = useState("");
  useEffect(() => {
    session()
      .then((value) => {
        if (value.username) location.reload();
        else set(value);
      })
      .catch((e) => warn(e.message));
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    lock(true);
    warn("");
    try {
      await session(
        formPayload(e.currentTarget, state?.setup ? "setup" : "login"),
      );
      const p = new URLSearchParams(location.search);
      if (p.get("volver") === "admin") location.replace("/admin");
      else location.reload();
    } catch (e) {
      warn(e instanceof Error ? e.message : "No se pudo iniciar sesión.");
      lock(false);
    }
  }
  return (
    <div className="crm msAccess">
      <div className="msAccessPhoto">
        <a href="/web" className="cLogo">
          <img width="48" height="48" src="/iconos/marca.webp" alt="" />
          <span>
            MARCO <b>SEGURO</b>
            <small>PUERTAS Y VENTANAS</small>
          </span>
        </a>
      </div>
      <div className="msAccessMain">
        <div>
          <span className="msKicker">
            <LockKeyhole /> Panel privado
          </span>
          <h1>{state?.setup ? "Crea tu cuenta" : "Iniciar sesión"}</h1>
          {state?.setup ? (
            <p>
              Elige el usuario y la contraseña del propietario. Solo necesitas
              el código la primera vez.
            </p>
          ) : (
            <p>Ingresa al CRM de Marco Seguro.</p>
          )}
          {error && (
            <div className="cError" role="alert">
              {error}
            </div>
          )}
          {!state ? (
            error ? (
              <button className="cSecondary" onClick={() => location.reload()}>
                Reintentar
              </button>
            ) : (
              <p>Verificando acceso…</p>
            )
          ) : state.setup && !state.configured ? (
            <div className="cNotice">
              En tu terminal local, ejecuta <code>npm.cmd run crm:setup</code> y
              reinicia el servidor. En producción, configura el secreto
              CRM_SETUP_CODE.
            </div>
          ) : (
            <form onSubmit={submit}>
              {state.setup && (
                <label>
                  Código de activación
                  <input
                    required
                    minLength={20}
                    type="password"
                    name="code"
                    autoComplete="off"
                    placeholder="Código privado de la terminal"
                  />
                </label>
              )}
              <Credentials login={!state.setup} />
              <button className="cPrimary" disabled={busy}>
                <ShieldCheck />
                {busy
                  ? "Verificando…"
                  : state.setup
                    ? "Crear cuenta y entrar"
                    : "Entrar al CRM"}
              </button>
            </form>
          )}
          <a href="/web" className="msBack">
            Volver a la web
          </a>
        </div>
      </div>
    </div>
  );
}
export function Account({
  owner,
  username,
}: {
  owner: boolean;
  username: string;
}) {
  const [team, setTeam] = useState<Session["team"]>([]);
  const [note, say] = useState(""),
    [error, warn] = useState(""),
    [busy, lock] = useState(false);
  useEffect(() => {
    session()
      .then((s) => setTeam(s.team))
      .catch((e) => warn(e.message));
  }, []);
  async function run(action: string, form?: HTMLFormElement, id?: string) {
    if (busy) return;
    lock(true);
    warn("");
    say("");
    try {
      await session(form ? formPayload(form, action) : { action, id });
      if (action === "update") {
        location.reload();
        return;
      }
      form?.reset();
      setTeam((await session()).team);
      say(action === "sales" ? "Cuenta de ventas creada." : "Acceso retirado.");
    } catch (e) {
      warn(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      lock(false);
    }
  }
  return (
    <div className="msAccounts">
      {error && (
        <div className="cError" role="alert">
          {error}
        </div>
      )}
      {note && (
        <div className="cNotice" role="status">
          {note}
        </div>
      )}
      <section className="cCard">
        <h2>Mis credenciales</h2>
        <p>
          Confirma tu contraseña actual para cambiar el usuario o la contraseña.
          Al guardar, se cerrarán tus otras sesiones.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run("update", e.currentTarget);
          }}
        >
          <Credentials user={username} update />
          <button className="cPrimary" disabled={busy}>
            Guardar cambios
          </button>
        </form>
      </section>
      {owner && (
        <section className="cCard">
          <h2>Equipo de ventas</h2>
          <p>
            Puede consultar clientes, emitir documentos y programar
            instalaciones. Solo tú puedes publicar trabajos, registrar abonos o
            administrar cuentas.
          </p>
          {team?.map((c) => (
            <div className="msTeam" key={c.id}>
              <b>{c.username}</b>
              <button
                className="cDanger"
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      "¿Retirar el acceso de " +
                        c.username +
                        " y cerrar sus sesiones?",
                    )
                  )
                    run("revoke", undefined, c.id);
                }}
              >
                <UserMinus />
                Retirar acceso
              </button>
            </div>
          ))}
          <h3>Agregar usuario</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run("sales", e.currentTarget);
            }}
          >
            <Credentials />
            <button className="cSecondary" disabled={busy}>
              <UserPlus />
              Crear usuario de ventas
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
