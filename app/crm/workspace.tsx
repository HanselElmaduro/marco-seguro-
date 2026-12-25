"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  Users,
  UserPlus,
  FileText,
  ReceiptText,
  CalendarDays,
  Inbox,
  Plus,
  ChevronRight,
  PanelLeft,
  Search,
  Download,
  Wallet,
  Clock3,
  RefreshCw,
  X,
  ArrowUpRight,
  Check,
  Pencil,
  LogOut,
  FileCheck2,
  Images,
  Settings2,
  Phone,
  TriangleAlert,
} from "lucide-react";
import {
  type Doc,
  type Data,
  type Payment,
  day,
  date,
  folio,
  collected,
  status,
  money,
  subtotal,
  jobs,
} from "./model";
import { ClientForm, Editor, PayForm, JobForm, type Write } from "./forms";
import type { Order } from "../data";

import { Login, Account, session, AcceptInvite } from "./account";
import { Team } from "./team";
import { Publications } from "./publications";
const sections = [
  "Resumen",
  "Solicitudes",
  "Clientes",
  "Cotizaciones",
  "Facturas",
  "Instalaciones",
  "Contenido web",
  "Usuarios",
  "Mi cuenta",
] as const;
const icons = [
  LayoutDashboard,
  Inbox,
  Users,
  FileText,
  ReceiptText,
  CalendarDays,
  Images,
  UserPlus,
  Settings2,
];
type Section = (typeof sections)[number];
type Modal =
  | { view: "client"; id?: string }
  | { view: "profile"; id: string }
  | { view: "editor"; kind: Doc["kind"]; clientId?: string; order?: Order }
  | { view: "detail" | "pay" | "job" | "convert" | "cancel"; id: number };
