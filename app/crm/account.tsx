"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  Eye,
  EyeOff,
  ShieldCheck,
  LockKeyhole,
  Copy,
  Check,
  KeyRound,
} from "lucide-react";
type Session = {
  emailLogin?: boolean;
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
  emailLogin = false,
  update = false,
  user = "",
}: {
  login?: boolean;
  emailLogin?: boolean;
  update?: boolean;
  user?: string;
}) {
  return (
    <>
      <label>
        {emailLogin
          ? "Correo electrónico"
          : login
            ? "Usuario o correo"
            : "Usuario"}
        <input
          name="username"
          type={emailLogin ? "email" : "text"}
          placeholder={
            emailLogin
              ? "tu@correo.com"
              : login
                ? "Tu usuario o correo"
                : "Tu usuario"
          }
          minLength={3}
          maxLength={emailLogin || login ? 254 : 32}
          readOnly={emailLogin && update}
          autoCapitalize="none"
          spellCheck={false}
          autoComplete="username"
          defaultValue={user}
          required
        />
      </label>
      {!login && !emailLogin && (
        <small>De 3 a 32 caracteres. Empieza por letra o número.</small>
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
  return { action, ...Object.fromEntries(fields) } as Record<string, unknown>;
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
    <AccessFrame>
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
          recibiste en el archivo de Marco Seguro. Después podrás iniciar sesión
          desde aquí.
        </p>
      ) : state?.setup ? (
        <p>Elige tu usuario y contraseña para entrar al CRM de Marco Seguro.</p>
      ) : (
        <p>
          {state?.emailLogin
            ? "Entra con tu correo y tu contraseña."
            : "Ingresa al CRM de Marco Seguro."}
        </p>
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
          <Credentials login={!state.setup} emailLogin={state.emailLogin} />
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
    </AccessFrame>
  );
}
function AccessFrame({ children }: { children: React.ReactNode }) {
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
          {children}
          <a href="/web" className="msBack">
            Volver a la web
          </a>
        </div>
      </div>
    </div>
  );
}
export function Account({
  username,
  owner,
}: {
  username: string;
  owner: boolean;
}) {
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
      {owner && <OwnerInvite />}
      <section className="cCard">
        <h2>Mis credenciales</h2>
        <p>
          {username.includes("@")
            ? "Confirma tu contraseña actual para cambiarla."
            : "Confirma tu contraseña actual para cambiar el usuario o la contraseña."}
          Al guardar, se cerrarán tus otras sesiones.
        </p>
        <form onSubmit={submit}>
          <Credentials
            user={username}
            update
            emailLogin={username.includes("@")}
          />
          <button className="cPrimary" disabled={busy}>
            Guardar cambios
          </button>
        </form>
      </section>
    </div>
  );
}

