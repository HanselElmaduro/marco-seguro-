import type { Item } from "./data";
export const slides = [
  ["terraza", "Puertas corredizas de cristal al atardecer"],
  ["servicio2", "Vestidor de madera con iluminación integrada"],
  ["servicio1", "Ventana de aluminio con vista al jardín"],
];
export const miniatures = new Set([
  "puertas",
  "ventanas",
  "closets",
  "plafones",
  "paredes",
  "remodelaciones",
  "acabados",
  "reparaciones",
]);
export const examples = [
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

export function comparisonPairs(projects: Item[]) {
  const real = projects.filter((p) => p.before && !p.video);
  return [
    ...real,
    ...examples.slice(0, Math.max(0, examples.length - real.length)),
  ];
}
export const info = {
  phone: "(809) 980-2410",
  area: "Bayaguana, Monte Plata y alrededores",
  hours: "Lunes a sábado, 8:00 a. m. a 6:00 p. m.",
  about: "En Bayaguana y alrededores, llevamos más de 80 proyectos entregados.",
};
