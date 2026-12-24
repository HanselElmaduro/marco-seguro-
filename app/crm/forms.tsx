"use client";
import { useState, type FormEvent } from "react";
import {
  Plus,
  Trash2,
  UserPlus,
  Check,
  FileCheck2,
  CalendarDays,
} from "lucide-react";
import {
  cents,
  money,
  subtotal,
  day,
  methods,
  jobs,
  folio,
  collected,
  type Customer,
  type Data,
  type Doc,
} from "./model";
import type { Order } from "../data";

export type Write = (
  body: Record<string, unknown>,
  after: (key: string | number) => void,
) => void;
type Basic = { save: Write; busy: boolean };
function values(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget));
}
function token() {
  return crypto.randomUUID();
}
function contact(c?: Customer | Order) {
  return (
    <>
      <label>
        Nombre o empresa
        <input
          name="name"
          required
          minLength={2}
          maxLength={100}
          defaultValue={c?.name}
          autoComplete="off"
          placeholder="Nombre del cliente"
        />
      </label>
      <label>
        Teléfono
        <input
          type="tel"
          name="phone"
          required
          maxLength={24}
          minLength={7}
          defaultValue={c?.phone}
          placeholder="809 000 0000"
        />
      </label>
      <label>
        Correo electrónico
        <input
          type="email"
          name="email"
          maxLength={120}
          defaultValue={c && "email" in c ? c.email : ""}
          placeholder="Opcional"
        />
      </label>
      <label>
        Dirección
        <input
          name="address"
          maxLength={200}
          defaultValue={c && "address" in c ? c.address : ""}
          placeholder="Calle, sector y municipio"
        />
      </label>
    </>
  );
}
export function ClientForm({
  save,
  busy,
  client,
  done,
}: { client?: Customer; done: (id: string) => void } & Basic) {
  return (
    <form
      onSubmit={(e) =>
        save({ action: "client", ...values(e), id: client?.id }, (key) =>
          done(String(key)),
        )
      }
    >
      <div className="cFields">{contact(client)}</div>
      <button className="cPrimary" disabled={busy}>
        <Check />
        Guardar cliente
      </button>
    </form>
  );
}
const blank = () => ({ label: "", qty: "1", price: "" });
const digits = (s: string) => s.replace(/\D/g, "").slice(-10);
export function Editor({
  data,
  kind,
  clientId,
  order,
  save,
  busy,
  done,
}: {
  data: Data;
  kind: Doc["kind"];
  clientId?: string;
  order?: Order;
  done: (id: number) => void;
} & Basic) {
  const match =
    order && data.clients.find((c) => digits(c.phone) === digits(order.phone));
  const [chosen, pick] = useState(clientId || match?.id || "");
  const [adding, add] = useState(!chosen && (!data.clients.length || !!order));
  const [key] = useState(token);
  const [rows, update] = useState(() =>
    order
      ? order.details
          .split("\n")[0]
          .split(", ")
          .slice(0, 40)
          .map((label) => ({ ...blank(), label: label.slice(0, 120) }))
      : [blank()],
  );
  const [discount, setDiscount] = useState("0");
  const [due, date] = useState("");
  const [notes, note] = useState(
    order?.details.split("\n").slice(1).join("\n").slice(0, 700) || "",
  );
  const items = rows.map((r) => ({
    label: r.label.trim(),
    quantity: Number(r.qty),
    price: cents(r.price),
  }));
  const sum = subtotal(items.map((x) => ({ ...x, price: x.price || 0 })));
  const reduction = cents(discount || "0");
  const total = sum - (reduction || 0);
  const invalid =
    items.some(
      (x) =>
        !x.label ||
        !Number.isInteger(x.quantity) ||
        x.quantity <= 0 ||
        !Number.isFinite(x.price),
    ) ||
    !Number.isFinite(reduction) ||
    total <= 0;
  const kindTitle = kind === "invoice" ? "factura" : "cotización";
  function edit(
    i: number,
    field: keyof ReturnType<typeof blank>,
    value: string,
  ) {
    update(rows.map((r, k) => (i === k ? { ...r, [field]: value } : r)));
  }
  return (
    <>
      {order && (
        <div className="cNotice">
          <strong>Solicitud de {order.name}</strong>
          <br />
          {order.details}
        </div>
      )}
      {adding ? (
        <form
          onSubmit={(e) =>
            save({ action: "client", ...values(e) }, (id) => {
              pick(String(id));
              add(false);
            })
          }
        >
          <h3>Registrar cliente</h3>
          <div className="cFields">{contact(order)}</div>
          <div className="cActions">
            <button className="cPrimary" disabled={busy}>
              <UserPlus />
              Guardar y continuar
            </button>
            {!!data.clients.length && (
              <button type="button" onClick={() => add(false)}>
                Usar cliente existente
              </button>
            )}
          </div>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (invalid || !chosen) return;
            save(
              {
                action: "create",
                clientId: chosen,
                kind,
                items,
                discount: reduction,
                due,
                notes,
                token: key,
                requestId: order?.id,
              },
              (id) => done(Number(id)),
            );
          }}
        >
          <div className="cPair">
            <label>
              Cliente
              <select
                required
                value={chosen}
                onChange={(e) => pick(e.target.value)}
              >
                <option value="">Selecciona un cliente</option>
                {data.clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.phone}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="cSecondary"
              onClick={() => add(true)}
            >
              <UserPlus />
              Nuevo cliente
            </button>
          </div>
          <div className="cLines">
            {rows.map((row, i) => (
              <div key={i} className="cLine">
                <label>
                  Concepto
                  <input
                    required
                    maxLength={120}
                    value={row.label}
                    placeholder="Ej. Ventana corrediza"
                    onChange={(e) => edit(i, "label", e.target.value)}
                  />
                </label>
                <label>
                  Cantidad
                  <input
                    required
                    type="number"
                    min="1"
                    max="10000"
                    inputMode="numeric"
                    value={row.qty}
                    onChange={(e) => edit(i, "qty", e.target.value)}
                  />
                </label>
                <label>
                  Precio (RD$)
                  <input
                    required
                    inputMode="decimal"
                    value={row.price}
                    placeholder="0.00"
                    onChange={(e) => edit(i, "price", e.target.value)}
                  />
                </label>
                <span>{money((items[i].price || 0) * items[i].quantity)}</span>
                <button
                  className="cIcon"
                  type="button"
                  aria-label={"Quitar línea " + (i + 1)}
                  disabled={rows.length === 1}
                  onClick={() => update(rows.filter((_, j) => j !== i))}
                >
                  <Trash2 />
                </button>
              </div>
            ))}
          </div>
          <button
            className="cAdd"
            type="button"
            disabled={rows.length >= 40}
            onClick={() => update([...rows, blank()])}
          >
            <Plus />
            Añadir concepto
          </button>
          <div className="cFields">
            <label>
              Descuento (RD$)
              <input
                inputMode="decimal"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
              />
            </label>
            <label>
              Vencimiento opcional
              <input
                type="date"
                min={day()}
                value={due}
                onChange={(e) => date(e.target.value)}
              />
            </label>
          </div>
          <label>
            Observaciones
            <textarea
              rows={2}
              maxLength={700}
              value={notes}
              placeholder="Medidas, materiales o condiciones"
              onChange={(e) => note(e.target.value)}
            />
          </label>
          <div className="cTotal">
            <span>
              Subtotal <b>{money(sum)}</b>
            </span>
            <span>
              Total <strong>{money(total)}</strong>
            </span>
          </div>
          {total < 0 ||
          !Number.isFinite(reduction) ||
          items.some((i, n) => rows[n].price && !Number.isFinite(i.price)) ? (
            <small className="cDanger">
              Revisa los importes. Usa hasta dos decimales y sin separador de
              miles.
            </small>
          ) : null}
          <small>
            Documento interno sin valor fiscal. Revisa los importes antes de
            emitir.
          </small>
          <button className="cPrimary" disabled={busy || invalid || !chosen}>
            <FileCheck2 />
            Emitir {kindTitle}
          </button>
        </form>
      )}
    </>
  );
}
export function PayForm({
  save,
  busy,
  doc,
  data,
  done,
}: Basic & { data: Data; doc: Doc; done: () => void }) {
  const [key] = useState(token);
  const balance = doc.total - collected(doc, data.payments);
  const [amount, set] = useState("");
  const n = cents(amount);
  return (
    <form
      onSubmit={(e) => {
        const f = values(e);
        if (n > 0 && n <= balance)
          save(
            { action: "pay", id: doc.id, amount: n, token: key, ...f },
            done,
          );
      }}
    >
      <div className="cTotal">
        <span>
          {folio(doc)} · {doc.customer.name}
        </span>
        <span>
          Saldo pendiente <strong>{money(balance)}</strong>
        </span>
      </div>
      <div className="cPair">
        <label>
          Abono (RD$)
          <input
            required
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="cSecondary"
          onClick={() => set((balance / 100).toFixed(2))}
        >
          Saldar factura
        </button>
      </div>
      {amount && !(n > 0 && n <= balance) && (
        <small className="cDanger">
          El abono debe ser positivo y no exceder el saldo.
        </small>
      )}
      <label>
        Método de pago
        <select name="method">
          {methods.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      <label>
        Referencia opcional
        <input
          name="reference"
          maxLength={120}
          placeholder="Ej. Número de transferencia"
        />
      </label>
      {n > 0 && n <= balance && (
        <b>Saldo después del abono · {money(balance - n)}</b>
      )}
      <button disabled={busy || !(n > 0 && n <= balance)} className="cPrimary">
        <Check />
        Registrar abono
      </button>
    </form>
  );
}
export function JobForm({
  save,
  busy,
  doc,
  done,
}: Basic & { doc: Doc; done: () => void }) {
  const [status, set] = useState(
    doc.job === "Sin programar" ? "Programada" : doc.job,
  );
  return (
    <form
      onSubmit={(e) =>
        save(
          { action: "schedule", id: doc.id, ...values(e), job: status },
          done,
        )
      }
    >
      <b>
        {doc.customer.name} · {folio(doc)}
      </b>
      <div className="cFields">
        <label>
          Estado
          <select value={status} onChange={(e) => set(e.target.value)}>
            {jobs.map((j) => (
              <option key={j}>{j}</option>
            ))}
          </select>
        </label>
        <label>
          Fecha
          <input
            name="scheduled"
            type="date"
            required={status === "Programada"}
            defaultValue={doc.scheduled}
          />
        </label>
      </div>
      <label>
        Dirección de instalación
        <input name="location" maxLength={200} defaultValue={doc.location} />
      </label>
      <button className="cPrimary" disabled={busy}>
        <CalendarDays />
        Guardar instalación
      </button>
    </form>
  );
}
