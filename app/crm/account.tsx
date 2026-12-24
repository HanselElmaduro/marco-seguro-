"use client";
import { useEffect, useState, type FormEvent } from "react";
import { Eye, EyeOff, ShieldCheck, LockKeyhole } from "lucide-react";
type Session = {
  setup?: boolean;
  pending?: boolean;
  username?: string;
};
export async function session(
  payload?: Record<string, unknown>,
  first?: string,
): Promise<Session> {
  const res = await fetch("/api/sesion", {
    cache: "no-store",
    method: payload ? "POST" : "GET",
    headers: {
      "X-Marco": "1",
      "Content-Type": "application/json",
      ...(first ? { "X-MS-First": first } : {}),
    },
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
  const [first, setFirst] = useState<string>();
  const [state, set] = useState<Session | null>(null);
  const [busy, lock] = useState(false),
    [error, warn] = useState("");
  useEffect(() => {
    const invitation = location.hash.match(/^#inicio=([0-9a-f]{64})$/)?.[1];
    session(undefined, invitation)
      .then((value) => {
        if (invitation) {
          history.replaceState(null, "", location.pathname + location.search);
          if (value.setup) setFirst(invitation);
        }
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
        first,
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
          <h1>
            {state?.pending
              ? "Primer acceso"
              : state?.setup
                ? "Crea tu cuenta"
                : "Iniciar sesión"}
          </h1>
          {state?.pending ? (
            <p>
              Para crear tu cuenta, abre el enlace privado de primer acceso que
              recibiste en el archivo de Marco Seguro. Después podrás iniciar
              sesión desde aquí.
            </p>
          ) : state?.setup ? (
            <p>
              Elige tu usuario y contraseña para entrar al CRM de Marco Seguro.
            </p>
          ) : (
            <p>Ingresa al CRM de Marco Seguro.</p>
          )}
          {error && (
            <div className="cError" role="alert">
              {error}
            </div>
          )}
          {state?.pending ? (
            <button className="cSecondary" onClick={() => location.reload()}>
              Ya creé mi cuenta
            </button>
          ) : !state ? (
            error ? (
              <button className="cSecondary" onClick={() => location.reload()}>
                Reintentar
              </button>
            ) : (
              <p>Verificando acceso…</p>
            )
          ) : (
            <form onSubmit={submit}>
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
export function Account({ username }: { username: string }) {
  const [error, warn] = useState("");
  const [busy, lock] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    lock(true);
    warn("");
    try {
      await session(formPayload(event.currentTarget, "update"));
      location.reload();
    } catch (e) {
      warn(e instanceof Error ? e.message : "No se pudo guardar.");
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
      <section className="cCard">
        <h2>Mis credenciales</h2>
        <p>
          Confirma tu contraseña actual para cambiar el usuario o la contraseña.
          Al guardar, se cerrarán tus otras sesiones.
        </p>
        <form onSubmit={submit}>
          <Credentials user={username} update />
          <button className="cPrimary" disabled={busy}>
            Guardar cambios
          </button>
        </form>
      </section>
    </div>
  );
}
