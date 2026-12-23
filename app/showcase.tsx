"use client";
import {
  useEffect,
  useState,
  useRef,
  type CSSProperties,
  type MouseEvent,
} from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeftRight,
  MapPin,
  Pause,
  Play,
  PanelsLeftRight,
} from "lucide-react";
import type { Item, Catalog } from "./data";

const slides = [
  ["terraza", "Puertas corredizas de cristal al atardecer"],
  ["servicio2", "Vestidor de madera con iluminación integrada"],
  ["servicio1", "Ventana de aluminio con vista al jardín"],
];
export function useReveal(page: string, catalog: Catalog) {
  useEffect(() => {
    if (
      !("IntersectionObserver" in window) ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            entry.target.classList.add("shown");
            observer.unobserve(entry.target);
          }
      },
      { threshold: 0, rootMargin: "0px 0px 24px 0px" },
    );
    const nodes = document.querySelectorAll<HTMLElement>(
      ".cards article:not(.shown),.compareSection:not(.shown),.feature:not(.shown)",
    );
    nodes.forEach((el, i) => {
      el.style.setProperty(
        "--delay",
        (el.tagName === "ARTICLE" ? (i % 4) * 65 : 0) + "ms",
      );
      if (el.getBoundingClientRect().top < window.innerHeight - 40) {
        el.classList.add("shown");
        return;
      }
      el.classList.add("reveal");
      observer.observe(el);
    });
    return () => observer.disconnect();
  }, [page, catalog]);
}
function NumberUp({ target }: { target: number }) {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = el.current!;
    node.textContent = String(target);
    if (
      !("IntersectionObserver" in window) ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    let raf = 0;
    const watch = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        watch.disconnect();
        const start = performance.now();
        function tick(now: number) {
          const t = Math.max(0, Math.min(1, (now - start) / 1150));
          node.textContent = String(Math.round(target * (1 - (1 - t) ** 3)));
          if (t < 1) raf = requestAnimationFrame(tick);
        }
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.5 },
    );
    watch.observe(node);
    return () => {
      watch.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [target]);
  return (
    <span aria-hidden ref={el}>
      {target}
    </span>
  );
}
const comparisonId = "antes-despues";

