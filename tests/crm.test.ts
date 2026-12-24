import { hashPassword, verifyPassword } from "../app/api/credentials";
import { matchesMedia } from "../app/gallery";
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import {
  cents,
  money,
  day,
  subtotal,
  folio,
  status,
  type Data,
  type Doc,
} from "../app/crm/model";
import { renderPdf } from "../app/crm/pdf";

const invoice: Doc = {
  id: 7,
  token: "test",
  kind: "invoice",
  clientId: "test",
  customer: {
    name: "Cliente de prueba",
    phone: "0000000000",
    email: "",
    address: "Bayaguana",
  },
  items: [
    { label: "Ventana corrediza de aluminio", quantity: 2, price: 685025 },
  ],
  discount: 10000,
  total: 1360050,
  notes: "Instalación incluida.",
  created: "2026-12-23T18:00:00Z",
  due: "",
  source: null,
  requestId: null,
  canceled: false,
  job: "Sin programar",
  scheduled: "",
  location: "",
};
const payment = {
  id: "p1",
  invoice: 7,
  amount: 600000,
  method: "Efectivo",
  reference: "",
  created: invoice.created,
};
const data: Data = {
  role: "Propietario",
  clients: [],
  orders: [],
  payments: [],
  docs: [invoice],
};
test("Convierte decimales en centavos sin redondear entradas inválidas", () => {
  assert.equal(cents("6850,25"), 685025);
  assert.equal(cents("0.3"), 30);
  for (const x of ["-1", "1e2", "500.005", "1,200.00", "", "NaN"])
    assert.ok(Number.isNaN(cents(x)));
  assert.equal(subtotal(invoice.items) - invoice.discount, invoice.total);
  assert.equal(money(invoice.total), "RD$ 13,600.50");
  assert.equal(folio(invoice), "FAC-00007");
  assert.equal(day("2026-12-01T02:00:00.000Z"), "2026-11-30");
});
test("Distingue saldos, vencimientos y anulaciones", () => {
  assert.equal(status(invoice, data), "Pendiente");
  assert.equal(status(invoice, { ...data, payments: [payment] }), "Parcial");
  assert.equal(status({ ...invoice, due: "2000-01-01" }, data), "Vencida");
  assert.equal(
    status(invoice, {
      ...data,
      payments: [{ ...payment, amount: invoice.total }],
    }),
    "Pagada",
  );
  assert.equal(status({ ...invoice, canceled: true }, data), "Anulada");
});
test("La migración impide abonos excesivos, cobros sobre cotizaciones y conversiones duplicadas", () => {
  const db = new DatabaseSync(":memory:");
  try {
    for (const name of ["0000_heavy_chameleon", "0001_crm"])
      db.exec(readFileSync("drizzle/" + name + ".sql", "utf8"));
    db.exec(
      "insert into crm_clients values ('a','Ana','0000000','','','2026-12-23')",
    );
    const doc = db.prepare(
      "insert into crm_documents(token,kind,client_id,customer,items,discount,total,notes,created,due,source) values(?,?, 'a','{}','[]',0,100,'','','',?)",
    );
    doc.run("q", "quote", null);
    doc.run("i", "invoice", 1);
    assert.throws(() => doc.run("double", "invoice", 1), /UNIQUE/);
    const pay = db.prepare(
      "insert into crm_payments values(?,?,?,'Efectivo','','')",
    );
    assert.throws(() => pay.run("fail", 1, 10), /crm_balance/);
    pay.run("one", 2, 40);
    assert.throws(() => pay.run("over", 2, 61), /crm_balance/);
    assert.throws(() => pay.run("neg", 2, -1), /crm_balance/);
    pay.run("two", 2, 60);
    assert.throws(
      () => db.exec("update crm_documents set canceled=1 where id=2"),
      /crm_linked/,
    );
    assert.throws(
      () => db.exec("update crm_documents set canceled=1 where id=1"),
      /crm_linked/,
    );
    doc.run("other", "invoice", null);
    db.exec("update crm_documents set canceled=1 where id=3");
    assert.throws(() => pay.run("bad", 3, 1), /crm_balance/);
  } finally {
    db.close();
  }
});
test("Genera archivos PDF válidos con logo, acentos y varias páginas", async () => {
  const logo = readFileSync("public/iconos/marca-pdf.png");
  const simple = await PDFDocument.load(
    await renderPdf(invoice, [payment], logo),
  );
  assert.equal(simple.getPageCount(), 1);
  assert.match(simple.getTitle() || "", /FAC-00007/);
  const items = Array.from({ length: 40 }, () => ({
    ...invoice.items[0],
    label: "Instalación de clósets y ventanas · ".repeat(3),
  }));
  const long = await PDFDocument.load(
    await renderPdf(
      { ...invoice, items, total: subtotal(items) - invoice.discount },
      [payment],
      logo,
    ),
  );
  assert.ok(long.getPageCount() > 1);
});

test("Las contraseñas usan una sal distinta y se verifican sin guardarlas en claro", () => {
  const example = "Credencial de prueba 123";
  const stored = hashPassword(example);
  assert.notEqual(stored, hashPassword(example));
  assert.ok(!stored.includes(example));
  assert.equal(verifyPassword(example, stored), true);
  assert.equal(verifyPassword(example + "x", stored), false);
  assert.equal(verifyPassword(example, undefined), false);
});

test("Los álbumes nacen privados y al retirar una cuenta se revocan sus sesiones", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("PRAGMA foreign_keys = ON");
    db.exec(readFileSync("drizzle/0002_accounts_gallery.sql", "utf8"));
    db.exec(
      "INSERT INTO crm_accounts VALUES ('a','ana','hash','Ventas'); INSERT INTO crm_sessions VALUES ('token','a',123);",
    );
    assert.throws(
      () =>
        db.exec("INSERT INTO crm_accounts VALUES ('b','ana','hash','Ventas')"),
      /UNIQUE/,
    );
    db.exec("DELETE FROM crm_accounts WHERE id='a'");
    assert.equal(db.prepare("SELECT * FROM crm_sessions").get(), undefined);
    db.exec(
      "INSERT INTO web_galleries(id,title,category,description,updated) VALUES ('g','Prueba','puertas','',1);INSERT INTO web_uploads VALUES ('prueba','g','image/jpeg',1)",
    );
    assert.equal(
      db.prepare("SELECT published FROM web_galleries").get()?.published,
      0,
    );
    db.exec("DELETE FROM web_galleries WHERE id='g'");
    assert.equal(db.prepare("SELECT * FROM web_uploads").get(), undefined);
  } finally {
    db.close();
  }
});

test("La galería contrasta el formato declarado con la cabecera del archivo", () => {
  const photo = readFileSync("public/obras/01.webp");
  const video = readFileSync("public/obras/74.mp4");
  assert.equal(matchesMedia(photo, "image/webp"), true);
  assert.equal(matchesMedia(video, "video/mp4"), true);
  assert.equal(matchesMedia(video, "image/webp"), false);
  assert.equal(matchesMedia(photo, "video/mp4"), false);
  assert.equal(
    matchesMedia(Buffer.from("<html>archivo inválido</html>"), "image/jpeg"),
    false,
  );
});
