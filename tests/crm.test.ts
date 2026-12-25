import { publicDestination, publicRequest } from "../worker/sites";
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

test("Solo el dominio exacto del equipo habilita el CRM", () => {
  const web = "https://www.example.com";
  const team = "https://equipo.example.com";
  const config = { CRM_ORIGIN: team, PUBLIC_ORIGIN: web };
  const url = new URL(team);
  assert.equal(publicDestination(url, config, false), web);
  for (const origin of [
    web,
    team + ".example.org",
    team + ":8081",
    "http://equipo.example.com",
    "http://crm.localhost:5173",
  ]) {
    assert.equal(publicDestination(new URL(origin), config, false), null);
  }
  for (const other of [
    {},
    { CRM_ORIGIN: team },
    { ...config, PUBLIC_ORIGIN: team },
    { ...config, PUBLIC_ORIGIN: team + ":8181" },
    { ...config, PUBLIC_ORIGIN: "http://example.com" },
    { ...config, CRM_ORIGIN: team + "/crm" },
  ]) {
    assert.equal(publicDestination(url, other, false), null);
  }
  assert.equal(
    publicDestination(new URL("http://crm.localhost:5173/"), {}, true),
    "http://localhost:5173",
  );
  assert.equal(
    publicDestination(new URL("http://localhost:5173/crm"), {}, true),
    null,
  );
});

test("Las rutas públicas solo admiten consultas al catálogo, álbumes publicados y nuevas solicitudes", () => {
  const allowed = (path: string, method = "GET") =>
    publicRequest(new URL(path, "https://www.example.com"), method);
  for (const path of [
    "/",
    "/proyectos",
    "/contacto",
    "/cotizacion",
    "/nosotros",
    "/servicios",
    "/api/catalogo",
    "/api/galeria",
    "/api/galeria?archivo=demo",
    "/api/archivos?id=demo",
  ]) {
    assert.equal(allowed(path), true);
    assert.equal(allowed(path, "POST"), false);
  }
  for (const path of [
    "/admin",
    "/crm/",
    "/crm.rsc",
    "/crm?volver=admin",
    "/api/crm",
    "/api/sesion",
    "/api/galeria?gestionar=1",
    "/api/galeria/?gestionar",
    "/api/pedidos",
  ]) {
    assert.equal(allowed(path), false);
  }
  assert.equal(allowed("/api/pedidos", "POST"), true);
  assert.equal(allowed("/api/pedidos", "PATCH"), false);
  assert.equal(allowed("/api/catalogo", "PUT"), false);
});

import { originalMedia, works } from "../app/works";
import { initial } from "../app/data";
import { existsSync } from "node:fs";

test("El portafolio original y el CRM comparten archivos, categorías y portadas", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(readFileSync("drizzle/0002_accounts_gallery.sql", "utf8"));
    db.exec(readFileSync("drizzle/0003_existing_works.sql", "utf8"));
    const rows = db
      .prepare(
        "select g.title,g.category,u.id,u.mime from web_galleries g join web_uploads u on u.gallery=g.id where g.published=1 order by g.updated desc,u.position",
      )
      .all();
    const expected = works.flatMap((a) =>
      a.shots.map((shot) => ({ title: a.title, category: a.category, shot })),
    );
    assert.equal(rows.length, expected.length);
    assert.equal(rows.length, 75);
    assert.equal(rows.filter((r) => r.mime === "video/mp4").length, 5);
    rows.forEach((row, i) => {
      const shot = originalMedia.get(String(row.id));
      assert.equal(shot, expected[i].shot);
      assert.equal(row.title, expected[i].title);
      assert.equal(row.category, expected[i].category);
      assert.ok(existsSync("public" + shot?.src));
      assert.ok(existsSync("public" + shot?.thumb));
    });
    for (const p of initial.projects) assert.ok(existsSync("public" + p.src));
  } finally {
    db.close();
  }
});

import { writeRevision } from "../infra/vercel/revision";
test("La escritura conserva el ETag fuerte sin consultar metadatos extra", async () => {
  assert.equal(
    await writeRevision('"v1"', async () => assert.fail("unexpected lookup")),
    '"v1"',
  );
});
test("Una lectura comprimida solo permite guardar la misma versión de Blob", async () => {
  assert.equal(
    await writeRevision('W/"v1"', async () => ({ etag: '"v1"' })),
    '"v1"',
  );
  assert.equal(
    await writeRevision('W/"v1"', async () => ({ etag: '"v2"' })),
    null,
  );
  await assert.rejects(writeRevision('W/"v1"', async () => ({ etag: "" })));
  await assert.rejects(
    writeRevision('W/"v1"', async () => ({ etag: 'W/"v1"' })),
  );
});

