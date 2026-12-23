import type { Metadata } from "next";
import "./globals.css";
import "./portfolio.css";
export const metadata: Metadata = {
  title: "Marco Seguro | Puertas y ventanas en Bayaguana",
  description:
    "Instalación de puertas, ventanas, clósets y plafones en Bayaguana y zonas cercanas. Explora nuestros proyectos y solicita tu cotización gratis.",
  icons: { icon: "/iconos/marca.webp" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-DO">
      <body>{children}</body>
    </html>
  );
}
