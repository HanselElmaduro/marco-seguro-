"use client";
import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Check,
  ChevronLeft,
  ChevronRight,
  Images,
  Play,
  Plus,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { type Item, wa } from "./data";
import { fromCatalog, type Album, type Shot } from "./works";

type Props = {
  projects: Item[];
  services: Item[];
  home: boolean;
  cart: string[];
  toggle: (id: string) => void;
};
type View = { album: Album; shot: Shot };
function Preview({ shot }: { shot: Shot }) {
  return shot.video && !shot.thumb ? (
    <video muted playsInline preload="metadata" src={shot.src + "#t=0.1"} />
  ) : (
    <img src={shot.thumb || shot.src} alt="" loading="lazy" decoding="async" />
  );
}

function Viewer({
  views,
  start,
  close,
  services,
  cart,
  toggle,
}: { views: View[]; start: number; close: () => void } & Pick<
  Props,
  "services" | "cart" | "toggle"
>) {
  const modal = useRef<HTMLDialogElement>(null);
  const active = useRef<HTMLButtonElement>(null);
  const touch = useRef([0, 0]);
  const [index, set] = useState(start);
  const { album, shot } = views[index];
  const service = services.find((s) => s.id === album.category);
  const many = views.length > 1;
  const title = shot.caption || album.title;
  function move(direction: number) {
    set((i) => (i + direction + views.length) % views.length);
  }
  useEffect(() => {
    const d = modal.current!;
    const prev = document.body.style.overflow;
    const opener = document.activeElement;
    d.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
      d.close();
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    active.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [index]);
  return (
    <dialog
      className="workViewer"
      ref={modal}
      aria-labelledby="workTitle"
      onCancel={close}
      onClick={(e) => {
        if (e.target === modal.current) close();
      }}
      onKeyDown={(e) => {
        if (e.target instanceof HTMLVideoElement || !many) return;
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          move(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
    >
      <div className="workBody">
        <button
          className="round workClose"
          aria-label="Cerrar galería"
          onClick={close}
        >
          <X />
        </button>
        <div
          className="workStage"
          onTouchStart={(e) => {
            touch.current = [e.touches[0].clientX, e.touches[0].clientY];
          }}
          onTouchEnd={(e) => {
            if (shot.video || !many || e.touches.length) return;
            const dx = e.changedTouches[0].clientX - touch.current[0];
            const dy = e.changedTouches[0].clientY - touch.current[1];
            if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5)
              move(dx < 0 ? 1 : -1);
          }}
        >
          {shot.video ? (
            <video
              key={shot.src}
              aria-label={title}
              poster={shot.thumb}
              src={shot.src}
              controls
              playsInline
              autoPlay
              preload="metadata"
            />
          ) : (
            <img
              key={shot.src}
              src={shot.src}
              alt={title + " · " + (index + 1)}
            />
          )}
          {many && (
            <>
              <button
                className="round workPrev"
                aria-label="Anterior"
                onClick={() => move(-1)}
              >
                <ChevronLeft />
              </button>
              <button
                className="round workNext"
                aria-label="Siguiente"
                onClick={() => move(1)}
              >
                <ChevronRight />
              </button>
            </>
          )}
        </div>
        <div className="workInfo">
          <div className="workMeta" aria-live="polite">
            <span>{service?.name || "Proyecto"}</span>
            {many && (
              <span>
                {index + 1} / {views.length}
              </span>
            )}
          </div>
          <h2 id="workTitle">{title}</h2>
          <p>{album.description}</p>
          {many && (
            <div className="workStrip">
              {views.map(({ shot: s, album: a }, i) => (
                <button
                  key={i}
                  ref={i === index ? active : null}
                  aria-current={i === index}
                  aria-label={
                    (s.video ? "Video " : "Foto ") +
                    (i + 1) +
                    " · " +
                    (s.caption || a.title)
                  }
                  onClick={() => set(i)}
                >
                  <Preview shot={s} />
                  {s.video && <Play size={17} fill="currentColor" />}
                </button>
              ))}
            </div>
          )}
          <div className="workButtons">
            {service && !cart.includes(service.id) ? (
              <button className="btn" onClick={() => toggle(service.id)}>
                <Plus />
                Agregar a cotización
              </button>
            ) : (
              <a className="btn" href="/cotizacion">
                {service && <Check />}
                {service ? "Ver mi cotización" : "Cotización gratis"}
              </a>
            )}
            <a
              className="textLink"
              target="_blank"
              rel="noreferrer"
              href={wa(
                "Hola, Marco Seguro. Me interesa un trabajo como «" +
                  title +
                  "». ¿Me pueden orientar?",
              )}
            >
              Consultar por WhatsApp
            </a>
          </div>
        </div>
      </div>
    </dialog>
  );
}

export default function Portfolio({
  projects,
  home,
  services,
  cart,
  toggle,
}: Props) {
  const [filter, choose] = useState("Todos");
  const [category, select] = useState("");
  const [viewer, open] = useState<{ views: View[]; start: number } | null>(
    null,
  );
  const [limit, expand] = useState(9);
  const [published, publish] = useState<Album[] | null>(null);
  useEffect(() => {
    let live = true;
    const refresh = () =>
      fetch("/api/galeria", { cache: "no-store" })
        .then(async (r) => {
          if (!r.ok) throw Error();
          const payload = (await r.json()) as { albums: Album[] };
          if (live && Array.isArray(payload.albums)) publish(payload.albums);
        })
        .catch(() => {
          if (live) publish((old) => old ?? []);
        });
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      live = false;
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const albums = published ? [...published, ...projects.map(fromCatalog)] : [];
  const matching = albums.filter((a) => !category || a.category === category);
  const videos = matching.flatMap((album) =>
    album.shots.filter((s) => s.video).map((shot) => ({ shot, album })),
  );
  const rows =
    filter === "Videos"
      ? videos.map(({ album, shot }) => ({ ...album, shots: [shot] }))
      : filter === "Fotos"
        ? matching
            .map((a) => ({ ...a, shots: a.shots.filter((s) => !s.video) }))
            .filter((a) => a.shots.length)
        : matching;
  return (
    <section
      className={"section wrap portfolio" + (home ? " workHome" : "")}
      aria-labelledby="portfolio-title"
      id="trabajos"
    >
      <div className="sectionHead">
        <div>
          <div className="kicker">Portafolio</div>
          {home ? (
            <h2 id="portfolio-title">
              Trabajos <em>realizados</em>
            </h2>
          ) : (
            <h1 id="portfolio-title">
              Trabajos <em>realizados</em>
            </h1>
          )}
        </div>
        {home ? (
          <a href="/proyectos" className="textLink">
            Ver todos los trabajos
          </a>
        ) : (
          <a href="#antes-despues" className="textLink">
            Antes y después
          </a>
        )}
      </div>
      {!home && (
        <div className="workFilters">
          <div role="group" aria-label="Tipo de contenido">
            {["Todos", "Fotos", "Videos"].map((type) => (
              <button
                key={type}
                aria-pressed={type === filter}
                onClick={() => {
                  choose(type);
                  expand(9);
                }}
              >
                {type}
                {type === "Videos" && (
                  <span aria-hidden="true">{videos.length}</span>
                )}
              </button>
            ))}
          </div>
          <label>
            <SlidersHorizontal size={16} />
            <select
              aria-label="Filtrar por servicio"
              value={category}
              onChange={(e) => {
                select(e.target.value);
                expand(9);
              }}
            >
              <option value="">Todos los servicios</option>
              {services
                .filter((s) => albums.some((a) => a.category === s.id))
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
            </select>
            <ChevronDown aria-hidden="true" size={15} />
          </label>
        </div>
      )}
      <div className="workGrid">
        {rows.slice(0, home ? 4 : limit).map((album, i) => {
          const first = album.shots[0];
          const title =
            first.caption && filter === "Videos" ? first.caption : album.title;
          const photos = album.shots.filter((s) => !s.video).length;
          const clips = album.shots.length - photos;
          return (
            <button
              key={first.src + i}
              className="workTile"
              aria-haspopup="dialog"
              aria-label={"Abrir " + title}
              onClick={() =>
                open(
                  filter === "Videos"
                    ? { views: videos, start: i }
                    : {
                        views: album.shots.map((shot) => ({ album, shot })),
                        start: 0,
                      },
                )
              }
            >
              <span className="workCover">
                <Preview shot={first} />
                <span className="workCount">
                  {!!photos && (
                    <>
                      <Images size={15} />
                      {photos}
                    </>
                  )}
                  {!!clips && (
                    <>
                      <Play size={13} fill="currentColor" />
                      {!photos && first.duration ? first.duration : clips}
                    </>
                  )}
                </span>
                {first.video && (
                  <span className="workPlay">
                    <Play fill="currentColor" size={21} />
                  </span>
                )}
              </span>
              <span className="workLabel">{title}</span>
            </button>
          );
        })}
      </div>
      {published === null && (
        <div className="workMore" role="status">
          Cargando trabajos…
        </div>
      )}
      {published !== null && !rows.length && (
        <div className="workMore" role="status">
          <p>No hay {filter.toLowerCase()} para este servicio.</p>
          <button
            className="textLink"
            onClick={() => {
              select("");
              choose("Todos");
            }}
          >
            Ver todos los trabajos
          </button>
        </div>
      )}
      {!home && rows.length > limit && (
        <div className="workMore">
          <button className="btn outline" onClick={() => expand(limit + 9)}>
            <Plus />
            Ver más trabajos
          </button>
        </div>
      )}
      {viewer && (
        <Viewer
          {...viewer}
          {...{ services, cart, toggle }}
          close={() => open(null)}
        />
      )}
    </section>
  );
}
