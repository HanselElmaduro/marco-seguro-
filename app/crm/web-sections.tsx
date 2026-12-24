import type { Catalog } from "../data";
import { comparisonPairs, info, miniatures, slides } from "../web-content";
export const sections = [
  "Trabajos",
  "Portada",
  "Servicios",
  "Antes y después",
  "Marca y contacto",
] as const;
export function WebSections({
  catalog,
  section,
}: {
  catalog: Catalog;
  section: (typeof sections)[number];
}) {
  if (section === "Servicios")
    return (
      <>
        <div className="cActions">
          <a className="cSecondary" href="/admin?tab=services">
            Administrar servicios
          </a>
        </div>
        <div className="msAlbumGrid">
          {catalog.services.map((s) => (
            <section className="cCard msAlbum" key={s.id}>
              <div className="msCover">
                {s.video ? (
                  <video controls playsInline preload="metadata" src={s.src} />
                ) : (
                  <img loading="lazy" src={s.src} alt="" />
                )}
              </div>
              <div>
                <h2>{s.name}</h2>
                <p>{s.description}</p>
              </div>
              <div className="cActions">
                <a
                  className="cSecondary"
                  href={"/admin?tab=services&edit=" + encodeURIComponent(s.id)}
                >
                  Editar servicio
                </a>
              </div>
            </section>
          ))}
        </div>
      </>
    );
  if (section === "Antes y después")
    return (
      <>
        <div className="cActions">
          <a className="cSecondary" href="/admin?tab=projects">
            Administrar proyectos
          </a>
        </div>
        <div className="msAlbumGrid">
          {comparisonPairs(catalog.projects).map((pair, i) => (
            <section className="cCard msAlbum" key={i}>
              <div className="msPair">
                {[pair.before, pair.src].map((src, j) => (
                  <figure key={j}>
                    <img loading="lazy" src={src} alt={pair.name} />
                    <figcaption>{j ? "Después" : "Antes"}</figcaption>
                  </figure>
                ))}
              </div>
              <div>
                <small>
                  {"id" in pair ? "Proyecto realizado" : "Ejemplo ilustrativo"}
                </small>
                <h2>{pair.name}</h2>
                {"id" in pair && (
                  <a
                    className="cSecondary"
                    href={
                      "/admin?tab=projects&edit=" + encodeURIComponent(pair.id)
                    }
                  >
                    Editar proyecto
                  </a>
                )}
              </div>
            </section>
          ))}
        </div>
      </>
    );
  if (section === "Portada")
    return (
      <>
        <h2>Carrusel de inicio</h2>
        <div className="msAlbumGrid">
          {slides.map(([src, title], i) => (
            <section className="cCard msAlbum" key={src}>
              <div className="msCover">
                <img src={"/img/" + src + ".webp"} alt={title} />
              </div>
              <div>
                <small>Imagen {i + 1}</small>
                <h2>{title}</h2>
              </div>
            </section>
          ))}
        </div>
        <section className="cCard msAbout">
          <img loading="lazy" src="/img/transporte.webp" alt="Marco Seguro" />
          <div>
            <h2>Nosotros</h2>
            <p>{info.about}</p>
          </div>
        </section>
      </>
    );
  const brands = catalog.brands?.length ? catalog.brands : undefined;
  return (
    <>
      <div className="msAlbumGrid">
        <section className="cCard">
          <h2>Identidad de Marco Seguro</h2>
          <div className="msLogos">
            {[
              ["/iconos/marca.webp", "Marca"],
              ["/img/sello.webp", "Sello"],
              ["/iconos/cotizar.webp", "Cotizar"],
            ].map(([src, label]) => (
              <img key={src} alt={label} src={src} />
            ))}
          </div>
        </section>
        <section className="cCard">
          <h2>Contacto</h2>
          <p>{info.phone}</p>
          <p>{info.area}</p>
          <p>{info.hours}</p>
          <p>{catalog.instagram || "Instagram sin configurar"}</p>
          <a className="cSecondary" href="/admin?tab=social">
            Configurar Instagram
          </a>
        </section>
      </div>
      <section className="cCard">
        <h2>Barra animada de {brands ? "marcas" : "servicios"}</h2>
        <div className="msLogos">
          {(brands || catalog.services).map((s) => {
            const key = miniatures.has(s.id) ? s.id : s.category;
            const src = brands
              ? s.src
              : miniatures.has(key)
                ? "/iconos/" + key + ".webp"
                : s.video
                  ? null
                  : s.src;
            return (
              <figure key={s.id}>
                {src && <img loading="lazy" alt="" src={src} />}
                <figcaption>{s.name}</figcaption>
              </figure>
            );
          })}
        </div>
        <a className="cSecondary" href="/admin?tab=brands">
          Administrar logos
        </a>
      </section>
    </>
  );
}