type HandoffResponse = {
  expires?: number | null;
  email?: string;
  invitation?: string;
  error?: string;
};
async function handoff(body?: Record<string, unknown>, employee = false) {
  const r = await fetch(employee ? "/api/usuarios" : "/api/entrega", {
    method: body ? "POST" : "GET",
    cache: "no-store",
    headers: { "Content-Type": "application/json", "X-Marco": "1" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = (await r.json()) as HandoffResponse;
  if (!r.ok) throw Error(result.error || "No se pudo completar la operación.");
  return result;
}
const message = (error: unknown) =>
  error instanceof Error ? error.message : "No pudimos conectar con el CRM.";
function OwnerInvite() {
  const [status, set] = useState<HandoffResponse | null>(null),
    [error, warn] = useState(""),
    [busy, lock] = useState(false),
    [copied, copy] = useState(false);
  useEffect(() => {
    handoff()
      .then(set)
      .catch((e) => warn(message(e)));
  }, []);
  const link = status?.invitation
    ? location.origin + "/crm#entrega=" + status.invitation
    : "";
  async function change(form?: HTMLFormElement) {
    if (busy) return;
    lock(true);
    warn("");
    copy(false);
    try {
      if (!form) {
        await handoff({ action: "cancel" });
        set({});
        return;
      }
      const current = new FormData(form).get("current");
      const res = await handoff({ action: "create", current });
      form.reset();
      set(res);
    } catch (e) {
      warn(message(e));
    } finally {
      lock(false);
    }
  }
  return (
    <section className="cCard msTransfer">
      <h2>Entregar el CRM</h2>
      <p>
        El dueño elegirá su correo y contraseña al abrir el enlace, sin esperar
        un mensaje de confirmación. Cuando cree la cuenta, perderás el acceso de
        administrador y se cerrarán tus sesiones.
      </p>
      <p>
        <strong>Comparte el enlace solo con el dueño.</strong> Quien lo tenga
        podrá tomar el control del CRM. Antes de enviarlo, revisa las cuentas de
        empleados en Usuarios. Seguirán activas después de la entrega.
      </p>
      {error && (
        <div className="cError" role="alert">
          {error}
        </div>
      )}
      {status?.expires && (
        <>
          <p role="status">
            Enlace activo hasta el{" "}
            {new Date(status.expires).toLocaleString("es-DO", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
            .
          </p>
          {link && (
            <>
              <input
                aria-label="Enlace privado"
                readOnly
                value={link}
                onFocus={(e) => e.target.select()}
              />
              <button
                className="cPrimary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                    copy(true);
                  } catch {
                    warn("Selecciona el enlace y cópialo manualmente.");
                  }
                }}
              >
                {copied ? <Check /> : <Copy />}
                {copied ? "Copiado" : "Copiar enlace"}
              </button>
              <p>
                Comparte el enlace solo con el dueño. Al salir de esta sección
                ya no podrás copiarlo.
              </p>
            </>
          )}
          <button
            className="cSecondary"
            disabled={busy}
            onClick={() => change()}
          >
            Cancelar enlace
          </button>
        </>
      )}
      {status && !status.expires && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            change(e.currentTarget);
          }}
        >
          <Password current name="current" label="Tu contraseña actual" />
          <button disabled={busy} className="cPrimary">
            <KeyRound />
            {busy ? "Generando…" : "Generar enlace privado"}
          </button>
          <small>
            De un solo uso. Caduca en 24 horas y puedes cancelarlo antes de la
            entrega.
          </small>
        </form>
      )}
    </section>
  );
}
export function AcceptInvite({ fragment }: { fragment: string }) {
  const employee = fragment.startsWith("#empleado=");
  const token = fragment.match(
    /^#(?:entrega|empleado)=([a-zA-Z0-9_-]{43})$/,
  )?.[1];
  const [email, setEmail] = useState(""),
    [ready, enable] = useState(false),
    [busy, lock] = useState(false),
    [error, warn] = useState(""),
    [done, finish] = useState(false);

  useEffect(() => {
    if (!token) {
      warn(
        "Este enlace no es válido. Solicita un enlace nuevo al administrador.",
      );
      return;
    }
    const grant = employee ? { proof: token } : { invitation: token };
    handoff({ action: "inspect", ...grant }, employee)
      .then((v) => {
        if (employee) setEmail(v.email || "");
        enable(true);
      })
      .catch((e) => warn(message(e)));
  }, [token, employee]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !token || !ready) return;
    lock(true);
    warn("");
    try {
      const values = formPayload(e.currentTarget, "complete");
      const address = email.trim().toLowerCase();
      if (
        !employee &&
        address !== String(values.confirmEmail).trim().toLowerCase()
      )
        throw Error("Los correos no coinciden. Revisa ambas direcciones.");
      const grant = employee
        ? { proof: token }
        : { invitation: token, email: address };
      await handoff(
        { action: "complete", password: values.password, ...grant },
        employee,
      );
      setEmail(address);
      finish(true);
    } catch (e) {
      warn(message(e));
    } finally {
      lock(false);
    }
  }
  return (
    <AccessFrame>
      <h1>
        {done
          ? "Cuenta lista"
          : employee
            ? "Únete al equipo"
            : "Crea tu cuenta de propietario"}
      </h1>
      {error && (
        <div role="alert" className="cError">
          {error}
        </div>
      )}
      {done ? (
        <>
          <p role="status">
            {employee
              ? "Tu cuenta de Ventas está activa."
              : "Ya eres el administrador de Marco Seguro."}{" "}
            Entra con <b>{email}</b> y tu nueva contraseña.
          </p>
          <a className="cPrimary" href="/crm">
            Iniciar sesión
          </a>
        </>
      ) : ready ? (
        <>
          {employee ? (
            <p>
              Te invitaron al equipo de ventas de Marco Seguro. Tu usuario será{" "}
              <b>{email}</b>. Elige tu contraseña para empezar.
            </p>
          ) : (
            <p>
              Tu correo será tu usuario. Al crear la cuenta recibirás el control
              del CRM y se cerrará el acceso del administrador anterior.
            </p>
          )}
          <form onSubmit={submit}>
            {employee ? (
              <input
                hidden
                readOnly
                name="email"
                autoComplete="username"
                value={email}
              />
            ) : (
              <>
                <label>
                  Correo electrónico
                  <input
                    type="email"
                    name="email"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    maxLength={254}
                    placeholder="tu@correo.com"
                  />
                </label>
                <label>
                  Repetir correo
                  <input
                    type="email"
                    name="confirmEmail"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    maxLength={254}
                    placeholder="tu@correo.com"
                  />
                </label>
                <small>
                  Revisa bien tu dirección. No recibirás un correo de
                  confirmación.
                </small>
              </>
            )}
            <Password label="Nueva contraseña" />
            <Password name="repeat" label="Repetir contraseña" />
            <button className="cPrimary" disabled={busy}>
              <ShieldCheck />
              {busy ? "Guardando…" : "Crear mi cuenta"}
            </button>
          </form>
        </>
      ) : !error ? (
        <p>Comprobando enlace…</p>
      ) : (
        <a className="cSecondary" href="/crm">
          Volver al CRM
        </a>
      )}
    </AccessFrame>
  );
}
