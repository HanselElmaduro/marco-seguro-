import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import {
  type Doc,
  type Payment,
  folio,
  money,
  date,
  collected,
  subtotal,
} from "./model";

export async function renderPdf(
  doc: Doc,
  payments: Payment[],
  logoBytes: Uint8Array,
) {
  const file = await PDFDocument.create();
  file.setTitle(folio(doc) + " · Marco Seguro");
  const regular = await file.embedFont(StandardFonts.Helvetica),
    bold = await file.embedFont(StandardFonts.HelveticaBold);
  const logo = await file.embedPng(logoBytes);
  const ink = rgb(0.1, 0.11, 0.12),
    muted = rgb(0.32, 0.34, 0.36),
    gold = rgb(0.91, 0.74, 0.43),
    paper = rgb(1, 1, 1),
    line = rgb(0.86, 0.86, 0.84);
  const allowed = new Set(regular.getCharacterSet());
  const clean = (s: string) =>
    Array.from(s.normalize("NFC"), (c) =>
      allowed.has(c.codePointAt(0)!) ? c : "?",
    ).join("");
  let page: ReturnType<typeof file.addPage>,
    y = 0;
  const write = (
    s: string,
    x: number,
    at: number,
    size = 10,
    strong = false,
    color = ink,
    right = false,
  ) => {
    const font = strong ? bold : regular;
    const text = clean(s);
    page.drawText(text, {
      x: right ? x - font.widthOfTextAtSize(text, size) : x,
      y: at,
      size,
      font,
      color,
    });
  };
  function rule(at: number) {
    page.drawLine({
      start: { x: 40, y: at },
      end: { x: 572, y: at },
      thickness: 0.7,
      color: line,
    });
  }
  function start() {
    page = file.addPage([612, 792]);
    page.drawRectangle({ x: 0, y: 692, width: 612, height: 100, color: ink });
    page.drawImage(logo, { x: 38, y: 714, width: 54, height: 54 });
    write("MARCO SEGURO", 102, 746, 16, true, gold);
    write("Puertas y ventanas", 102, 729, 10, false, paper);
    write(
      doc.kind === "quote" ? "COTIZACIÓN" : "FACTURA",
      572,
      746,
      17,
      true,
      paper,
      true,
    );
    write(
      folio(doc) + (doc.canceled ? "   ·   ANULADA" : ""),
      572,
      726,
      11,
      true,
      gold,
      true,
    );
    rule(52);
    write(
      "Bayaguana, República Dominicana   ·   (809) 980-2410",
      40,
      33,
      9,
      false,
      muted,
    );
    write("Documento interno · Sin valor fiscal", 40, 20, 8, false, muted);
    write("Página " + file.getPageCount(), 572, 28, 9, false, muted, true);
    y = 666;
  }
  function room(n: number) {
    if (y - n < 57) start();
  }
  function wrap(s: string, width: number, size = 10) {
    const parts: string[] = [];
    for (const str of s.split(/\r?\n/)) {
      let row = "";
      for (const word of clean(str).split(/\s+/)) {
        if (!word) continue;
        if (regular.widthOfTextAtSize(row + " " + word, size) > width && row) {
          parts.push(row);
          row = "";
        }
        if (row) row += " ";
        for (const c of word) {
          if (regular.widthOfTextAtSize(row + c, size) > width) {
            parts.push(row);
            row = "";
          }
          row += c;
        }
      }
      parts.push(row);
    }
    return parts;
  }
  function paragraph(s: string, width = 525) {
    for (const row of wrap(s, width)) {
      room(16);
      write(row, 40, y);
      y -= 14;
    }
  }
  function columns() {
    page.drawRectangle({
      x: 40,
      y: y - 7,
      width: 532,
      height: 24,
      color: rgb(0.95, 0.94, 0.91),
    });
    write("Concepto", 47, y, 9, true);
    write("Cant.", 341, y, 9, true, ink, true);
    write("Precio unitario", 445, y, 9, true, ink, true);
    write("Importe", 565, y, 9, true, ink, true);
    y -= 26;
  }
  start();
  const c = doc.customer;
  write("CLIENTE", 40, y, 9, true, muted);
  write("Emisión   " + date(doc.created), 572, y, 10, true, ink, true);
  if (doc.due)
    write(
      "Vencimiento   " + date(doc.due),
      572,
      y - 18,
      10,
      false,
      muted,
      true,
    );
  y -= 19;
  for (const s of [c.name, c.phone, c.email, c.address])
    if (s) paragraph(s, 310);
  y -= 22;
  columns();
  for (const item of doc.items) {
    const rows = wrap(item.label, 238);
    const height = rows.length * 14 + 15;
    if (y - height < 57) {
      start();
      columns();
    }
    write(String(item.quantity), 341, y, 10, false, ink, true);
    write(money(item.price), 445, y, 9, false, ink, true);
    write(money(item.quantity * item.price), 565, y, 9, true, ink, true);
    for (const row of rows) {
      write(row, 47, y);
      y -= 14;
    }
    rule(y + 2);
    y -= 15;
  }
  room(128);
  y -= 4;
  function amount(label: string, n: number, highlight = false) {
    if (highlight)
      page.drawRectangle({
        x: 305,
        y: y - 7,
        width: 267,
        height: 23,
        color: ink,
      });
    const color = highlight ? paper : ink;
    write(label, 314, y, 10, highlight, color);
    write(money(n), 565, y, 10, true, color, true);
    y -= highlight ? 29 : 21;
  }
  amount("Subtotal", subtotal(doc.items));
  amount("Descuento", doc.discount);
  amount("Total", doc.total, true);
  const history = payments.filter((p) => p.invoice === doc.id);
  if (doc.kind === "invoice" && !doc.canceled) {
    const paid = collected(doc, history);
    amount("Pagado", paid);
    amount("Saldo pendiente", doc.total - paid);
  }
  if (history.length) {
    room(50);
    write("Abonos registrados", 40, y, 11, true);
    y -= 17;
    for (const p of history)
      paragraph(
        [date(p.created), p.method, money(p.amount), p.reference]
          .filter(Boolean)
          .join("   ·   "),
      );
    y -= 12;
  }
  if (doc.notes) {
    room(46);
    write("Observaciones", 40, y, 11, true);
    y -= 18;
    paragraph(doc.notes);
  }
  return file.save();
}
export async function download(doc: Doc, payments: Payment[]) {
  const logo = await fetch("/iconos/marca-pdf.png");
  if (!logo.ok) throw Error("No se pudo cargar el logo.");
  const bytes = await renderPdf(
    doc,
    payments,
    new Uint8Array(await logo.arrayBuffer()),
  );
  const url = URL.createObjectURL(
    new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = folio(doc) + ".pdf";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
