import { getDb } from "@/db";
import { content } from "@/db/schema";
import { eq } from "drizzle-orm";
import { initial, type Catalog } from "@/app/data";
export async function readCatalog(): Promise<Catalog> {
  const row = await getDb()
    .select()
    .from(content)
    .where(eq(content.id, "catalog"))
    .get();
  return row ? JSON.parse(row.value) : initial;
}
