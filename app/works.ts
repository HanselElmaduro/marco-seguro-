import { initial, type Item } from "./data";

export type Shot = {
  src: string;
  thumb?: string;
  video?: boolean;
  duration?: string;
  caption?: string;
};
export type Album = {
  title: string;
  category: string;
  description: string;
  shots: Shot[];
};

const clips: Record<number, [string, string]> = {
  74: ["0:10", "Montaje de la cocina"],
  75: ["0:13", "Recorrido por la cocina"],
  76: ["0:15", "División de ducha en cristal"],
  77: ["0:24", "Plafón en habitación"],
  78: ["0:13", "Luces empotradas en el pasillo"],
};
function album(
  title: string,
  category: string,
  description: string,
  ids: number[],
): Album {
  return {
    title,
    category,
    description,
    shots: ids.map((id) => {
      const file = String(id).padStart(2, "0");
      const clip = clips[id];
      return {
        src: "/obras/" + file + (clip ? ".mp4" : ".webp"),
        thumb: "/obras/mini/" + file + ".webp",
        video: !!clip,
        duration: clip?.[0],
        caption: clip?.[1],
      };
    }),
  };
}
export const works = [
  album(
    "Cocina en blanco y negro",
    "closets",
    "Gabinetes blancos, puertas con cristal oscuro y tope gris junto al fregadero.",
    [75, 26, 20, 2, 74],
  ),
  album(
    "Vitrinas de cristal",
    "remodelaciones",
    "Exhibidores con repisas de cristal para espacios comerciales.",
    [67, 66, 57, 35],
  ),
  album(
    "Ventanas de cuadrícula",
    "ventanas",
    "Marcos blancos y divisiones de cristal sobre paredes revestidas.",
    [51, 41, 42, 17, 8, 46],
  ),
  album(
    "Puertas de interior",
    "puertas",
    "Puertas blancas con molduras y manijas oscuras en habitaciones y pasillos.",
    [73, 70, 71, 69, 32],
  ),
  album(
    "Barra con panel acanalado",
    "paredes",
    "La veta del tope continúa por el lateral de la barra y enmarca el frente acanalado.",
    [30, 31, 34],
  ),
  album(
    "Divisiones de ducha",
    "puertas",
    "Soluciones en cristal para separar la ducha del resto del baño.",
    [76, 65, 47],
  ),
  album(
    "Gabinetes en madera",
    "closets",
    "Acabados en tonos de madera para alacenas, muebles bajos y módulos de cocina.",
    [23, 24, 38, 9],
  ),
  album(
    "Plafones con iluminación",
    "plafones",
    "Luces empotradas en plafones blancos de habitaciones y pasillos.",
    [60, 78, 62, 77, 44, 59, 61],
  ),
  album(
    "Paneles decorativos",
    "paredes",
    "Paredes con listones en tono de madera para televisión y áreas de atención.",
    [55, 56, 53, 7],
  ),
  album(
    "Ventanas a medida",
    "ventanas",
    "Distintos marcos y aperturas para aprovechar la luz y la ventilación.",
    [49, 36, 29, 18, 50, 3],
  ),
  album(
    "Puertas de gabinete",
    "closets",
    "Marcos en diferentes acabados, desde el armado en taller hasta su instalación.",
    [1, 33, 40, 21, 43, 10, 11],
  ),
  album(
    "Plafones de baño",
    "plafones",
    "Encuentros de techo y pared con iluminación integrada sobre la zona de ducha.",
    [54, 52, 37],
  ),
  album(
    "Puertas y ventanales",
    "puertas",
    "Marcos de varios tamaños y diseños con divisiones, paneles y cristales.",
    [25, 13, 14, 12, 48],
  ),
  album(
    "Interiores de clóset",
    "closets",
    "Preparación de los espacios, marcos y divisiones interiores.",
    [28, 39, 27, 72],
  ),
  album(
    "Frentes comerciales",
    "remodelaciones",
    "Tomas del proceso de colocación de cristales en locales comerciales.",
    [5, 4, 6],
  ),
  album(
    "Revestimiento de baño",
    "acabados",
    "Detalle de las piezas de pared y piso en la zona de ducha.",
    [16, 22],
  ),
  album(
    "Obra y terminaciones",
    "remodelaciones",
    "Preparación de techos y colocación de pisos durante la remodelación.",
    [45, 63, 64, 68],
  ),
];
export function fromCatalog(item: Item): Album {
  const thumb = initial.projects.some((p) => p.src === item.src)
    ? item.src.replace("/img/", "/thumb/")
    : undefined;
  return {
    title: item.name,
    category: item.category,
    description: item.description,
    shots: [{ src: item.src, thumb, video: item.video }],
  };
}

// IDs from 0003_existing_works are stable across environments and cover changes.
export const originalMedia = new Map(
  works.flatMap((a) =>
    a.shots.map((shot) => {
      const n = Number(shot.src.split("/").pop()!.split(".")[0]);
      return [
        "00000002-0000-4000-8000-" + String(n).padStart(12, "0"),
        shot,
      ] as const;
    }),
  ),
);
