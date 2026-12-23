import { sqliteTable, text } from "drizzle-orm/sqlite-core";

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
