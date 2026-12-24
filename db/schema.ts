import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";

export const content = sqliteTable("content", {
  id: text("id").primaryKey(),
  value: text("value").notNull(),
});

export const requests = sqliteTable("requests", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  details: text("details").notNull(),
  status: text("status").notNull().default("Nueva"),
  date: text("date").notNull(),
});

export const clients = sqliteTable("crm_clients", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  address: text("address").notNull(),
  email: text("email").notNull(),
  created: text("created").notNull(),
});

// Amounts use centavos. Issued documents keep the original customer and line items.
export const documents = sqliteTable(
  "crm_documents",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    token: text("token").notNull().unique(),
    kind: text("kind", { enum: ["quote", "invoice"] }).notNull(),
    clientId: text("client_id")
      .notNull()
      .references(() => clients.id),
    customer: text("customer", { mode: "json" })
      .$type<{ name: string; phone: string; email: string; address: string }>()
      .notNull(),
    items: text("items", { mode: "json" })
      .$type<{ label: string; quantity: number; price: number }[]>()
      .notNull(),
    discount: integer("discount").notNull(),
    total: integer("total").notNull(),
    notes: text("notes").notNull(),
    created: text("created").notNull(),
    due: text("due").notNull(),
    source: integer("source").unique(),
    requestId: text("request_id").references(() => requests.id),
    canceled: integer("canceled", { mode: "boolean" }).notNull().default(false),
    job: text("job").notNull().default("Sin programar"),
    scheduled: text("scheduled").notNull().default(""),
    location: text("location").notNull().default(""),
  },
  (t) => [
    index("crm_doc_client").on(t.clientId),
    index("crm_doc_request").on(t.requestId),
  ],
);

export const payments = sqliteTable(
  "crm_payments",
  {
    id: text("id").primaryKey(),
    invoice: integer("invoice")
      .notNull()
      .references(() => documents.id),
    amount: integer("amount").notNull(),
    method: text("method").notNull(),
    reference: text("reference").notNull(),
    created: text("created").notNull(),
  },
  (t) => [index("crm_payment_invoice").on(t.invoice)],
);