const titles = {
  profile: "Ficha del cliente",
  pay: "Registrar abono",
  job: "Instalación",
  convert: "Convertir en factura",
  cancel: "Anular documento",
};
const headers = { "Content-Type": "application/json", "X-Marco": "1" };
function mark(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
function Badge({ value }: { value: string }) {
  const tone = ["Completada", "Pagada", "Facturada", "Cerrada"].includes(value)
    ? "green"
    : ["Anulada", "Vencida"].includes(value)
      ? "red"
      : ["Parcial", "En seguimiento", "Programada", "En proceso"].includes(
            value,
          )
        ? "blue"
        : "gold";
  return <span className={"cBadge " + tone}>{value}</span>;
}
function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="cEmpty">
      <Inbox />
      {children}
    </div>
  );
}
function Sheet({
  title,
  children,
  close,
  busy,
  error,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  busy: boolean;
  error: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    d.showModal();
    return () => {
      document.body.style.overflow = previous;
      d.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="cSheet"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !busy) close();
      }}
    >
      <div className="cSheetHead">
        <h2>{title}</h2>
        <button
          aria-label="Cerrar"
          className="cIcon"
          disabled={busy}
          onClick={close}
        >
          <X />
        </button>
      </div>
      <div className="cSheetContent">{children}</div>
      {error && (
        <div className="cError" role="alert">
          {error}
        </div>
      )}
    </dialog>
  );
}
function Logo() {
  return (
    <a href="/web" className="cLogo">
      <img src="/iconos/marca.webp" width="40" height="40" alt="" />
      <span>
        MARCO <b>SEGURO</b>
        <small>PUERTAS Y VENTANAS</small>
      </span>
    </a>
  );
}
async function load() {
  const r = await fetch("/api/crm", { cache: "no-store" });
  if (r.status === 401) return "login";
  if (r.status === 403) return "denied";
  if (!r.ok) return "failed";
  return (await r.json()) as Data;
}
export default function Workspace() {
  const [data, set] = useState<Data | "login" | "denied" | "failed" | null>(
    null,
  );
  const [handoff, setHandoff] = useState("");
  const [target, choose] = useState("");
  useEffect(() => {
    const checkLink = () => {
      if (!/^#(entrega|confirmar|empleado)=/.test(location.hash)) return;
      setHandoff(location.hash);
      history.replaceState(null, "", location.pathname);
    };
    checkLink();
    window.addEventListener("hashchange", checkLink);
    return () => window.removeEventListener("hashchange", checkLink);
  }, []);
  useEffect(() => {
    choose(new URLSearchParams(location.search).get("solicitud") || "");
    load()
      .then(set)
      .catch(() => set("failed"));
  }, []);
  useEffect(() => {
    if (!data || typeof data === "string" || !data.expires) return;
    const end = setTimeout(
      () => set("login"),
      Math.max(0, data.expires - Date.now()),
    );
    const check = () => {
      if (!document.hidden)
        session()
          .then((s) => {
            if (s.username !== data.username) set("login");
          })
          .catch(() => set("failed"));
    };
    window.addEventListener("pageshow", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(end);
      window.removeEventListener("pageshow", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [data]);
  if (handoff) return <AcceptInvite key={handoff} fragment={handoff} />;
  if (data === "login" || data === "denied") return <Login />;
  if (!data || data === "failed")
    return (
      <div className="crm cGate">
        <div>
          <Logo />
          <h1>{data ? "No se pudo conectar" : "Cargando…"}</h1>
          {data && (
            <>
              <p>Verifica la conexión y las migraciones del CRM.</p>
              <button className="cPrimary" onClick={() => location.reload()}>
                Reintentar
              </button>
            </>
          )}
        </div>
      </div>
    );
  return <Panel data={data} set={set} target={target} />;
}
function Panel({
  data,
  set,
  target,
}: {
  data: Data;
  set: (d: Data | LoadState) => void;
  target: string;
}) {
  const [tab, select] = useState<Section>(() =>
    target
      ? "Solicitudes"
      : data.role === "Propietario" &&
          new URLSearchParams(window.location.search).has("web")
        ? "Contenido web"
        : "Resumen",
  );
  const [modal, show] = useState<Modal | null>(null);
  const [busy, lock] = useState(false),
    [error, warn] = useState(""),
    [notice, notify] = useState("");
  const [query, search] = useState(target),
    [filter, choose] = useState("");
  const [drawer, toggle] = useState(false);
  const [count, more] = useState(15);

  const { clients, orders, docs, payments, role } = data;
  const owner = role === "Propietario";
  const invoices = docs.filter((x) => x.kind === "invoice");
  const active = invoices.filter((x) => !x.canceled);
  const quotes = docs.filter((x) => x.kind === "quote");
  const paid = new Map<number, number>();
  payments.forEach((p) =>
    paid.set(p.invoice, (paid.get(p.invoice) || 0) + p.amount),
  );
  const balance = (d: Doc) => d.total - (paid.get(d.id) || 0);
  const outstanding = active.filter((x) => balance(x) > 0);
  const due = outstanding.reduce((s, x) => s + balance(x), 0);
  const today = day(),
    month = today.slice(0, 7);
  const monthly = payments.filter((p) => day(p.created).startsWith(month));
  const income = monthly.reduce((s, p) => s + p.amount, 0);
  const newOrders = orders.filter((o) => o.status === "Nueva");
  const selected =
    modal && "id" in modal && typeof modal.id === "number"
      ? docs.find((d) => d.id === modal.id)
      : undefined;
  const client =
    modal && "id" in modal ? clients.find((c) => c.id === modal.id) : undefined;
  const formatMonth = new Intl.DateTimeFormat("es-DO", {
    month: "long",
    year: "numeric",
    timeZone: "America/Santo_Domingo",
  }).format(new Date());
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => notify(""), 3600);
    return () => clearTimeout(id);
  }, [notice]);
  useEffect(() => {
    if (!drawer) return;
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") toggle(false);
    }
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [drawer]);
  function open(m: Modal | null) {
    warn("");
    show(m);
    toggle(false);
  }
  function go(s: Section, f = "") {
    select(s);
    search("");
    choose(f);
    more(15);
    open(null);
    window.scrollTo(0, 0);
    if (location.search) history.replaceState(null, "", "/crm");
  }
  function detail(id: number) {
    open({ view: "detail", id });
  }
  function create(kind: Doc["kind"], clientId?: string) {
    open({ view: "editor", kind, clientId });
  }
  async function reload() {
    const next = await load();
    if (next === "failed")
      throw Error("Actualiza la página para comprobar los últimos cambios.");
    set(next);
  }
  async function work(fn: () => Promise<void>) {
    if (busy) return;
    lock(true);
    warn("");
    notify("");
    try {
      await fn();
    } catch (e) {
      warn(
        e instanceof Error && !(e instanceof TypeError)
          ? e.message
          : "Revisa tu conexión y actualiza antes de reintentar.",
      );
    } finally {
      lock(false);
    }
  }
  const save: Write = (payload, after) =>
    work(async () => {
      const response = await fetch("/api/crm", {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as {
        id: string | number;
        error?: string;
      };
      if (response.status === 403 || response.status === 401) {
        await reload();
      }
      if (!response.ok) throw Error(result.error || "No se pudo guardar.");
      await reload();
      after(result.id);
      notify("Cambios guardados");
    });
  const hit = (...args: string[]) =>
    mark(args.join(" ")).includes(mark(query.trim()));
  const matchingOrders = orders.filter(
    (o) =>
      hit(o.name, o.phone, o.details, o.id) && (!filter || filter === o.status),
  );
  const matchingClients = clients.filter((c) =>
    hit(c.name, c.phone, c.address, c.email),
  );
  const agenda = active
    .filter((x) => x.job !== "No aplica")
    .sort((a, b) =>
      (a.scheduled || "9999").localeCompare(b.scheduled || "9999"),
    );
  const list = (
    tab === "Cotizaciones"
      ? quotes
      : tab === "Instalaciones"
        ? agenda
        : invoices
  ).filter(
    (d) =>
      hit(
        d.customer.name,
        d.customer.phone,
        folio(d),
        d.location,
        d.items.map((i) => i.label).join(" "),
      ) &&
      (!filter ||
        (filter === "Por cobrar"
          ? !d.canceled && balance(d) > 0
          : filter === (tab === "Instalaciones" ? d.job : status(d, data)))),
  );
  const filters =
    tab === "Solicitudes"
      ? ["Nueva", "En seguimiento", "Cerrada"]
      : tab === "Instalaciones"
        ? jobs.slice(0, -1)
        : tab === "Cotizaciones"
          ? ["Pendiente", "Vencida", "Facturada", "Anulada"]
          : tab === "Facturas"
            ? [
                "Por cobrar",
                "Pendiente",
                "Parcial",
                "Pagada",
                "Vencida",
                "Anulada",
              ]
            : [];
  const length =
    tab === "Solicitudes"
      ? matchingOrders.length
      : tab === "Clientes"
        ? matchingClients.length
        : list.length;
  function documentRow(d: Doc, agenda = false) {
    return (
      <button
        key={d.id}
        className="cRow"
        onClick={() =>
          agenda ? open({ view: "job", id: d.id }) : detail(d.id)
        }
      >
        <span>
          <b>{d.customer.name}</b>
          <small>
            {folio(d)} ·{" "}
            {agenda ? d.location || d.customer.phone : date(d.created)}
          </small>
        </span>
        <Badge value={agenda ? d.job : status(d, data)} />
        <span className="cFigure">
          {agenda
            ? d.scheduled
              ? date(d.scheduled)
              : "Sin fecha"
            : money(d.total)}
          {!agenda && d.kind === "invoice" && !d.canceled && balance(d) > 0 && (
            <small>Saldo {money(balance(d))}</small>
          )}
        </span>
        <ChevronRight />
      </button>
    );
  }
  function requestRow(o: Order) {
    const linked = docs.find((x) => x.requestId === o.id && !x.canceled);
    return (
      <div className="cRequest" key={o.id}>
        <div>
          <b>{o.name}</b>
          <small>
            {date(o.date)} · <a href={"tel:" + o.phone}>{o.phone}</a>
          </small>
          <p>{o.details}</p>
        </div>
        <Badge value={o.status} />
        <button
          className="cSecondary"
          onClick={() =>
            linked
              ? detail(linked.id)
              : open({ view: "editor", kind: "quote", order: o })
          }
        >
          {linked ? folio(linked) : "Cotizar"}
          <ChevronRight />
        </button>
      </div>
    );
  }
  const overview = tab === "Resumen";
  const nav = (
    <>
      <Logo />
      <div className="cNav" role="navigation" aria-label="Secciones del CRM">
        {sections.map((name, i) => {
          if ((name === "Contenido web" || name === "Usuarios") && !owner)
            return null;
          const Icon = icons[i];
          return (
            <button
              key={name}
              aria-current={name === tab ? "page" : undefined}
              onClick={() => go(name)}
            >
              <Icon />
              {name}
              {i === 1 && newOrders.length > 0 && (
                <span>{newOrders.length}</span>
              )}
            </button>
          );
        })}
      </div>
      <div className="cBottom">
        {owner && (
          <a href="/admin">
            Administrar web <ArrowUpRight />
          </a>
        )}
        <a href="/web">
          Ver sitio web <ArrowUpRight />
        </a>
        <div>
          <span className="cAvatar">MS</span>
          <span>{data.username}</span>
          <button
            className="msExit"
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            disabled={busy}
            onClick={() =>
              work(async () => {
                await session({ action: "logout" });
                location.replace("/crm");
              })
            }
          >
            <LogOut />
          </button>
        </div>
      </div>
    </>
  );
  return (
    <div className="crm cApp">
      <aside className={"cSide" + (drawer ? " visible" : "")}>{nav}</aside>
      {drawer && (
        <button
          className="cVeil"
          aria-label="Cerrar menú"
          onClick={() => toggle(false)}
        />
      )}
      <div className="cMain">
        <div className="cTop">
          <button
            aria-label="Menú"
            className="cMenu cIcon"
            onClick={() => toggle(true)}
          >
            <PanelLeft />
          </button>
          <span>
            Marco Seguro <ChevronRight /> CRM
          </span>
          <button
            className="cIcon"
            title="Actualizar"
            aria-label="Actualizar"
            disabled={busy}
            onClick={() =>
              work(async () => {
                await reload();
                notify("Datos actualizados");
              })
            }
          >
            <RefreshCw />
          </button>
          <span className="cDate">{date(today)}</span>
        </div>
        <div className="cContent">
          {!modal && error && (
            <div className="cError" role="alert">
              {error}
            </div>
          )}
          {tab === "Contenido web" && owner ? (
            <Publications />
          ) : tab === "Usuarios" && owner ? (
            <Team />
          ) : tab === "Mi cuenta" ? (
            <>
              <div className="cHeading">
                <h1>Mi cuenta</h1>
              </div>
              <Account username={data.username || ""} owner={owner} />
            </>
          ) : (
            <>
              <div className="cHeading">
                <div>
                  <h1>{tab}</h1>
                  <small>
                    {overview
                      ? "Actividad de " + formatMonth
                      : length +
                        " " +
                        (length === 1 ? "resultado" : "resultados")}
                  </small>
                </div>
                <div className="cActions">
                  {overview && (
                    <button
                      className="cSecondary"
                      onClick={() => create("quote")}
                    >
                      <FileText />
                      Nueva cotización
                    </button>
                  )}
                  {tab === "Clientes" ? (
                    <button
                      className="cPrimary"
                      onClick={() => open({ view: "client" })}
                    >
                      <UserPlus />
                      Nuevo cliente
                    </button>
                  ) : tab === "Cotizaciones" || tab === "Solicitudes" ? (
                    <button
                      className="cPrimary"
                      onClick={() => create("quote")}
                    >
                      <Plus />
                      Nueva cotización
                    </button>
                  ) : (
                    <button
                      className="cPrimary"
                      onClick={() => create("invoice")}
                    >
                      <Plus />
                      Nueva factura
                    </button>
                  )}
                </div>
              </div>
              {overview ? (
                <>
                  <div className="cStats">
                    <button
                      className="cStat focus"
                      onClick={() => go("Facturas")}
                    >
                      <span>
                        <Wallet />
                        Cobrado este mes
                      </span>
                      <strong>{money(income)}</strong>
                      <small>
                        {monthly.length}{" "}
                        {monthly.length === 1
                          ? "pago registrado"
                          : "pagos registrados"}
                      </small>
                    </button>
                    <button
                      className="cStat"
                      onClick={() => go("Facturas", "Por cobrar")}
                    >
                      <span>
                        <Clock3 />
                        Por cobrar
                      </span>
                      <strong>{money(due)}</strong>
                      <small>
                        {outstanding.length}{" "}
                        {outstanding.length === 1 ? "factura" : "facturas"} con
                        saldo
                      </small>
                    </button>
                    <button
                      className="cStat"
                      onClick={() => go("Solicitudes", "Nueva")}
                    >
                      <span>
                        <Inbox />
                        Nuevas solicitudes
                      </span>
                      <strong>{newOrders.length}</strong>
                      <small>Sin atender</small>
                    </button>
                    <button className="cStat" onClick={() => go("Clientes")}>
                      <span>
                        <Users />
                        Clientes
                      </span>
                      <strong>{clients.length}</strong>
                      <small>En el directorio</small>
                    </button>
                  </div>
                  <div className="cDashboard">
                    <Chart payments={payments} />
                    <section className="cCard">
                      <div className="cCardTitle">
                        <h2>Próximas instalaciones</h2>
                        <button onClick={() => go("Instalaciones")}>
                          Ver todas
                        </button>
                      </div>
                      {agenda
                        .filter((d) => d.scheduled && d.job !== "Completada")
                        .slice(0, 3)
                        .map((d) => (
                          <button
                            key={d.id}
                            className="cVisit"
                            onClick={() => open({ view: "job", id: d.id })}
                          >
                            <span>{date(d.scheduled).slice(0, 5)}</span>
                            <span>
                              <b>{d.customer.name}</b>
                              <small>{d.location || d.customer.phone}</small>
                            </span>
                            <ChevronRight />
                          </button>
                        ))}
                      {!agenda.some(
                        (d) => d.scheduled && d.job !== "Completada",
                      ) && (
                        <Empty>
                          Programa una instalación desde una factura.
                        </Empty>
                      )}
                    </section>
                  </div>
                  <section className="cCard">
                    <div className="cCardTitle">
                      <h2>Solicitudes recientes</h2>
                      <button onClick={() => go("Solicitudes")}>
                        Ver todas
                      </button>
                    </div>
                    {orders.length ? (
                      orders.slice(0, 3).map(requestRow)
                    ) : (
                      <Empty>Aquí aparecerán las solicitudes de la web.</Empty>
                    )}
                  </section>
                  <section className="cCard">
                    <div className="cCardTitle">
                      <h2>Últimas facturas</h2>
                      <button onClick={() => go("Facturas")}>Ver todas</button>
                    </div>
                    {invoices.length ? (
                      invoices.slice(0, 5).map((d) => documentRow(d))
                    ) : (
                      <Empty>Aún no hay facturas.</Empty>
                    )}
                  </section>
                </>
              ) : (
                <section className="cCard">
                  <div className="cSearch">
                    <label>
                      <Search />
                      <input
                        type="search"
                        placeholder="Buscar por cliente, teléfono o referencia"
                        aria-label="Buscar"
                        value={query}
                        onChange={(e) => {
                          search(e.target.value);
                          more(15);
                        }}
                      />
                    </label>
                    {filters.length > 0 && (
                      <select
                        aria-label="Filtrar por estado"
                        value={filter}
                        onChange={(e) => {
                          choose(e.target.value);
                          more(15);
                        }}
                      >
                        <option value="">Todos los estados</option>
                        {filters.map((f) => (
                          <option key={f}>{f}</option>
                        ))}
                      </select>
                    )}
                  </div>
                  {tab === "Solicitudes"
                    ? matchingOrders.slice(0, count).map(requestRow)
                    : tab === "Clientes"
                      ? matchingClients.slice(0, count).map((c) => (
                          <button
                            className="cPerson"
                            key={c.id}
                            onClick={() => open({ view: "profile", id: c.id })}
                          >
                            <span className="cAvatar">
                              {c.name.slice(0, 2).toUpperCase()}
                            </span>
                            <span>
                              <b>{c.name}</b>
                              <small>{c.phone}</small>
                            </span>
                            <span>{c.email}</span>
                            <ChevronRight />
                          </button>
                        ))
                      : list
                          .slice(0, count)
                          .map((d) => documentRow(d, tab === "Instalaciones"))}
                  {!length && (
                    <Empty>
                      {filter || query
                        ? "No hay resultados para esta búsqueda."
                        : tab === "Instalaciones"
                          ? "Las facturas disponibles para instalar aparecerán aquí."
                          : "Todavía no hay registros."}
                    </Empty>
                  )}
                  {length > count && (
                    <button className="cMore" onClick={() => more(count + 15)}>
                      Mostrar más
                    </button>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </div>
      {notice && !modal && (
        <div role="status" className="cToast">
          <Check />
          {notice}
        </div>
      )}
      {modal && (
        <Sheet
          key={modal.view + ("id" in modal ? modal.id : "")}
          busy={busy}
          error={error}
          close={() => open(null)}
          title={
            modal.view === "client"
              ? client
                ? "Editar cliente"
                : "Nuevo cliente"
              : modal.view === "editor"
                ? modal.kind === "quote"
                  ? "Nueva cotización"
                  : "Nueva factura"
                : modal.view === "detail" && selected
                  ? folio(selected)
                  : modal.view === "detail"
                    ? "Documento"
                    : titles[modal.view]
          }
        >
          {modal.view === "client" && (
            <ClientForm
              {...{ save, busy, client }}
              done={(id) => open({ view: "profile", id })}
            />
          )}
          {modal.view === "profile" && client && (
            <>
              <div className="cCustomer">
                <h3>{client.name}</h3>
                <a href={"tel:" + client.phone}>
                  <Phone />
                  {client.phone}
                </a>
                <p>
                  {client.email}
                  <br />
                  {client.address}
                </p>
              </div>
              <div className="cActions">
                <button
                  className="cPrimary"
                  onClick={() => create("invoice", client.id)}
                >
                  <Plus />
                  Nueva factura
                </button>
                <button
                  className="cSecondary"
                  onClick={() => create("quote", client.id)}
                >
                  Cotizar
                </button>
                <button
                  className="cSecondary"
                  onClick={() => open({ view: "client", id: client.id })}
                >
                  <Pencil />
                  Editar
                </button>
              </div>
              <h3>Historial</h3>
              {docs
                .filter((d) => d.clientId === client.id)
                .map((d) => documentRow(d))}
              {!docs.some((d) => d.clientId === client.id) && (
                <Empty>Sin documentos emitidos.</Empty>
              )}
            </>
          )}
          {modal.view === "editor" && (
            <Editor {...{ data, save, busy }} {...modal} done={detail} />
          )}
          {selected && (
            <>
              {modal.view === "detail" && (
                <Details
                  doc={selected}
                  data={data}
                  busy={busy}
                  open={open}
                  download={() =>
                    work(async () => {
                      const pdf = await import("./pdf");
                      await pdf.download(selected, payments);
                    })
                  }
                />
              )}
              {modal.view === "pay" && (
                <PayForm
                  doc={selected}
                  {...{ save, busy, data }}
                  done={() => detail(selected.id)}
                />
              )}
              {modal.view === "job" && (
                <>
                  <JobForm
                    doc={selected}
                    {...{ save, busy }}
                    done={() => detail(selected.id)}
                  />
                  <button className="cAdd" onClick={() => detail(selected.id)}>
                    Ver factura
                  </button>
                </>
              )}
              {modal.view === "convert" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    save(
                      {
                        action: "convert",
                        token: crypto.randomUUID(),
                        id: selected.id,
                        due: new FormData(e.currentTarget).get("due"),
                      },
                      (n) => detail(Number(n)),
                    );
                  }}
                >
                  <p>
                    Se emitirá una factura para <b>{selected.customer.name}</b>{" "}
                    por <b>{money(selected.total)}</b> con los conceptos y el
                    descuento de {folio(selected)}.
                  </p>
                  <label>
                    Vencimiento opcional
                    <input name="due" type="date" min={today} />
                  </label>
                  <button className="cPrimary" disabled={busy}>
                    <FileCheck2 />
                    Confirmar factura
                  </button>
                </form>
              )}
              {modal.view === "cancel" && (
                <>
                  <p>
                    ¿Anular {folio(selected)} por {money(selected.total)}? El
                    registro quedará en el historial. Esta acción es permanente.
                  </p>
                  <div className="cActions">
                    <button
                      className="cSecondary"
                      onClick={() => detail(selected.id)}
                    >
                      Volver
                    </button>
                    <button
                      className="cDanger"
                      disabled={busy}
                      onClick={() =>
                        save({ action: "cancel", id: selected.id }, () =>
                          detail(selected.id),
                        )
                      }
                    >
                      <TriangleAlert />
                      Confirmar anulación
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </Sheet>
      )}
    </div>
  );
}
type LoadState = "denied" | "login" | "failed";
function Chart({ payments }: { payments: Payment[] }) {
  const months = Array.from({ length: 6 }, (_, i) => {
    const [y, m] = day().split("-").map(Number);
    const date = new Date(Date.UTC(y, m - 6 + i, 1));
    const month = date.toISOString().slice(0, 7);
    return {
      label: date.toLocaleString("es-DO", { month: "short", timeZone: "UTC" }),
      sum: payments.reduce(
        (s, p) => s + (day(p.created).startsWith(month) ? p.amount : 0),
        0,
      ),
    };
  });
  const max = Math.max(1, ...months.map((m) => m.sum));
  return (
    <section className="cCard">
      <div className="cCardTitle">
        <h2>Cobros</h2>
        <small>Últimos 6 meses</small>
      </div>
      <div className="cChart">
        {months.map((m) => (
          <div key={m.label} title={money(m.sum)}>
            <small>
              {m.sum
                ? new Intl.NumberFormat("es-DO", {
                    notation: "compact",
                  }).format(m.sum / 100)
                : "0"}
            </small>
            <span style={{ height: Math.max(2, (95 * m.sum) / max) }} />
            <b>{m.label}</b>
          </div>
        ))}
      </div>
    </section>
  );
}
function Details({
  doc: d,
  data,
  open,
  download,
  busy,
}: {
  doc: Doc;
  data: Data;
  open: (m: Modal) => void;
  download: () => void;
  busy: boolean;
}) {
  const paid = collected(d, data.payments),
    invoice = d.kind === "invoice",
    linked = data.docs.find((x) => x.source === d.id),
    owner = data.role === "Propietario";
  return (
    <>
      <div className="cCardTitle">
        <b>
          {invoice ? "Factura" : "Cotización"} · {date(d.created)}
        </b>
        <Badge value={status(d, data)} />
      </div>
      <div className="cCustomer">
        <button onClick={() => open({ view: "profile", id: d.clientId })}>
          {d.customer.name}
          <ArrowUpRight />
        </button>
        <p>
          {d.customer.phone} {d.customer.email} <br />
          {d.customer.address}
        </p>
      </div>
      {d.due && <small>Vencimiento · {date(d.due)}</small>}
      {d.items.map((item, i) => (
        <div className="cConcept" key={i}>
          <span>
            {item.label}
            <small>
              {item.quantity} × {money(item.price)}
            </small>
          </span>
          <b>{money(item.quantity * item.price)}</b>
        </div>
      ))}
      <div className="cTotal">
        <span>
          Subtotal <b>{money(subtotal(d.items))}</b>
        </span>
        {d.discount > 0 && (
          <span>
            Descuento <b>{money(d.discount)}</b>
          </span>
        )}
        <span>
          Total <strong>{money(d.total)}</strong>
        </span>
        {invoice && !d.canceled && (
          <>
            <span>
              Pagado <b>{money(paid)}</b>
            </span>
            <span>
              Saldo pendiente <strong>{money(d.total - paid)}</strong>
            </span>
          </>
        )}
      </div>
      {d.notes && <p>{d.notes}</p>}
      <div className="cActions">
        {invoice && !d.canceled && paid < d.total && owner && (
          <button
            className="cPrimary"
            onClick={() => open({ view: "pay", id: d.id })}
          >
            <Wallet />
            Registrar abono
          </button>
        )}
        {!invoice && !d.canceled && !linked && (
          <button
            className="cPrimary"
            onClick={() => open({ view: "convert", id: d.id })}
          >
            Convertir en factura
          </button>
        )}
        {linked && (
          <button
            className="cPrimary"
            onClick={() => open({ view: "detail", id: linked.id })}
          >
            Ver {folio(linked)}
          </button>
        )}
        <button className="cSecondary" disabled={busy} onClick={download}>
          <Download />
          Descargar PDF
        </button>
        {invoice && !d.canceled && (
          <button
            className="cSecondary"
            onClick={() => open({ view: "job", id: d.id })}
          >
            <CalendarDays />
            Instalación
          </button>
        )}
      </div>
      <small>Documento interno sin valor fiscal.</small>
      {invoice && !d.canceled && (
        <div className="cConcept">
          <span>
            Instalación
            <small>
              {d.scheduled && date(d.scheduled)} {d.location}
            </small>
          </span>
          <Badge value={d.job} />
        </div>
      )}
      {paid > 0 && (
        <>
          <h3>Historial de abonos</h3>
          {data.payments
            .filter((p) => p.invoice === d.id)
            .map((p) => (
              <div className="cConcept" key={p.id}>
                <span>
                  {p.method}
                  <small>
                    {date(p.created)} · {p.reference}
                  </small>
                </span>
                <b>{money(p.amount)}</b>
              </div>
            ))}
        </>
      )}
      {!d.canceled && !paid && !linked && owner && (
        <button
          className="cDanger"
          onClick={() => open({ view: "cancel", id: d.id })}
        >
          Anular documento
        </button>
      )}
    </>
  );
}
