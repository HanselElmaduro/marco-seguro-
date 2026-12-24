import type { clients, documents, payments } from "@/db/schema";
import type { Order } from "../data";
export type Customer = typeof clients.$inferSelect;
export type Doc = typeof documents.$inferSelect;
export type Line = Doc["items"][number];
export type Payment = typeof payments.$inferSelect;
export type Data = {
  role: "Propietario" | "Ventas";
  username?: string;
  expires?: number;
  clients: Customer[];
  docs: Doc[];
  payments: Payment[];
  orders: Order[];
};
export const jobs = [
  "Sin programar",
  "Programada",
  "En proceso",
  "Completada",
  "No aplica",
] as const;
export const methods = [
  "Efectivo",
  "Transferencia",
  "Tarjeta",
  "Cheque",
  "Otro",
] as const;
export function cents(input: string) {
  const s = input.trim().replace(",", ".");
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(s)) return NaN;
  const [a, b = ""] = s.split(".");
  return Number(a) * 100 + Number(b.padEnd(2, "0"));
}
export function money(n: number) {
  return (
    "RD$ " +
    (n / 100).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}
export function day(iso = new Date().toISOString()) {
  return iso.length === 10
    ? iso
    : new Date(Date.parse(iso) - 4 * 3600000).toISOString().slice(0, 10);
}
export function date(iso: string) {
  return iso ? day(iso).split("-").reverse().join("/") : "—";
}
export function folio(d: Pick<Doc, "kind" | "id">) {
  return (
    (d.kind === "invoice" ? "FAC-" : "COT-") + String(d.id).padStart(5, "0")
  );
}
export function subtotal(items: Line[]) {
  return items.reduce((sum, i) => sum + i.quantity * i.price, 0);
}
export function collected(d: Doc, paid: Payment[]) {
  return paid
    .filter((p) => p.invoice === d.id)
    .reduce((s, p) => s + p.amount, 0);
}
export function status(d: Doc, data: Data) {
  if (d.canceled) return "Anulada";
  if (d.kind === "quote" && data.docs.some((x) => x.source === d.id))
    return "Facturada";
  const received = collected(d, data.payments);
  if (received >= d.total) return "Pagada";
  if (d.due && d.due < day()) return "Vencida";
  return received ? "Parcial" : "Pendiente";
}
