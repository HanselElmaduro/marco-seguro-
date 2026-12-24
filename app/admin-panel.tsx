"use client";
import { useEffect, useState, type FormEvent } from "react";
import { states, type Catalog, type Order, type Item } from "./data";
import { Pencil, Trash2, Plus } from "lucide-react";
import { uploadMedia } from "./upload";
const headers = { "X-Marco": "1" };
async function request(url: string, method = "GET", data?: unknown) {
  const path = "/api/" + url;
  const r =
    data instanceof File
      ? await uploadMedia(path, data)
      : await fetch(path, {
          method,
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
  if (!r.ok)
    throw Error(
      "No se pudo completar la operación. Revisa los datos y vuelve a intentarlo.",
    );
  return r.json() as Promise<any>;
}
export default function Admin({ initial }: { initial: Catalog }) {
  const [catalog, update] = useState(initial);
  const [tab, set] = useState<
      "orders" | "services" | "projects" | "brands" | "social"
    >("orders"),
    [orders, list] = useState<Order[]>([]),
    [edit, open] = useState<Item | null>(null),
    [busy, run] = useState(false),
    [note, say] = useState("");
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const section = params.get("tab");
    if (
      section === "services" ||
      section === "projects" ||
      section === "brands" ||
      section === "social"
    ) {
      set(section);
      if (section !== "social") {
        const record = initial[section]?.find(
          (item) => item.id === params.get("edit"),
        );
        if (record) open(record);
      }
    }
    request("pedidos")
      .then(list)
      .catch((e) => say(e.message));
  }, []);
  async function work(fn: () => Promise<void>) {
    if (busy) return;
    run(true);
    say("");
    try {
      await fn();
      say("Cambios guardados.");
    } catch (e: any) {
      say(e.message);
    } finally {
      run(false);
    }
  }
  async function save(items: Item[]) {
    update(await request("catalogo", "PUT", { ...catalog, [tab]: items }));
    open(null);
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (tab === "orders" || tab === "social" || !edit) return;
    const f = new FormData(e.currentTarget);
    work(async () => {
      const id = edit.id || crypto.randomUUID();
      const item = {
        ...edit,
        id,
        name: String(f.get("name")),
        description: String(f.get("description") || f.get("name")),
        category: String(f.get("category") || id),
      };
      const file = f.get("media") as File;
      const before = f.get("before") as File | null;
      if (f.has("removeBefore")) delete item.before;
      if (
        before?.size &&
        (!before.type.startsWith("image/") || before.size > 25 * 1024 * 1024)
      )
        throw Error("Elige una foto de hasta 25 MB para el antes.");
      if (
        (before?.size || item.before) &&
        (file.size ? file.type.startsWith("video") : item.video)
      )
        throw Error(
          "Para comparar el antes y el después, selecciona dos fotos.",
        );
      if (tab !== "projects" && file.size && !file.type.startsWith("image/"))
        throw Error("Selecciona una imagen.");
      if (before?.size)
        item.before = (await request("archivos", "POST", before)).src;
      if (file.size) {
        if (file.size > 25 * 1024 * 1024)
          throw Error("El archivo supera los 25 MB.");
        Object.assign(item, await request("archivos", "POST", file));
      }
      if (!item.src) throw Error("Selecciona un archivo.");
      await save(
        edit.id
          ? (catalog[tab] || []).map((s) => (s.id === id ? item : s))
          : [item, ...(catalog[tab] || [])],
      );
    });
  }
  return (
    <section className="wrap section admin">
      <div className="kicker">Administración</div>
      <h2>
        Marco <em>Seguro</em>
      </h2>
      <a href="/crm?web=1" className="btn">
        Volver a contenido web
      </a>
      <div className="filters">
        {(["orders", "services", "projects", "brands", "social"] as const).map(
          (t, i) => (
            <button
              key={t}
              disabled={busy}
              aria-pressed={tab === t}
              onClick={() => {
                set(t);
                open(null);
                say("");
              }}
            >
              {["Solicitudes", "Servicios", "Proyectos", "Logos", "Redes"][i]}
            </button>
          ),
        )}
      </div>
      {note && <p role="status">{note}</p>}
      {tab === "orders" ? (
        <>
          {!orders.length && <p>Aún no hay solicitudes.</p>}
          {orders.map((o) => (
            <div className="record" key={o.id}>
              <div>
                <small>
                  {new Date(o.date).toLocaleDateString("es-DO")} ·{" "}
                  {o.id.slice(0, 8)}
                </small>
                <h3>{o.name}</h3>
                <a href={"tel:" + o.phone}>{o.phone}</a>
                <p>{o.details}</p>
                <a
                  className="textLink"
                  href={"/crm?solicitud=" + encodeURIComponent(o.id)}
                >
                  Ver en CRM
                </a>
              </div>
              <select
                aria-label={"Estado de solicitud de " + o.name}
                value={o.status}
                disabled={busy}
                onChange={(e) => {
                  const status = e.target.value;
                  work(async () => {
                    await request("pedidos", "PATCH", { id: o.id, status });
                    list(
                      orders.map((a) => (a.id === o.id ? { ...a, status } : a)),
                    );
                  });
                }}
              >
                {states.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
          ))}
        </>
      ) : tab === "social" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const value = String(
              new FormData(e.currentTarget).get("instagram") || "",
            ).trim();
            const handle = value
              .replace(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i, "")
              .split(/[?#]/)[0]
              .replace(/^@/, "")
              .replace(/\/$/, "");
            work(async () => {
              if (
                value &&
                (!/^[a-zA-Z0-9._]{1,30}$/.test(handle) ||
                  /^\.|\.$|\.\./.test(handle))
              )
                throw Error(
                  "Escribe el usuario de Instagram o el enlace del perfil.",
                );
              update(
                await request("catalogo", "PUT", {
                  ...catalog,
                  instagram: handle || undefined,
                }),
              );
            });
          }}
        >
          <h3>Instagram de Marco Seguro</h3>
          <label>
            Usuario o enlace del perfil
            <input
              name="instagram"
              defaultValue={catalog.instagram || ""}
              placeholder="@usuario"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={300}
            />
          </label>
          <small>
            Si dejas el campo vacío, el ícono permitirá compartir la página por
            Instagram.
          </small>
          <button disabled={busy} className="btn">
            {busy ? "Guardando…" : "Guardar"}
          </button>
        </form>
      ) : edit ? (
        <form onSubmit={submit}>
          <h3>
            {edit.id ? "Editar" : "Agregar"}{" "}
            {tab === "brands"
              ? "logo"
              : tab === "services"
                ? "servicio"
                : "proyecto"}
          </h3>
          <label>
            Nombre
            <input
              required
              name="name"
              maxLength={90}
              defaultValue={edit.name}
            />
          </label>
          {tab === "projects" && (
            <label>
              Servicio
              <select name="category" defaultValue={edit.category}>
                {catalog.services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {tab !== "brands" && (
            <label>
              Descripción
              <textarea
                name="description"
                required
                maxLength={600}
                defaultValue={edit.description}
              />
            </label>
          )}
          <label>
            {tab === "projects" ? "Foto del resultado o video" : "Imagen"}{" "}
            {edit.id ? "(opcional)" : ""} · Máximo 25 MB
            <input
              name="media"
              required={!edit.src}
              type="file"
              accept={
                "image/png,image/jpeg,image/webp" +
                (tab === "projects" ? ",video/mp4,video/webm" : "")
              }
            />
          </label>
          {tab === "projects" && (
            <>
              <label>
                Foto del antes (opcional)
                <input
                  type="file"
                  name="before"
                  accept="image/png,image/webp,image/jpeg"
                />
              </label>
              <small>
                Utiliza dos fotos desde el mismo ángulo. Se mostrarán en «Antes
                y después».
              </small>
              {edit.before && (
                <label className="removeBefore">
                  <input type="checkbox" name="removeBefore" />
                  Quitar foto del antes
                </label>
              )}
            </>
          )}
          <button className="btn" disabled={busy}>
            {busy ? "Guardando…" : "Guardar"}
          </button>
          <button
            type="button"
            className="textLink"
            disabled={busy}
            onClick={() => open(null)}
          >
            Cancelar
          </button>
        </form>
      ) : (
        <>
          <button
            className="btn"
            onClick={() =>
              open({
                id: "",
                name: "",
                description: "",
                category: catalog.services[0].id,
                src: "",
              })
            }
          >
            <Plus />
            Agregar{" "}
            {tab === "brands"
              ? "logo"
              : tab === "services"
                ? "servicio"
                : "proyecto"}
          </button>
          {tab === "brands" && (
            <p>
              Los logos aparecerán en la franja del inicio. Sin logos, se
              mostrarán los servicios.
            </p>
          )}
          {(catalog[tab] || []).map((s) => (
            <div className="record" key={s.id}>
              {s.video ? (
                <video src={s.src} controls />
              ) : (
                <img src={s.src} alt="" />
              )}
              <strong>
                {s.name}
                {s.before && " · Antes y después"}
              </strong>
              <button
                disabled={busy}
                aria-label={"Editar " + s.name}
                onClick={() => open(s)}
              >
                <Pencil />
              </button>
              <button
                aria-label={"Eliminar " + s.name}
                disabled={busy}
                onClick={() => {
                  if (
                    tab === "services" &&
                    (catalog.services.length === 1 ||
                      catalog.projects.some((p) => p.category === s.id))
                  ) {
                    say(
                      "Mantén al menos un servicio y reasigna sus proyectos antes de eliminarlo.",
                    );
                    return;
                  }
                  if (confirm("¿Quitar «" + s.name + "» de la web?"))
                    work(() =>
                      save((catalog[tab] || []).filter((i) => i.id !== s.id)),
                    );
                }}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
