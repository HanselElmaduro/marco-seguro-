"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  Images,
  CloudUpload,
  EyeOff,
  Globe,
  Trash2,
  Star,
  Plus,
  Film,
  ArrowUpRight,
  ChevronLeft,
} from "lucide-react";
import { type Gallery, formats, maxFile, maxShots } from "../gallery";

import { uploadMedia } from "../upload";
type Content = { albums: Gallery[]; services: { id: string; name: string }[] };
async function call(body?: Record<string, unknown> | File, album?: string) {
  const result =
    body instanceof File
      ? await uploadMedia("/api/galeria?album=" + album, body)
      : await fetch(body ? "/api/galeria" : "/api/galeria?gestionar=1", {
          cache: "no-store",
          method: body ? "POST" : "GET",
          headers: { "X-Marco": "1", "Content-Type": "application/json" },
          body: body ? JSON.stringify(body) : undefined,
        });
  if (result.status === 403) {
    location.reload();
    throw Error("Acceso restringido.");
  }
  const json = (await result.json()) as Content & {
    error?: string;
    id: string;
  };
  if (!result.ok)
    throw Error(json.error || "No se pudo actualizar la galería.");
  return json;
}
type Shot = Gallery["shots"][number];
function Thumbnail({
  shot,
  preview = false,
}: {
  shot: Shot;
  preview?: boolean;
}) {
  return shot.video ? (
    <video
      muted={!preview}
      controls={preview}
      playsInline
      preload="metadata"
      src={shot.src + "#t=0.1"}
    />
  ) : (
    <img alt="" loading="lazy" src={shot.src} />
  );
}
function coverInfo(a: Gallery) {
  const photos = a.shots.filter((s) => !s.video).length;
  const videos = a.shots.length - photos;
  return (
    <span className="msCounts">
      <Images />
      {photos}
      <Film />
      {videos}
    </span>
  );
}
export function Publications() {
  const [content, set] = useState<Content | null>(null);
  const [selected, select] = useState("");
  const [working, lock] = useState(false);
  const [notice, say] = useState(""),
    [error, warn] = useState("");
  const [filter, choose] = useState("Todos");
  useEffect(() => {
    call()
      .then(set)
      .catch((e) => warn(e.message));
  }, []);
  const album = content?.albums.find((a) => a.id === selected);
  const list =
    content?.albums.filter(
      (a) => filter === "Todos" || a.published === (filter === "Publicados"),
    ) || [];
  function go(id: string) {
    say("");
    warn("");
    select(id);
  }
  async function run(fn: () => Promise<string>) {
    if (working) return;
    lock(true);
    warn("");
    say("");
    try {
      const message = await fn();
      set(await call());
      say(message);
    } catch (e) {
      warn(e instanceof Error ? e.message : "No se pudo completar el cambio.");
      try {
        set(await call());
      } catch {}
    } finally {
      lock(false);
    }
  }
  function visibility(a: Gallery) {
    return run(async () => {
      await call({ action: "visibility", id: a.id, published: !a.published });
      choose("Todos");
      select("");
      return a.published
        ? "El álbum quedó como borrador."
        : "Publicado en Inicio y en Trabajos realizados.";
    });
  }
  return (
    <>
      <div className="cHeading">
        <div>
          <h1>Galería web</h1>
          <small>Fotos y videos de trabajos realizados</small>
        </div>
        <div className="cActions">
          <a
            className="cSecondary"
            target="_blank"
            rel="noreferrer"
            href="/proyectos"
          >
            Ver galería
            <ArrowUpRight />
          </a>
          {!selected && (
            <button
              className="cPrimary"
              disabled={!content || working}
              onClick={() => go("new")}
            >
              <Plus />
              Nuevo álbum
            </button>
          )}
        </div>
      </div>
      {error && (
        <div role="alert" className="cError">
          {error}
        </div>
      )}
      {notice && (
        <div className="msSuccess" role="status">
          {notice}
        </div>
      )}
      {!content ? (
        <p>{error ? "Intenta recargar la página." : "Cargando galería…"}</p>
      ) : selected && !album?.published ? (
        <AlbumEditor
          key={selected}
          album={album}
          services={content.services}
          back={() => go("")}
          working={working}
          run={run}
          select={select}
          choose={choose}
        />
      ) : (
        <>
          <div className="msTabs">
            {["Todos", "Publicados", "Borradores"].map((f) => (
              <button
                key={f}
                aria-pressed={f === filter}
                onClick={() => choose(f)}
              >
                {f}
              </button>
            ))}
          </div>
          {list.length === 0 ? (
            <section className="cCard msEmpty">
              <Images />
              <h2>
                {filter === "Todos"
                  ? "Publica tu primer álbum"
                  : "Sin álbumes en esta vista"}
              </h2>
              <p>
                Aquí se gestionan los álbumes creados desde el CRM. Los trabajos
                anteriores se conservan en la web.
              </p>
              <button className="cPrimary" onClick={() => go("new")}>
                <CloudUpload />
                Añadir fotos y videos
              </button>
            </section>
          ) : (
            <div className="msAlbumGrid">
              {list.map((a) => (
                <section className="cCard msAlbum" key={a.id}>
                  <div className="msCover">
                    {a.shots[0] ? <Thumbnail shot={a.shots[0]} /> : <Images />}
                    {coverInfo(a)}
                  </div>
                  <div>
                    <small>
                      {content.services.find((s) => s.id === a.category)?.name}
                    </small>
                    <h2>{a.title}</h2>
                    <span
                      className={"cBadge " + (a.published ? "green" : "gold")}
                    >
                      {a.published ? "Publicado" : "Borrador"}
                    </span>
                  </div>
                  <div className="cActions">
                    {a.published ? (
                      <button
                        disabled={working}
                        className="cSecondary"
                        onClick={() => {
                          if (
                            confirm(
                              "¿Retirar este álbum de la web y guardarlo como borrador?",
                            )
                          )
                            visibility(a);
                        }}
                      >
                        <EyeOff />
                        Retirar de la web
                      </button>
                    ) : (
                      <>
                        <button
                          disabled={working}
                          className="cSecondary"
                          onClick={() => go(a.id)}
                        >
                          Editar
                        </button>
                        <button
                          disabled={working || !a.shots.length}
                          className="cPrimary"
                          onClick={() => visibility(a)}
                        >
                          <Globe />
                          Publicar
                        </button>
                      </>
                    )}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

function AlbumEditor({
  album,
  services,
  back,
  working,
  run,
  select,
  choose,
}: {
  album?: Gallery;
  services: Content["services"];
  back: () => void;
  working: boolean;
  run: (fn: () => Promise<string>) => Promise<void>;
  select: (id: string) => void;
  choose: (f: string) => void;
}) {
  const [files, pick] = useState<File[]>([]);
  const [progress, update] = useState("");
  const [warning, error] = useState("");
  const [previews, preview] = useState<Shot[]>([]);
  useEffect(() => {
    const items = files.map((f) => {
      const src = URL.createObjectURL(f);
      return { src, id: src, video: f.type.startsWith("video/") };
    });
    preview(items);
    return () => items.forEach((i) => URL.revokeObjectURL(i.src));
  }, [files]);
  const count = (album?.shots.length || 0) + files.length;
  function add(batch: File[]) {
    error("");
    if (count + batch.length > maxShots) {
      error("Puedes añadir hasta " + maxShots + " archivos por álbum.");
      return;
    }
    const bad = batch.find(
      (f) => !formats.some((m) => m === f.type) || !f.size || f.size > maxFile,
    );
    if (bad) {
      error(
        "Revisa «" +
          bad.name +
          "». Debe ser un formato permitido y pesar hasta 25 MB.",
      );
      return;
    }
    pick([...files, ...batch]);
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const publish =
      (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
      "publish";
    if (publish && !count) {
      error("Selecciona un archivo.");
      return;
    }
    error("");
    await run(async () => {
      const { id } = await call({ action: "save", id: album?.id, ...data });
      let sent = 0;
      try {
        for (const file of files) {
          update("Subiendo " + (sent + 1) + " de " + files.length + "…");
          await call(file, id);
          sent++;
        }
        if (publish) {
          update("Publicando…");
          await call({ action: "visibility", id, published: true });
        }
      } catch (e) {
        select(id);
        throw Error(
          "El álbum quedó en borrador. Se subieron " +
            sent +
            " de " +
            files.length +
            " archivos. " +
            (e instanceof Error ? e.message : "Revisa tu conexión.") +
            " Vuelve a seleccionar los archivos que falten.",
        );
      } finally {
        pick([]);
        update("");
      }
      choose("Todos");
      select("");
      window.scrollTo(0, 0);
      return publish
        ? "Publicado en Inicio y Trabajos realizados."
        : "Borrador guardado. Solo tú puedes verlo.";
    });
  }
  function change(action: "cover" | "remove", file?: string) {
    if (
      action === "remove" &&
      !confirm(
        file
          ? "¿Eliminar este archivo del borrador?"
          : "¿Eliminar este álbum y todos sus archivos de forma permanente?",
      )
    )
      return;
    run(async () => {
      await call({ action, id: album?.id, file });
      if (!file) select("");
      return action === "cover"
        ? "Portada actualizada."
        : "Se eliminó el contenido seleccionado.";
    });
  }
  return (
    <section className="cCard msEditor">
      <div className="cCardTitle">
        <button type="button" disabled={working} onClick={back}>
          <ChevronLeft />
          Mis álbumes
        </button>
        <span className="cBadge gold">Borrador</span>
      </div>
      <form onSubmit={save}>
        <div className="cFields">
          <label>
            Título del trabajo
            <input
              required
              defaultValue={album?.title}
              maxLength={90}
              name="title"
              placeholder="Ej. Ventanas corredizas en Bayaguana"
            />
          </label>
          <label>
            Servicio
            <select
              name="category"
              required
              defaultValue={album?.category || ""}
            >
              <option value="">Elige un servicio</option>
              {services.map((s) => (
                <option value={s.id} key={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Descripción opcional
          <textarea
            name="description"
            defaultValue={album?.description}
            maxLength={600}
            rows={2}
            placeholder="Materiales, acabados y detalles de la instalación"
          />
        </label>
        <label
          className="msDrop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!working) add(Array.from(e.dataTransfer.files));
          }}
        >
          <CloudUpload />
          Seleccionar fotos y videos
          <small>
            JPG, PNG, WebP, MP4 o WebM · 25 MB por archivo · {count}/{maxShots}
          </small>
          <input
            type="file"
            multiple
            disabled={working}
            accept={formats.join(",")}
            onChange={(e) => {
              add(Array.from(e.target.files || []));
              e.target.value = "";
            }}
          />
        </label>
        {warning && (
          <div className="cError" role="alert">
            {warning}
          </div>
        )}
        {!!count && (
          <>
            <small>
              El primer archivo será la portada. Para elegir otra, pulsa la
              estrella.
            </small>
            <div className="msFiles">
              {[...(album?.shots || []), ...previews].map((shot, i) => {
                const local = i - (album?.shots.length || 0);
                return (
                  <div key={shot.id}>
                    <Thumbnail shot={shot} preview />
                    <div>
                      {!i ? (
                        <b>Portada</b>
                      ) : local < 0 || !album?.shots.length ? (
                        <button
                          type="button"
                          disabled={working}
                          title="Usar como portada"
                          aria-label={"Usar como portada " + (i + 1)}
                          onClick={() =>
                            local < 0
                              ? change("cover", shot.id)
                              : pick([
                                  files[local],
                                  ...files.filter((_, j) => j !== local),
                                ])
                          }
                        >
                          <Star />
                        </button>
                      ) : (
                        <small>Nuevo</small>
                      )}
                      <button
                        className="cDanger"
                        type="button"
                        aria-label={"Quitar archivo " + (i + 1)}
                        disabled={working}
                        onClick={() =>
                          local < 0
                            ? change("remove", shot.id)
                            : pick(files.filter((_, j) => j !== local))
                        }
                      >
                        <Trash2 />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
        <small>
          Publica únicamente material autorizado. Los álbumes publicados
          aparecen en la web pública. Guarda un borrador si todavía estás
          revisando los archivos.
        </small>
        {progress && <b role="status">{progress}</b>}
        <div className="cActions">
          <button value="draft" disabled={working} className="cSecondary">
            Guardar borrador
          </button>
          <button
            value="publish"
            disabled={!count || working}
            className="cPrimary"
          >
            <Globe />
            Publicar en la web
          </button>
          {album && (
            <button
              type="button"
              className="cDanger"
              disabled={working}
              onClick={() => change("remove")}
            >
              Eliminar borrador
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