test("La entrega revoca las sesiones, consume la invitación y conserva la cuenta", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(readFileSync("drizzle/0002_accounts_gallery.sql", "utf8"));
    db.exec(readFileSync("drizzle/0004_owner_transfer.sql", "utf8"));
    db.exec(`
      INSERT INTO crm_accounts VALUES ('owner','anterior','hash1','Propietario');
      INSERT INTO crm_accounts VALUES ('other','ventas','hash2','Ventas');
      INSERT INTO crm_sessions VALUES ('old','owner',500),('other-session','other',500);
      INSERT INTO crm_owner_transfer (id,invitation,expires,proof,valid_until,email)
      VALUES ('owner','invite',100,'proof',50,'owner@example.com');
    `);
    const confirm = db.prepare(`
      UPDATE crm_accounts SET username='owner@example.com',password='hash3'
      WHERE id='owner' AND EXISTS(
        SELECT 1 FROM crm_owner_transfer WHERE id='owner' AND proof=? AND valid_until>? AND expires>?
      )
    `);
    assert.equal(confirm.run("invalid", 10, 10).changes, 0);
    assert.equal(confirm.run("proof", 50, 50).changes, 0);
    assert.equal(confirm.run("proof", 10, 10).changes, 1);
    assert.equal(confirm.run("proof", 10, 10).changes, 0);
    assert.equal(
      db.prepare("SELECT account FROM crm_sessions").all().length,
      1,
    );
    assert.equal(
      db.prepare("SELECT account FROM crm_sessions").get()?.account,
      "other",
    );
    assert.equal(
      db.prepare("SELECT username FROM crm_accounts WHERE id='owner'").get()
        ?.username,
      "owner@example.com",
    );
    assert.equal(
      db.prepare("SELECT * FROM crm_owner_transfer").get(),
      undefined,
    );
  } finally {
    db.close();
  }
});

test("La web pública no permite pedir ni confirmar entregas", () => {
  for (const method of ["GET", "POST"])
    assert.equal(
      publicRequest(new URL("https://web.example.com/api/entrega"), method),
      false,
    );
});

test("Un enlace de empleado solo crea una cuenta de ventas y la suspensión revoca su sesión", () => {
  const db = new DatabaseSync(":memory:");
  try {
    for (const file of [
      "0002_accounts_gallery",
      "0004_owner_transfer",
      "0005_team",
    ])
      db.exec(readFileSync("drizzle/" + file + ".sql", "utf8"));
    db.exec(`INSERT INTO crm_accounts(id,username,password,role) VALUES ('owner','admin','hash','Propietario');
      INSERT INTO crm_team_invites VALUES ('staff@example.com','token',100,500);
      INSERT INTO crm_team_invites VALUES ('second@example.com','spare',100,500);`);
    const accept = db.prepare(
      "INSERT INTO crm_accounts (id,username,password,role) SELECT ?,email,'hash2','Ventas' FROM crm_team_invites WHERE proof=? AND expires>?",
    );
    assert.equal(accept.run("id", "token", 500).changes, 0);
    assert.equal(accept.run("staff", "token", 110).changes, 1);
    assert.equal(accept.run("replay", "token", 120).changes, 0);
    assert.equal(
      db.prepare("SELECT username FROM crm_accounts WHERE role='Ventas'").get()
        ?.username,
      "staff@example.com",
    );
    db.exec(
      "INSERT INTO crm_sessions VALUES ('a','owner',500),('b','staff',500);UPDATE crm_accounts SET disabled=1 WHERE id='staff';",
    );
    assert.deepEqual(
      db
        .prepare("SELECT account FROM crm_sessions")
        .all()
        .map((x) => x.account),
      ["owner"],
    );
    assert.throws(() =>
      db.exec("UPDATE crm_accounts SET disabled=1 WHERE id='owner'"),
    );
    db.exec("UPDATE crm_accounts SET disabled=0 WHERE id='staff';");
    assert.equal(
      db.prepare("SELECT 1 FROM crm_sessions WHERE account='staff'").get(),
      undefined,
    );
    db.exec(
      "UPDATE crm_accounts SET username='new@example.com' WHERE id='owner';",
    );
    assert.equal(db.prepare("SELECT 1 FROM crm_team_invites").get(), undefined);
    assert.equal(db.prepare("SELECT count(*) n FROM crm_accounts").get()?.n, 2);
  } finally {
    db.close();
  }
});

test("El directorio y las invitaciones de personal solo están en el dominio del CRM", () => {
  for (const method of ["GET", "POST", "HEAD"])
    assert.equal(
      publicRequest(new URL("https://web.example.com/api/usuarios"), method),
      false,
    );
});
