"use client";
import { useEffect, useState, useRef, type FormEvent } from "react";
import {
  Menu,
  X,
  Plus,
  Check,
  MapPin,
  Clock3,
  Phone,
  LockKeyhole,
} from "lucide-react";
import { type Catalog, type Item, initial, wa } from "./data";
import Portfolio from "./portfolio";
import Admin from "./admin-panel";
import { Hero, Comparison, Ribbon, useReveal } from "./showcase";

const links = ["Inicio", "Servicios", "Proyectos", "Nosotros", "Contacto"];
function Logo() {
  return (
    <a className="brand" href="/" aria-label="Marco Seguro, inicio">
      <img width="50" height="50" src="/iconos/marca.webp" alt="" />
      <span>
        MARCO <b>SEGURO</b>
        <small>PUERTAS Y VENTANAS</small>
      </span>
    </a>
  );
}
function Whatsapp() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="21"
      height="21"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M12 1a10.8 10.8 0 0 0-9.4 16.2L1 23l5.9-1.55A10.8 10.8 0 1 0 12 1Zm0 1.8a9 9 0 1 1-4.5 16.8l-.34-.2-3.58.95.97-3.53-.23-.36A9 9 0 0 1 12 2.8Zm-3.6 4c.3 0 .62-.03.83.44l1.02 2.42c.18.44-.56 1.17-.92 1.6-.15.17-.19.34-.05.57a7.5 7.5 0 0 0 3.76 3.22c.27.12.46.09.65-.14l1.05-1.29c.18-.23.37-.25.66-.13l2.23 1.08c.31.16.51.25.53.4.06.43-.14 1.45-.54 1.88-.62.68-1.72 1.12-2.8.93-2.2-.39-4.63-1.65-6.79-4.16-1.1-1.33-2.05-2.94-2.05-4.26 0-1.46 1.09-2.56 1.52-2.56Z"
      />
    </svg>
  );
}
function InstagramMark() {
  return (
    <span className="igMark" aria-hidden="true">
      <svg
        viewBox="0 0 24 24"
        width="23"
        height="23"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <rect x="2.5" y="2.5" width="19" height="19" rx="5.6" />
        <circle cx="12" cy="12" r="4.55" />
        <circle
          cx="17.65"
          cy="6.45"
          r="1.3"
          fill="currentColor"
          stroke="none"
        />
      </svg>
    </span>
  );
}

function Instagram({ handle }: { handle?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState("");
  const [notice, setNotice] = useState("");
  if (handle) {
    return (
      <a
        className="socialLink"
        href={"https://www.instagram.com/" + handle + "/"}
        aria-label={"Instagram de Marco Seguro, @" + handle}
        title={"Síguenos en Instagram · @" + handle}
        target="_blank"
        rel="noopener noreferrer"
      >
        <InstagramMark />
      </a>
    );
  }
  return (
    <>
      <button
        className="socialLink"
        aria-haspopup="dialog"
        title="Compartir por Instagram"
        aria-label="Compartir por Instagram"
        onClick={() => {
          setUrl(window.location.origin + "/");
          setNotice("");
          dialog.current?.showModal();
        }}
      >
        <InstagramMark />
      </button>
      <dialog
        ref={dialog}
        className="igDialog"
        aria-labelledby="igTitle"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div>
          <button
            className="round close"
            aria-label="Cerrar"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
          <InstagramMark />
          <h3 id="igTitle">Compartir por Instagram</h3>
          <p>
            Copia el enlace de Marco Seguro y pégalo en un mensaje de Instagram.
          </p>
          <input
            aria-label="Enlace de Marco Seguro"
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
          />
          <div className="actions">
            <button
              className="btn"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  setNotice("Enlace copiado.");
                } catch {
                  dialog.current?.querySelector("input")?.select();
                  setNotice("Copia el enlace seleccionado.");
                }
              }}
            >
              Copiar enlace
            </button>
            <a
              className="textLink"
              href="https://www.instagram.com/direct/inbox/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Abrir Instagram ↗
            </a>
          </div>
          <small role="status">{notice}</small>
        </div>
      </dialog>
    </>
  );
}

