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

export const teamInvites = sqliteTable("crm_team_invites", {
  email: text("email").primaryKey(),
  proof: text("proof").notNull().unique(),
  sentAt: integer("sent_at").notNull(),
  expires: integer("expires").notNull(),
});
export const accounts = sqliteTable("crm_accounts", {
  disabled: integer("disabled", { mode: "boolean" }).notNull().default(false),
  id: text("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  role: text("role", { enum: ["Propietario", "Ventas"] }).notNull(),
});
export const sessions = sqliteTable(
  "crm_sessions",
  {
    digest: text("digest").primaryKey(),
    account: text("account")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    expires: integer("expires").notNull(),
  },
  (t) => [
    index("sessions_account").on(t.account),
    index("sessions_expiration").on(t.expires),
  ],
);
export const attempts = sqliteTable("crm_attempts", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  expires: integer("expires").notNull(),
});
export const galleries = sqliteTable("web_galleries", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull(),
  published: integer("published", { mode: "boolean" }).notNull().default(false),
  updated: integer("updated").notNull(),
});
export const uploads = sqliteTable(
  "web_uploads",
  {
    id: text("id").primaryKey(),
    gallery: text("gallery")
      .notNull()
      .references(() => galleries.id, { onDelete: "cascade" }),
    mime: text("mime").notNull(),
    position: integer("position").notNull(),
  },
  (t) => [index("web_gallery_uploads").on(t.gallery)],
);

export const ownerTransfer = sqliteTable("crm_owner_transfer", {
  id: text("id")
    .primaryKey()
    .references(() => accounts.id, { onDelete: "cascade" }),
  invitation: text("invitation").notNull().unique(),
  expires: integer("expires").notNull(),
  email: text("email"),
  proof: text("proof"),
  validUntil: integer("valid_until"),
  sentAt: integer("sent_at").notNull().default(0),
  sends: integer("sends").notNull().default(0),
});