function jumpToComparison(event: MouseEvent<HTMLAnchorElement>) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey
  )
    return;

  const section = document.getElementById(comparisonId);
  if (!section) return;
  event.preventDefault();
  const hash = "#" + comparisonId;
  if (location.hash !== hash) history.pushState(history.state, "", hash);

  section.classList.add("shown");
  section.focus({ preventScroll: true });
  const start = window.scrollY;
  // CSS controls smooth scrolling and respects reduced motion.
  section.scrollIntoView({ block: "start", behavior: "auto" });

  // Some embedded browsers cancel a smooth scroll before it starts.
  window.setTimeout(() => {
    if (
      document.activeElement === section &&
      window.scrollY === start &&
      section.getBoundingClientRect().top > window.innerHeight / 2
    ) {
      section.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, 250);
}

export function Hero({ count }: { count: number }) {
  const [slide, set] = useState(0);
  const start = useRef([0, 0]);
  function move(step: number) {
    set((i) => (i + step + slides.length) % slides.length);
  }
  return (
    <section className="intro">
      <div className="wrap introGrid">
        <div className="introCopy">
          <div className="location">
            <MapPin size={16} />
            Bayaguana, República Dominicana
          </div>
          <h1>
            Transformamos
            <br />
            tus <em>espacios</em>
          </h1>
          <p>
            Puertas, ventanas, clósets y plafones a medida, con instalación y
            garantía.
          </p>
          <div className="actions">
            <a className="btn" href="/cotizacion">
              <img
                className="quoteIcon"
                src="/iconos/cotizar.webp"
                width="24"
                height="24"
                alt=""
              />
              Cotización gratis
            </a>
            <a
              className="btn outline"
              href={"#" + comparisonId}
              onClick={jumpToComparison}
            >
              <PanelsLeftRight />
              Antes y después
            </a>
          </div>
        </div>
        <div
          className="frame"
          role="region"
          aria-label="Ideas para tu hogar"
          onTouchStart={(e) => {
            start.current = [e.touches[0].clientX, e.touches[0].clientY];
          }}
          onTouchEnd={(e) => {
            const dx = start.current[0] - e.changedTouches[0].clientX;
            if (
              Math.abs(dx) > 45 &&
              Math.abs(dx) >
                Math.abs(start.current[1] - e.changedTouches[0].clientY)
            )
              move(Math.sign(dx));
          }}
        >
          <div className="photograph">
            <img
              key={slide}
              className="cover"
              srcSet={
                slide === 0
                  ? "/thumb/terraza.webp 860w, /img/terraza.webp 1672w"
                  : undefined
              }
              sizes="(max-width: 720px) 90vw, (max-width: 1320px) 43vw, 562px"
              fetchPriority="high"
              alt={slides[slide][1]}
              src={"/img/" + slides[slide][0] + ".webp"}
            />
            <div className="slideTools">
              <div className="positions">
                {slides.map((s, i) => (
                  <button
                    key={s[0]}
                    aria-label={s[1]}
                    aria-pressed={i === slide}
                    onClick={() => set(i)}
                  />
                ))}
              </div>
              <button
                className="round"
                aria-label="Imagen anterior"
                onClick={() => move(-1)}
              >
                <ChevronLeft />
              </button>
              <button
                className="round"
                aria-label="Imagen siguiente"
                onClick={() => move(1)}
              >
                <ChevronRight />
              </button>
            </div>
          </div>
        </div>
        <div className="figures">
          {[
            { value: 80, suffix: "+", label: "Proyectos entregados" },
            { value: count, suffix: "", label: "Servicios" },
            { value: 100, suffix: "%", label: "Con garantía" },
          ].map(({ value, suffix, label }) => (
            <div key={label}>
              <strong aria-label={value + suffix}>
                <NumberUp target={value} />
                {suffix}
              </strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
const miniatures = new Set([
  "puertas",
  "ventanas",
  "closets",
  "plafones",
  "paredes",
  "remodelaciones",
  "acabados",
  "reparaciones",
]);
export function Ribbon({
  catalog,
  onSelect,
}: {
  catalog: Catalog;
  onSelect: (s: Item) => void;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const [paused, pause] = useState(false);
  const [moving, setMoving] = useState(false);
  const hasBrands = !!catalog.brands?.length;
  const list = hasBrands ? catalog.brands! : catalog.services;
  useEffect(() => {
    const box = rail.current!;
    const pref = matchMedia("(prefers-reduced-motion: reduce)");
    let id = 0,
      prev = 0,
      x = 0,
      width = 0;
    const reset = () => {
      cancelAnimationFrame(id);
      width = box.firstElementChild!.getBoundingClientRect().width;
      const loop = !pref.matches && width > box.clientWidth + 1;
      setMoving(loop);
      if (!loop || paused) return;
      prev = 0;
      x = box.scrollLeft;
      id = requestAnimationFrame(advance);
    };
    function advance(t: number) {
      if (!box.matches(":hover,:focus-within") && !document.hidden && visible) {
        x = (x + Math.min(50, t - (prev || t)) * 0.023) % width;
        box.scrollLeft = x;
      } else x = box.scrollLeft;
      prev = t;
      id = requestAnimationFrame(advance);
    }
    let visible = true;
    const inView = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    inView.observe(box);
    const ro = new ResizeObserver(reset);
    ro.observe(box);
    ro.observe(box.firstElementChild!);
    pref.addEventListener("change", reset);
    return () => {
      inView.disconnect();
      ro.disconnect();
      cancelAnimationFrame(id);
      pref.removeEventListener("change", reset);
    };
  }, [list, paused]);
  return (
    <section
      className={"ribbon " + (hasBrands ? "brandRibbon" : "")}
      aria-label={hasBrands ? "Marcas" : "Servicios"}
    >
      <div className="wrap railWrap">
        <div
          className="rail"
          ref={rail}
          onTouchMove={() => pause(true)}
          onWheel={(e) => {
            if (e.deltaX) pause(true);
          }}
        >
          {(moving ? [0, 1] : [0]).map((k) => (
            <div className="run" key={k} aria-hidden={k === 1 || undefined}>
              {list.map((s) => {
                const key = miniatures.has(s.id) ? s.id : s.category;
                return hasBrands ? (
                  <img src={s.src} key={s.id} alt={s.name} loading="lazy" />
                ) : (
                  <button
                    key={s.id}
                    tabIndex={k ? -1 : 0}
                    onClick={() => onSelect(s)}
                  >
                    {miniatures.has(key) || !s.video ? (
                      <img
                        alt=""
                        width="42"
                        height="42"
                        className="miniature"
                        src={
                          miniatures.has(key)
                            ? "/iconos/" + key + ".webp"
                            : s.src
                        }
                      />
                    ) : null}
                    {s.name}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        {moving && (
          <button
            className="railToggle"
            aria-label={paused ? "Reanudar carrusel" : "Pausar carrusel"}
            onClick={() => pause(!paused)}
          >
            {paused ? <Play /> : <Pause />}
          </button>
        )}
      </div>
    </section>
  );
}
const examples = [
  ["Puertas corredizas", "terraza-antes", "terraza"],
  ["Clóset a medida", "par0", "par1"],
  ["Ventana de aluminio", "par2", "par3"],
  ["Plafón con iluminación", "par4", "par5"],
  ["Mural para televisión", "cambio0", "cambio1"],
].map(([name, before, after]) => ({
  name,
  before: "/img/" + before + ".webp",
  src: "/img/" + after + ".webp",
}));

export function Comparison({ projects }: { projects: Item[] }) {
  const real = projects.filter((p) => p.before && !p.video);
  const pairs = [
    ...real,
    ...examples.slice(0, Math.max(0, examples.length - real.length)),
  ];
  const [index, select] = useState(0);
  const [percent, set] = useState(46);
  const active = index % pairs.length;
  const current = pairs[active];
  const start = Math.max(0, Math.min(active - 2, pairs.length - 5));

  function goTo(i: number) {
    select((i + pairs.length) % pairs.length);
    set(46);
  }

  return (
    <section
      className="compareSection wrap section"
      id={comparisonId}
      tabIndex={-1}
      aria-labelledby="comparison-heading"
    >
      <div className="compareText">
        <div className="kicker">
          {active < real.length ? "Proyecto realizado" : "Ejemplo ilustrativo"}
        </div>
        <h2 id="comparison-heading">
          Antes y <em>después</em>
        </h2>
        <p>Desliza la barra para ver el cambio.</p>
        <div className="pairCaption" aria-live="polite" aria-atomic="true">
          <strong>{current.name}</strong>
          <span>
            {active + 1} / {pairs.length}
          </span>
        </div>
      </div>
      <div
        className="comparison"
        style={{ "--pos": percent + "%" } as CSSProperties}
      >
        <div className="pairPhotos" key={current.src}>
          <img
            loading="lazy"
            src={current.src}
            alt={current.name + " después de la instalación"}
          />
          <img
            className="previous"
            loading="lazy"
            src={current.before}
            alt={current.name + " antes de la instalación"}
          />
        </div>
        {percent > 18 && <span className="compareTag">Antes</span>}
        {percent < 79 && <span className="compareTag after">Después</span>}
        <div className="divider">
          <ChevronsLeftRight />
        </div>
        <input
          aria-label={"Comparar antes y después · " + current.name}
          type="range"
          min="0"
          max="100"
          value={percent}
          aria-valuetext={
            percent + "% antes y " + (100 - percent) + "% después"
          }
          onChange={(e) => set(+e.target.value)}
        />
        <div className="slideTools">
          <div className="positions">
            {pairs.slice(start, start + 5).map((pair, i) => (
              <button
                key={pair.src}
                aria-label={
                  "Ver comparación " + (start + i + 1) + " · " + pair.name
                }
                aria-pressed={active === start + i}
                onClick={() => goTo(start + i)}
              />
            ))}
          </div>
          <button
            className="round"
            aria-label="Comparación anterior"
            onClick={() => goTo(active - 1)}
          >
            <ChevronLeft />
          </button>
          <button
            className="round"
            aria-label="Siguiente comparación"
            onClick={() => goTo(active + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
    </section>
  );
}
