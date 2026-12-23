export type Item = {
  id: string;
  name: string;
  description: string;
  src: string;
  category: string;
  video?: boolean;
  before?: string;
};
export type Catalog = {
  services: Item[];
  projects: Item[];
  brands?: Item[];
  instagram?: string;
};
export type Order = {
  id: string;
  name: string;
  phone: string;
  date: string;
  details: string;
  status: string;
};
export const initial: Catalog = {
  services: [
    [
      "puertas",
      "Puertas",
      "Puertas principales, interiores, plegables y corredizas. Elige entre aluminio, metal o madera según el espacio y el uso.",
      "servicio0",
    ],
    [
      "ventanas",
      "Ventanas",
      "Ventanas de aluminio fijas, proyectantes y corredizas. Elegimos el tipo de apertura según la luz y la ventilación que necesitas.",
      "servicio1",
    ],
    [
      "closets",
      "Clósets y gaveteros",
      "Distribución a medida con repisas, gavetas, espejos y puertas corredizas para aprovechar cada rincón.",
      "servicio2",
    ],
    [
      "plafones",
      "Plafones",
      "Techos en PVC con opciones de iluminación integrada y terminaciones decorativas para salas, habitaciones y negocios.",
      "servicio3",
    ],
    [
      "paredes",
      "Revestimientos",
      "Paneles decorativos para paredes y centros de entretenimiento. Planificamos las terminaciones y el paso de cables.",
      "mural",
    ],
    [
      "remodelaciones",
      "Remodelaciones",
      "Renovamos interiores y coordinamos la instalación de techos, puertas y revestimientos para tu proyecto.",
      "plafon-trabajo-1",
    ],
    [
      "acabados",
      "Acabados",
      "Pintura, enchapes y cerámica para completar la renovación de tus espacios.",
      "proyecto-11",
    ],
    [
      "reparaciones",
      "Reparaciones",
      "Revisamos puertas, ventanas y plafones para identificar las piezas que requieren ajuste o sustitución.",
      "puerta-principal-1",
    ],
  ].map(([id, name, description, img]) => ({
    id,
    name,
    description,
    src: "/img/" + img + ".webp",
    category: id,
  })),
  projects: [
    [
      "mural",
      "Mural para televisión",
      "paredes",
      "Revestimiento de pared con paneles decorativos y repisa.",
    ],
    [
      "ventana",
      "Ventana de marco negro",
      "ventanas",
      "Ventana corrediza de dos hojas con acabado oscuro.",
    ],
    [
      "plafon-trabajo-1",
      "Plafón de PVC",
      "plafones",
      "Techo blanco brillante con luces empotradas.",
    ],
    [
      "closet-espejo-2",
      "Clóset con espejo",
      "closets",
      "Puertas de espejo enmarcadas en aluminio blanco.",
    ],
    [
      "puerta-principal-1",
      "Puerta plegable",
      "puertas",
      "Apertura tipo acordeón para un espacio reducido.",
    ],
    [
      "proyecto-11",
      "Ventana de dos hojas",
      "ventanas",
      "Marco blanco y cristal en una fachada de color.",
    ],
    [
      "proyecto-16",
      "Puertas de gabinete",
      "puertas",
      "Cierre de dos hojas con tiradores centrales.",
    ],
  ].map(([id, name, category, description]) => ({
    id,
    name,
    category,
    description,
    src: "/img/" + id + ".webp",
  })),
};
export const states = ["Nueva", "En seguimiento", "Cerrada"];
export const wa = (
  msg = "Hola, Marco Seguro. Me gustaría recibir orientación para mi proyecto.",
) => "https://wa.me/18099802410?text=" + encodeURIComponent(msg);