function ContactInfo() {
  return (
    <div className="contacts">
      <a href="tel:+18099802410">
        <Phone />
        <span>
          Teléfono y WhatsApp<strong>(809) 980-2410</strong>
        </span>
      </a>
      <div>
        <MapPin />
        <span>
          Zona de servicio<strong>Bayaguana, Monte Plata y alrededores</strong>
        </span>
      </div>
      <div>
        <Clock3 />
        <span>
          Horario de atención
          <strong>Lunes a sábado, 8:00 a. m. a 6:00 p. m.</strong>
        </span>
      </div>
    </div>
  );
}
function About({ full }: { full: boolean }) {
  return (
    <section className="wrap section split">
      <img
        className="feature"
        src="/img/transporte.webp"
        alt="Preparación de los materiales de Marco Seguro"
        loading="lazy"
      />
      <div>
        <div className="kicker">Sobre Marco Seguro</div>
        <h2>
          De la medida al <em>acabado</em>
        </h2>
        <p>
          En Bayaguana y alrededores, llevamos más de 80 proyectos entregados.
        </p>
        {full ? (
          <>
            <h3>¿Cómo trabajamos?</h3>
            <p>
              Visitamos tu espacio, tomamos las medidas y elegimos los
              materiales contigo.
            </p>
            <p>
              Con tu presupuesto aprobado, instalamos, revisamos los acabados y
              entregamos la garantía por escrito.
            </p>
            <a className="btn" href="/contacto">
              Hablar con el equipo
            </a>
          </>
        ) : (
          <a className="textLink" href="/nosotros">
            Conoce nuestro proceso
          </a>
        )}
      </div>
    </section>
  );
}
const smallImages = new Set(initial.projects.map((p) => p.src));
function thumbnail(src: string) {
  return smallImages.has(src) ? src.replace("/img/", "/thumb/") : src;
}
function Media({ item, full = false }: { item: Item; full?: boolean }) {
  return item.video ? (
    <video
      controls={full}
      muted={!full}
      playsInline
      preload="metadata"
      src={item.src + "#t=0.1"}
    />
  ) : (
    <img
      loading={full ? "eager" : "lazy"}
      decoding="async"
      src={full ? item.src : thumbnail(item.src)}
      alt={item.name}
    />
  );
}
function Detail({
  item,
  close,
  category,
  selected,
  add,
  project,
}: {
  item: Item;
  close: () => void;
  category: Item;
  selected: boolean;
  add: () => void;
  project: boolean;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = modal.current!;
    d.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
      d.close();
    };
  }, []);
  return (
    <dialog
      ref={modal}
      onCancel={close}
      aria-label={item.name}
      onClick={(e) => {
        if (e.target === modal.current) close();
      }}
    >
      <div className="lightbox">
        <button className="round close" onClick={close} aria-label="Cerrar">
          <X />
        </button>
        <Media item={item} full />
        <div className="info">
          <div className="kicker">{project ? category.name : "Servicio"}</div>
          <h2>{item.name}</h2>
          <p>{item.description}</p>
          <div className="actions">
            {selected ? (
              <a href="/cotizacion" className="btn">
                <Check />
                Ver mi cotización
              </a>
            ) : (
              <button className="btn" onClick={add}>
                <Plus />
                Agregar a cotización
              </button>
            )}
            <a
              href={wa(
                "Hola, me interesa " + item.name + ". ¿Podrían orientarme?",
              )}
              target="_blank"
              rel="noreferrer"
              className="textLink"
            >
              <Whatsapp />
              Consultar por WhatsApp
            </a>
          </div>
        </div>
      </div>
    </dialog>
  );
}
export default function Site({ page }: { page: string }) {
  const [open, menu] = useState(false),
    [catalog, update] = useState<Catalog>(initial),
    [owner, setOwner] = useState<boolean | null>(null);
  const [cart, change] = useState<string[]>([]),
    [detail, show] = useState<{ item: Item; project: boolean } | null>(null),
    [failed, fail] = useState(false);
  const { services, projects } = catalog;
  useReveal(page, catalog);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        menu(false);
        trigger.current?.focus();
      }
    };
    const click = (e: Event) => {
      if (!(e.target as Element).closest("header")) menu(false);
    };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", click);
    document.addEventListener("focusin", click);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", click);
      document.removeEventListener("focusin", click);
    };
  }, [open]);

  const picked = services.filter((s) => cart.includes(s.id));
  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("ms-selection") || "[]");
      if (Array.isArray(stored))
        change(stored.filter((x) => typeof x === "string"));
    } catch {}
    fetch("/api/catalogo")
      .then((r) => r.json() as Promise<{ catalog: Catalog; owner: boolean }>)
      .then((v) => {
        if (!v.catalog) throw Error();
        update(v.catalog);
        setOwner(v.owner);
      })
      .catch(() => fail(true));
  }, []);
  function select(ids: string[]) {
    change(ids);
    try {
      localStorage.setItem("ms-selection", JSON.stringify(ids));
    } catch {}
  }
  function toggle(id: string) {
    select(cart.includes(id) ? cart.filter((x) => x !== id) : [...cart, id]);
  }
  const home = page === "inicio";
  const category =
    detail && services.find((s) => s.id === detail.item.category);
  function serviceGrid() {
    return (
      <section className="section wrap services">
        <div className="sectionHead">
          <div>
            <div className="kicker">Lo que hacemos</div>
            <h2>
              Nuestros <em>servicios</em>
            </h2>
          </div>
          {home && (
            <a className="textLink" href="/servicios">
              Ver todos los servicios
            </a>
          )}
        </div>
        <div className="cards">
          {services.slice(0, home ? 4 : undefined).map((item) => (
            <article key={item.id}>
              <button
                aria-label={item.name}
                className="tile"
                onClick={() => show({ item, project: false })}
              >
                <Media item={item} />
                <span>{item.name}</span>
              </button>

              <button
                aria-label={
                  (cart.includes(item.id)
                    ? "Quitar de cotización "
                    : "Agregar a cotización ") + item.name
                }
                aria-pressed={cart.includes(item.id)}
                className="round add"
                onClick={() => toggle(item.id)}
              >
                {cart.includes(item.id) ? <Check /> : <Plus />}
              </button>
            </article>
          ))}
        </div>
        {!home && (
          <div className="actions">
            <a href="/cotizacion" className="btn">
              <img
                className="quoteIcon"
                src="/iconos/cotizar.webp"
                width="24"
                height="24"
                alt=""
              />
              Mi cotización ({picked.length})
            </a>
          </div>
        )}
      </section>
    );
  }
  return (
    <>
      <header>
        <div className="wrap bar">
          <Logo />
          <nav
            id="mainNav"
            aria-label="Principal"
            className={open ? "open" : ""}
          >
            {links.map((s, i) => (
              <a
                key={s}
                aria-current={s.toLowerCase() === page ? "page" : undefined}
                href={i ? "/" + s.toLowerCase() : "/"}
              >
                {s}
              </a>
            ))}
          </nav>
          <div className="headerActions">
            <Instagram handle={catalog.instagram} />
            <a
              href={wa()}
              className="socialLink waLink"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Escribir a Marco Seguro por WhatsApp"
              title="WhatsApp"
            >
              <span>
                <Whatsapp />
              </span>
            </a>
            {!["admin", "cotizacion", "contacto"].includes(page) && (
              <a
                className="floatWa"
                aria-label="Contactar por WhatsApp"
                href={wa()}
                target="_blank"
                rel="noreferrer"
              >
                <Whatsapp />
              </a>
            )}
            <a
              className="quote"
              href="/cotizacion"
              aria-label={"Mi cotización (" + picked.length + ")"}
            >
              <img
                className="quoteIcon"
                src="/iconos/cotizar.webp"
                width="24"
                height="24"
                alt=""
              />
              <span>Cotizar</span>
              {picked.length > 0 && <b>{picked.length}</b>}
            </a>
          </div>
          <button
            aria-label="Menú"
            aria-controls="mainNav"
            ref={trigger}
            aria-expanded={open}
            className="hamb"
            onClick={() => menu(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main>
        {failed && (
          <div className="warning">
            No se pudo actualizar el catálogo.{" "}
            <button onClick={() => location.reload()}>Reintentar</button>
          </div>
        )}
        {home && (
          <>
            <Hero count={services.length} />
            <Ribbon
              catalog={catalog}
              onSelect={(item) => show({ item, project: false })}
            />
            <Comparison projects={projects} />
          </>
        )}
        {(page === "servicios" || (home && !!catalog.brands?.length)) &&
          serviceGrid()}
        {(home || page === "proyectos") && (
          <Portfolio {...{ home, projects, services, cart, toggle }} />
        )}
        {page === "nosotros" && <About full />}
        {page === "proyectos" && <Comparison projects={projects} />}
        {page === "contacto" && (
          <section className="wrap section split">
            <div>
              <div className="kicker">Contacto</div>
              <h2>
                Hablemos de <em>tu proyecto</em>
              </h2>
              <ContactInfo />
              <div className="actions">
                <a className="btn" href={wa()} target="_blank" rel="noreferrer">
                  <Whatsapp />
                  Escríbenos
                </a>
                <a className="btn outline" href="/cotizacion">
                  Cotización gratis
                </a>
              </div>
            </div>
            <img
              className="feature"
              src="/img/servicio1.webp"
              alt="Ventana con vista al jardín"
            />
          </section>
        )}
        {page === "cotizacion" && (
          <Quote {...{ services, picked, toggle }} reset={() => select([])} />
        )}
        {page === "admin" &&
          (owner ? (
            <Admin catalog={catalog} update={update} />
          ) : (
            <div className="wrap section">
              {failed ? (
                "El panel no está disponible en este momento."
              ) : owner === null ? (
                "Verificando acceso…"
              ) : (
                <>
                  <h2>Administración</h2>
                  <p>Acceso reservado al propietario de Marco Seguro.</p>
                  <a
                    className="btn"
                    target="_top"
                    href="/signin-with-chatgpt?return_to=%2Fadmin"
                  >
                    Entrar con ChatGPT
                  </a>
                </>
              )}
            </div>
          ))}
      </main>

      <footer>
        <div className="wrap bottom">
          <a href="/" aria-label="Inicio">
            <img
              className="seal"
              src="/img/sello.webp"
              alt="Marco Seguro · Puertas y ventanas"
              loading="lazy"
            />
          </a>
          <div>
            <a href="/servicios">Servicios</a>
            <a href="/proyectos">Proyectos</a>
            <a href="/nosotros">Nosotros</a>
            <a href="/contacto">Contacto</a>
          </div>
          <a className="textLink" href={wa()} target="_blank" rel="noreferrer">
            <Whatsapp />
            (809) 980-2410
          </a>
        </div>
        <div className="wrap legal">
          <span>© Marco Seguro · Bayaguana, República Dominicana</span>
          <a href="/admin">
            <LockKeyhole size={14} />
            Administración
          </a>
        </div>
      </footer>
      {detail && category && (
        <Detail
          {...detail}
          category={category}
          close={() => show(null)}
          selected={cart.includes(category.id)}
          add={() => toggle(category.id)}
        />
      )}
    </>
  );
}
function Quote({
  services,
  picked,
  toggle,
  reset,
}: {
  services: Item[];
  picked: Item[];
  toggle: (id: string) => void;
  reset: () => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [sent, setSent] = useState("");
  const [notes, setNotes] = useState(""),
    [name, setName] = useState(""),
    [phone, setPhone] = useState("");
  const details =
    picked.map((s) => s.name).join(", ") +
    (notes.trim() ? "\n" + notes.trim() : "");
  const msg =
    "Hola, Marco Seguro. " +
    (name ? "Soy " + name + ". " : "") +
    "Quisiera una cotización para " +
    details;
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!picked.length || busy) return;
    if (
      !/^[+0-9 ()-]+$/.test(phone) ||
      phone.replace(/\D/g, "").length < 7 ||
      name.trim().length < 2
    ) {
      setError("Revisa tu nombre y número de teléfono.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/pedidos", {
        method: "POST",
        body: JSON.stringify({ name, phone, details }),
        headers: { "X-Marco": "1", "Content-Type": "application/json" },
      });
      if (!res.ok) throw Error();
      setSent(
        msg +
          "\nReferencia " +
          ((await res.json()) as { id: string }).id.slice(0, 8),
      );
      reset();
    } catch {
      setError(
        "No se pudo guardar. Puedes reintentar o enviar los detalles por WhatsApp.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (sent)
    return (
      <section className="wrap section">
        <div className="kicker">Solicitud registrada</div>
        <h2>
          Gracias, <em>{name}</em>
        </h2>
        <p>
          Recibimos tu solicitud. Si tienes fotos del espacio, puedes enviarlas
          por WhatsApp.
        </p>
        <div className="actions">
          <a href={wa(sent)} className="btn" target="_blank" rel="noreferrer">
            <Whatsapp />
            Continuar por WhatsApp
          </a>
          <a href="/servicios" className="textLink">
            Volver a servicios
          </a>
        </div>
      </section>
    );
  return (
    <section className="wrap section">
      <div className="kicker">Gratis y sin compromiso</div>
      <h2>
        Mi <em>cotización</em>
      </h2>
      <div className="split formgrid">
        <div>
          <h3>¿Qué necesitas?</h3>
          <p>Elige uno o varios servicios para tu proyecto.</p>
          <div className="choices">
            {services.map((s) => {
              const active = picked.includes(s);
              return (
                <button
                  key={s.id}
                  onClick={() => toggle(s.id)}
                  aria-pressed={active}
                >
                  <img loading="lazy" src={thumbnail(s.src)} alt="" />
                  {s.name}
                  {active ? <Check /> : <Plus />}
                </button>
              );
            })}
          </div>
        </div>
        <form onSubmit={submit}>
          <h3>Detalles del proyecto</h3>
          <label>
            Nombre
            <input
              required
              minLength={2}
              maxLength={80}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            Teléfono o WhatsApp
            <input
              required
              type="tel"
              autoComplete="tel"
              maxLength={24}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </label>
          <label>
            Ubicación, medidas y detalles (opcional)
            <textarea
              rows={4}
              maxLength={900}
              placeholder="Ej. Dos ventanas de 1.20 × 1.00 m en Bayaguana"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
          <small>
            Usaremos tus datos para contactarte sobre esta solicitud.
          </small>
          {error && <p role="alert">{error}</p>}
          <button className="btn" disabled={busy || !picked.length}>
            {busy
              ? "Enviando…"
              : picked.length
                ? "Enviar solicitud"
                : "Elige un servicio"}
          </button>
          {picked.length > 0 && (
            <a
              className="textLink"
              target="_blank"
              rel="noreferrer"
              href={wa(msg)}
            >
              <Whatsapp />
              Cotizar directamente por WhatsApp
            </a>
          )}
        </form>
      </div>
    </section>
  );
}
